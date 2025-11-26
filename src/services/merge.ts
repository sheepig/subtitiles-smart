import { SubtitleItem, cleanSubtitleText, DEFAULT_POST_LLM_PATTERNS } from './subtitle';
import type { LanguageCode } from './translate';
import { callLLM, LLMProviderName } from './llm';
import { loadDefaultJapaneseParser } from 'budoux';
import nlp from 'compromise';

import { applyPromptVariables, DEFAULT_MERGE_PROMPT } from './prompts';

export type MergeStrategyType = 'local' | 'api';

export interface MergeConfig {
    strategy: MergeStrategyType;
    language: LanguageCode;
    localLanguageMode?: 'en' | 'other';
    maxMergeCount?: number;
    maxGapMs?: number; // Maximum gap between subtitles to allow merging (default: 3000ms)
    customPrompt?: string; // Custom prompt for LLM merging (optional, uses default if not provided)
    llmConfig?: {
        provider: LLMProviderName;
        apiKey: string;
        model: string;
        baseURL?: string;
    };
    postLLMPatterns?: string[];
    speakers?: string[];
    onProgress?: (progress: number) => void;
    onLog?: (message: string) => void;
    startIndex?: number;
}

export const mergeSubtitles = async (
    items: SubtitleItem[],
    config: MergeConfig
): Promise<{ items: SubtitleItem[]; tokenUsage?: number }> => {
    if (config.strategy === 'local') {
        if (config.localLanguageMode && config.localLanguageMode !== 'en') {
            return { items };
        }
        return {
            items: await mergeLocal(
                items,
                'en',
                config.maxMergeCount || 3,
                config.maxGapMs || 3000
            )
        };
    } else {
        return await mergeApi(items, config);
    }
};

const mergeLocal = async (
    items: SubtitleItem[],
    language: 'en' | 'ja',
    maxMergeCount: number,
    maxGapMs: number
): Promise<SubtitleItem[]> => {
    const merged: SubtitleItem[] = [];
    let current: SubtitleItem | null = null;
    let mergeCount = 0;

    // Initialize NLP tools based on language
    let budouxParser: any = null;
    if (language === 'ja') {
        budouxParser = loadDefaultJapaneseParser();
    }

    // Detect sentence boundaries using NLP
    const isSentenceEnd = (accumulated: string, lang: 'en' | 'ja'): boolean => {
        if (lang === 'ja') {
            // For Japanese, check if text ends with sentence-ending markers
            const japaneseEndMarkers = /[。！？]$/;
            if (japaneseEndMarkers.test(accumulated.trim())) {
                return true;
            }

            // Heuristic check for common sentence-ending patterns when punctuation is missing
            // Checks for:
            // - Polite endings: です, ます, でした, ました
            // - Plain endings: だ, である
            // - Sentence-ending particles: よ, ね, な, わ, ぞ, ぜ
            // - Past tense plain forms: た (often sentence end, though context dependent)
            const heuristicEndings = /(?:です|ます|でした|ました|だ|である|ない|ん|の|よ|ね|な|わ|ぞ|ぜ|た)$/;

            // Use budoux to check if this forms a complete semantic unit
            if (budouxParser) {
                try {
                    const segments = budouxParser.parse(accumulated);
                    const lastSegment = segments[segments.length - 1];

                    // If budoux creates multiple segments and ends cleanly with punctuation OR heuristic pattern
                    if (segments.length > 1) {
                        if (japaneseEndMarkers.test(lastSegment)) return true;
                        if (heuristicEndings.test(lastSegment.trim())) return true;
                    }
                } catch (err) {
                    console.warn('Budoux parse error:', err);
                    // Fallback to regex check
                }
            }

            // Fallback if budoux fails or is not available
            return japaneseEndMarkers.test(accumulated.trim()) || heuristicEndings.test(accumulated.trim());
        } else {
            // For English, use compromise for smarter sentence detection
            const doc = nlp(accumulated);
            const sentences = doc.sentences().out('array');

            if (sentences.length === 0) return false;

            // Check if the text ends with proper sentence-ending punctuation
            const enEndMarkers = /[.!?]["']?\s*$/;
            if (!enEndMarkers.test(accumulated.trim())) {
                return false;
            }

            // Use compromise to verify it's a complete sentence
            const lastSentence = sentences[sentences.length - 1];
            if (!lastSentence) return false;

            // Additional checks to avoid splitting on abbreviations
            const text = accumulated.trim();
            const commonAbbrev = /\b(Mr|Mrs|Ms|Dr|Prof|Sr|Jr|vs|etc|e\.g|i\.e|Inc|Ltd|Co|St|Ave|Blvd|Rd)\.\s*$/i;
            if (commonAbbrev.test(text)) {
                return false;
            }

            // Check if it's a number followed by period
            if (/\d+\.\s*$/.test(text)) {
                return false;
            }

            return true;
        }
    };

    for (const item of items) {
        // Skip items with empty text after cleaning
        if (!item.text || item.text.trim().length === 0) {
            continue;
        }

        if (!current) {
            current = { ...item };
            mergeCount = 1;
        } else {
            const prevText = current.text.trim();
            const gap = item.start - current.end; // Time gap in milliseconds

            // Don't merge if gap is too large
            if (gap > maxGapMs) {
                merged.push(current);
                current = { ...item };
                mergeCount = 1;
            }
            // Don't merge if we've reached the max count
            else if (mergeCount >= maxMergeCount) {
                merged.push(current);
                current = { ...item };
                mergeCount = 1;
            }
            // Don't merge if previous text ends with a complete sentence
            else if (isSentenceEnd(prevText, language)) {
                merged.push(current);
                current = { ...item };
                mergeCount = 1;
            }
            // Merge: extend timeline and append text
            else {
                current.end = item.end;
                // For Japanese, don't add space between merged text
                // For English, add space
                const separator = language === 'ja' ? '' : ' ';
                current.text = `${current.text}${separator}${item.text}`.trim();
                mergeCount++;
            }
        }
    }
    if (current) merged.push(current);

    // Post-merge filtering: Remove lines that don't contain valid words of the target language
    return merged.filter(item => {
        const text = item.text.trim();
        if (!text) return false;

        if (language === 'ja') {
            // For Japanese, check if it contains any Hiragana, Katakana, or Kanji
            // This effectively filters out lines that are just numbers, symbols, or English-only (if strict)
            // The user requested "NLP capabilities", but for "has Japanese word", regex is the most robust "NLP" check here.
            // We could use budoux to parse, but it will parse anything.
            const hasJapanese = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]/.test(text);
            return hasJapanese;
        } else {
            // For English, check if there is at least one alphabetic character
            return /[a-z]/i.test(text);
        }
    });
};

const batchSubtitles = (items: SubtitleItem[], minSize: number = 200, maxSize: number = 300): SubtitleItem[][] => {
    const batches: SubtitleItem[][] = [];
    let currentIndex = 0;

    while (currentIndex < items.length) {
        let splitIndex = Math.min(currentIndex + maxSize, items.length);

        // If we are at the end, just take the rest
        if (splitIndex === items.length) {
            batches.push(items.slice(currentIndex, splitIndex));
            break;
        }

        // Search for a good split point between minSize and maxSize
        const searchStart = Math.min(currentIndex + minSize, items.length);
        const searchEnd = splitIndex;

        let bestSplit = -1;

        // Priority 1: Gap > 5s
        for (let i = searchStart; i < searchEnd; i++) {
            const gap = items[i].start - items[i - 1].end;
            if (gap > 5000) {
                bestSplit = i;
                break;
            }
        }

        // Priority 2: Gap > 3s
        if (bestSplit === -1) {
            for (let i = searchStart; i < searchEnd; i++) {
                const gap = items[i].start - items[i - 1].end;
                if (gap > 3000) {
                    bestSplit = i;
                    break;
                }
            }
        }

        // Priority 3: Gap > 2s
        if (bestSplit === -1) {
            for (let i = searchStart; i < searchEnd; i++) {
                const gap = items[i].start - items[i - 1].end;
                if (gap > 2000) {
                    bestSplit = i;
                    break;
                }
            }
        }

        // Fallback: Just split at maxSize if no good gap found
        if (bestSplit === -1) {
            bestSplit = splitIndex;
        }

        batches.push(items.slice(currentIndex, bestSplit));
        currentIndex = bestSplit;
    }

    return batches;
};

const mergeApi = async (
    items: SubtitleItem[],
    config: MergeConfig
): Promise<{ items: SubtitleItem[]; tokenUsage: number }> => {
    if (!config.llmConfig) throw new Error('LLM Config required for API strategy');

    const batches = batchSubtitles(items);
    const mergedItems: SubtitleItem[] = [];
    let totalTokens = 0;
    let processedCount = 0;

    // Use custom prompt or default
    const promptTemplate = config.customPrompt || DEFAULT_MERGE_PROMPT.content;

    for (const batch of batches) {
        // Map batch items to a map for easy lookup by ID (using index as ID)
        // We use global index to ensure uniqueness if needed, but for prompt we can use local batch index 
        // effectively if we map back correctly. However, to avoid confusion, let's use string IDs "1", "2"...
        const inputMap: Record<string, string> = {};
        const idToLocalIndex: Record<string, number> = {};
        const maxGapMs = config.maxGapMs || 3000;
        const globalStart = config.startIndex ?? 1;
        const baseIndex = items.indexOf(batch[0]);

        batch.forEach((item, idx) => {
            let text = item.text;
            // Check gap to next item
            if (idx < batch.length - 1) {
                const nextItem = batch[idx + 1];
                const gap = nextItem.start - item.end;
                if (gap > maxGapMs) {
                    text += ' [GAP]';
                }
            }
            const globalId = String(globalStart + baseIndex + idx);
            inputMap[globalId] = text;
            idToLocalIndex[globalId] = idx;
        });

        // Apply variables to prompt
        const prompt = applyPromptVariables(promptTemplate, {
            maxMergeCount: config.maxMergeCount || 3,
            maxGapMs: config.maxGapMs || 3000,
            input: JSON.stringify(inputMap, null, 2), // Pretty print for LLM readability
            speakers: JSON.stringify(config.speakers || [])
        });

        try {
            const response = await callLLM(
                config.llmConfig.provider,
                { apiKey: config.llmConfig.apiKey, model: config.llmConfig.model },
                [{ role: 'user', content: prompt }]
            );
            if (config.onLog) {
                config.onLog(`LLM ${config.llmConfig.provider} status ${response.statusCode ?? '-'}: merged chunk`);
            }

            if (response.usage) {
                totalTokens += response.usage.total_tokens;
            }

            // Parse response
            let content = response.content.trim();
            // Try to extract JSON if wrapped in markdown code blocks
            const jsonMatch = content.match(/```json\n([\s\S]*?)\n```/) || content.match(/```([\s\S]*?)```/);
            if (jsonMatch) {
                content = jsonMatch[1];
            } else {
                // If no code blocks, try to find the first '{' and last '}'
                const firstBrace = content.indexOf('{');
                const lastBrace = content.lastIndexOf('}');
                if (firstBrace !== -1 && lastBrace !== -1) {
                    content = content.substring(firstBrace, lastBrace + 1);
                }
            }

            // Expected format: { "result": [["1", "2"], ["3"]] }
            const parsed = JSON.parse(content);
            const resultGroups: string[][] = parsed.result;

            if (!Array.isArray(resultGroups)) {
                throw new Error('Invalid response format: result is not an array');
            }

            // Reconstruct merged items
            for (const group of resultGroups) {
                if (group.length === 0) continue;

                // Map string IDs back to local batch indices using idToLocalIndex
                const indices = group.map(id => idToLocalIndex[id]).filter((v) => typeof v === 'number');

                // Validate indices
                const validIndices = indices.filter(idx => idx >= 0 && idx < batch.length);
                if (validIndices.length === 0) continue;

                const firstItem = batch[validIndices[0]];
                const lastItem = batch[validIndices[validIndices.length - 1]];

                // Combine text
                // For Japanese, usually no space. For English, space.
                // But since we are merging full lines, we should probably check language.
                const separator = config.language === 'ja' ? '\u3000' : ' ';
                const mergedText = validIndices.map(idx => batch[idx].text).join(separator).trim();
                const cleanedText = cleanSubtitleText(mergedText, (config.postLLMPatterns && config.postLLMPatterns.length > 0) ? config.postLLMPatterns : DEFAULT_POST_LLM_PATTERNS);

                mergedItems.push({
                    start: firstItem.start,
                    end: lastItem.end,
                    text: cleanedText
                });
            }

        } catch (err: any) {
            if (config.onLog) {
                config.onLog(`LLM ${config.llmConfig?.provider} error: ${err.message}`);
            }
            console.error('Error in API merge chunk:', err);
            throw err;
        }

        processedCount += batch.length;
        if (config.onProgress) {
            config.onProgress(Math.min(processedCount / items.length * 100, 100));
        }
    }

    return { items: mergedItems, tokenUsage: totalTokens };
};
