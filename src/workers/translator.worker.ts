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

            // Send progress update
            self.postMessage({
                type: 'progress',
                payload: { progress: 0.05 }
            });

            // Load translation pipeline
            const translator = await pipeline('translation', modelPath);

            self.postMessage({
                type: 'progress',
                payload: { progress: 0.15 }
            });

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
                const result = await translator(item.text, {
                    src_lang: sourceLang,
                    tgt_lang: targetLang
                });

                // Extract translated text
                const translatedText = Array.isArray(result) ? result[0].translation_text : result.translation_text;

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
