import type { SubtitleItem } from './subtitle';
import { cleanSubtitleText } from './subtitle';
import type { LLMProviderName } from './llm';
import { callLLM } from './llm';
import { DEFAULT_TRANSLATE_PROMPT, applyPromptVariables } from './prompts';

export type LanguageCode = 'en' | 'zh-CN' | 'hi' | 'es' | 'fr' | 'ar' | 'bn' | 'pt' | 'ru' | 'ur' |
    'id' | 'de' | 'ja' | 'tr' | 'ko' | 'mr' | 'te' | 'ta' | 'vi' | 'it';

export const LANGUAGE_NAMES: Record<LanguageCode, string> = {
    'en': 'English',
    'zh-CN': 'Chinese (Simplified)',
    'hi': 'Hindi',
    'es': 'Spanish',
    'fr': 'French',
    'ar': 'Arabic',
    'bn': 'Bengali',
    'pt': 'Portuguese',
    'ru': 'Russian',
    'ur': 'Urdu',
    'id': 'Indonesian',
    'de': 'German',
    'ja': 'Japanese',
    'tr': 'Turkish',
    'ko': 'Korean',
    'mr': 'Marathi',
    'te': 'Telugu',
    'ta': 'Tamil',
    'vi': 'Vietnamese',
    'it': 'Italian'
};

export const NLLB_LANG_CODES: Record<LanguageCode, string> = {
    'en': 'eng_Latn',
    'zh-CN': 'zho_Hans',
    'hi': 'hin_Deva',
    'es': 'spa_Latn',
    'fr': 'fra_Latn',
    'ar': 'arb_Arab',
    'bn': 'ben_Beng',
    'pt': 'por_Latn',
    'ru': 'rus_Cyrl',
    'ur': 'urd_Arab',
    'id': 'ind_Latn',
    'de': 'deu_Latn',
    'ja': 'jpn_Jpan',
    'tr': 'tur_Latn',
    'ko': 'kor_Hang',
    'mr': 'mar_Deva',
    'te': 'tel_Telu',
    'ta': 'tam_Taml',
    'vi': 'vie_Latn',
    'it': 'ita_Latn'
};

let sharedTranslatorWorker: Worker | null = null;

interface TranslateLocalOptions {
    sourceLang: LanguageCode;
    targetLang: LanguageCode;
    modelPath: string;
    customCleanPatterns?: string[];
    onProgress?: (progress: number) => void;
}

interface TranslateAPIOptions {
    sourceLang: LanguageCode;
    targetLang: LanguageCode;
    llmProvider: LLMProviderName;
    apiKey: string;
    model: string;
    baseURL?: string;
    customCleanPatterns?: string[];
    onProgress?: (progress: number) => void;
    systemPrompt?: string;
    onLog?: (message: string) => void;
    speakers?: string[];
    batchSize?: number;
}

/**
 * Translate subtitles locally using Transformers.js (via Web Worker)
 */
export async function translateLocal(
    items: SubtitleItem[],
    options: TranslateLocalOptions
): Promise<SubtitleItem[]> {
    const { sourceLang, targetLang, modelPath, customCleanPatterns = [], onProgress } = options;

    if (!modelPath) {
        throw new Error('Model path is required for local translation. Please configure it in Settings.');
    }

    // Clean subtitles first if patterns provided
    let cleanedItems = items;
    if (customCleanPatterns.length > 0) {
        cleanedItems = items.map(item => ({
            ...item,
            text: cleanSubtitleText(item.text, customCleanPatterns)
        }));
    }

    return new Promise((resolve, reject) => {
        sharedTranslatorWorker = sharedTranslatorWorker || new Worker(new URL('../workers/translator.worker.ts', import.meta.url), { type: 'module' });

        sharedTranslatorWorker.onmessage = (e: MessageEvent) => {
            const { type, payload } = (e.data || {}) as any;
            if (type === 'progress') {
                onProgress?.(payload.progress);
            } else if (type === 'success') {
                resolve(payload.translatedItems);
            } else if (type === 'error') {
                reject(new Error(payload.message));
            }
        };

        sharedTranslatorWorker.onerror = (error: any) => {
            reject(error);
        };

        sharedTranslatorWorker.postMessage({
            type: 'translate',
            payload: {
                items: cleanedItems,
                sourceLang: NLLB_LANG_CODES[sourceLang],
                targetLang: NLLB_LANG_CODES[targetLang],
                modelPath
            }
        });
    });
}

/**
 * Translate subtitles using LLM API
 */
export async function translateAPI(
    items: SubtitleItem[],
    options: TranslateAPIOptions
): Promise<{ items: SubtitleItem[]; tokenUsage: number }> {
    const { sourceLang, targetLang, llmProvider, apiKey, model, baseURL, customCleanPatterns = [], onProgress, systemPrompt: systemPromptInput, speakers = [] } = options;

    if (!apiKey || !model) {
        throw new Error('API Key and Model are required for API translation.');
    }

    // Clean subtitles first if patterns provided
    let cleanedItems = items;
    if (customCleanPatterns.length > 0) {
        cleanedItems = items.map(item => ({
            ...item,
            text: cleanSubtitleText(item.text, customCleanPatterns)
        }));
    }

    const translatedItems: SubtitleItem[] = [];
    let totalTokens = 0;

    const sourceName = LANGUAGE_NAMES[sourceLang];
    const targetName = LANGUAGE_NAMES[targetLang];
    const promptTemplate = systemPromptInput || DEFAULT_TRANSLATE_PROMPT.content;

    // Batch to reduce token usage and match merge-style input
    const batchSize = Math.max(1, Math.min(options.batchSize ?? 200, 1000));
    for (let startIdx = 0; startIdx < cleanedItems.length; startIdx += batchSize) {
        const batch = cleanedItems.slice(startIdx, Math.min(startIdx + batchSize, cleanedItems.length));

        const inputMap: Record<string, string> = {};
        const idToLocalIndex: Record<string, number> = {};
        batch.forEach((item, idx) => {
            const id = String(startIdx + idx + 1);
            inputMap[id] = item.text;
            idToLocalIndex[id] = idx;
        });

        const prompt = applyPromptVariables(promptTemplate, {
            sourceLang: sourceName,
            targetLang: targetName,
            speakers: JSON.stringify(speakers || []),
            input: JSON.stringify(inputMap, null, 2)
        });

        try {
            const response = await callLLM(
                llmProvider,
                { apiKey, model, baseURL },
                [
                    { role: 'system', content: promptTemplate },
                    { role: 'user', content: prompt }
                ]
            );
            options.onLog?.(`LLM ${llmProvider} status ${response.statusCode ?? '-'}: translated batch ${Math.floor(startIdx / batchSize) + 1}`);

            if (response.usage) {
                totalTokens += response.usage.total_tokens;
            }

            // Extract JSON object
            let content = response.content.trim();
            const jsonMatch = content.match(/```json\n([\s\S]*?)\n```/) || content.match(/```([\s\S]*?)```/);
            if (jsonMatch) {
                content = jsonMatch[1];
            } else {
                const firstBrace = content.indexOf('{');
                const lastBrace = content.lastIndexOf('}');
                if (firstBrace !== -1 && lastBrace !== -1) {
                    content = content.substring(firstBrace, lastBrace + 1);
                }
            }

            const parsed = JSON.parse(content);
            const resultObj: Record<string, string> = parsed && parsed.result && typeof parsed.result === 'object' && !Array.isArray(parsed.result)
                ? parsed.result
                : parsed;

            if (!resultObj || typeof resultObj !== 'object' || Array.isArray(resultObj)) {
                throw new Error('Invalid response format: expected an object of id -> translated text');
            }

            // Build translated items for this batch
            Object.keys(inputMap).forEach((id) => {
                const localIndex = idToLocalIndex[id];
                const original = batch[localIndex];
                const translated = (resultObj[id] ?? '').trim();
                translatedItems.push({
                    start: original.start,
                    end: original.end,
                    text: translated || original.text
                });
            });

            // Update progress
            const processed = Math.min(startIdx + batch.length, cleanedItems.length);
            onProgress?.(processed / cleanedItems.length);

        } catch (error: any) {
            options.onLog?.(`LLM ${llmProvider} error: ${error.message}`);
            throw new Error(`Translation batch failed: ${error.message}`);
        }
    }

    return { items: translatedItems, tokenUsage: totalTokens };
}
