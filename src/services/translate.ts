import type { SubtitleItem } from './subtitle';
import { cleanSubtitleText } from './subtitle';
import type { LLMProviderName } from './llm';
import { callLLM } from './llm';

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
    customCleanPatterns?: string[];
    onProgress?: (progress: number) => void;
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

    // Use Web Worker for translation to avoid blocking main thread
    return new Promise((resolve, reject) => {
        const worker = new Worker(new URL('../workers/translator.worker.ts', import.meta.url), {
            type: 'module'
        });

        worker.onmessage = (e) => {
            const { type, payload } = e.data;

            if (type === 'progress') {
                onProgress?.(payload.progress);
            } else if (type === 'success') {
                worker.terminate();
                resolve(payload.translatedItems);
            } else if (type === 'error') {
                worker.terminate();
                reject(new Error(payload.message));
            }
        };

        worker.onerror = (error) => {
            worker.terminate();
            reject(error);
        };

        // Send translation request to worker
        worker.postMessage({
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
    const { sourceLang, targetLang, llmProvider, apiKey, model, customCleanPatterns = [], onProgress } = options;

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

    // Translate each subtitle item (1:1 mapping)
    for (let i = 0; i < cleanedItems.length; i++) {
        const item = cleanedItems[i];

        try {
            const response = await callLLM(
                llmProvider,
                { apiKey, model },
                [
                    {
                        role: 'system',
                        content: `You are a professional translator. Translate the following subtitle text from ${sourceName} to ${targetName}. Only output the translated text, nothing else.`
                    },
                    {
                        role: 'user',
                        content: item.text
                    }
                ]
            );

            translatedItems.push({
                start: item.start,
                end: item.end,
                text: response.content.trim()
            });

            if (response.usage) {
                totalTokens += response.usage.total_tokens;
            }

            // Update progress
            onProgress?.((i + 1) / cleanedItems.length);

        } catch (error: any) {
            throw new Error(`Translation failed at item ${i + 1}: ${error.message}`);
        }
    }

    return {
        items: translatedItems,
        tokenUsage: totalTokens
    };
}
