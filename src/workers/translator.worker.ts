/// <reference lib="webworker" />

import { pipeline, env } from '@xenova/transformers';
import type { SubtitleItem } from '../services/subtitle';

// Disable remote models, use only local path
env.allowRemoteModels = false;

interface TranslateRequest {
    type: 'translate';
    payload: {
        items: SubtitleItem[];
        sourceLang: string; // NLLB code like 'jpn_Jpan'
        targetLang: string; // NLLB code like 'eng_Latn'
        modelPath: string;
    };
}

self.onmessage = async (e: MessageEvent<TranslateRequest>) => {
    const { type, payload } = e.data;

    if (type === 'translate') {
        try {
            const { items, sourceLang, targetLang, modelPath } = payload;

            // Configure local model path
            env.localModelPath = modelPath;

            // @ts-ignore
            const globalAny = self as any;
            globalAny.__translatorCache = globalAny.__translatorCache || { translator: null as any, path: null as string | null };

            if (!globalAny.__translatorCache.translator || globalAny.__translatorCache.path !== modelPath) {
                self.postMessage({ type: 'progress', payload: { progress: 0.05 } });
                globalAny.__translatorCache.translator = await pipeline('translation', modelPath);
                globalAny.__translatorCache.path = modelPath;
                self.postMessage({ type: 'progress', payload: { progress: 0.15 } });
            } else {
                self.postMessage({ type: 'progress', payload: { progress: 0.15 } });
            }

            const translator = globalAny.__translatorCache.translator as any;
            const translatedItems: SubtitleItem[] = [];

            // Translate each item (1:1 mapping to preserve timestamps)
            for (let i = 0; i < items.length; i++) {
                const item = items[i];

                // Skip empty text
                if (!item.text.trim()) {
                    translatedItems.push(item);
                    continue;
                }

                // Translate with source and target language codes
                const result: any = await translator(item.text, {
                    src_lang: sourceLang,
                    tgt_lang: targetLang
                });

                // Extract translated text
                const translatedText = Array.isArray(result) ? (result[0] as any).translation_text : (result as any).translation_text;

                translatedItems.push({
                    start: item.start,
                    end: item.end,
                    text: translatedText
                });

                // Update progress (15% to 100%)
                const progress = 0.15 + (0.85 * (i + 1) / items.length);
                self.postMessage({
                    type: 'progress',
                    payload: { progress }
                });
            }

            // Send success response
            self.postMessage({
                type: 'success',
                payload: { translatedItems }
            });

        } catch (error: any) {
            console.error('Worker translation error:', error);
            self.postMessage({
                type: 'error',
                payload: { message: error.message || 'Translation failed' }
            });
        }
    }
};
