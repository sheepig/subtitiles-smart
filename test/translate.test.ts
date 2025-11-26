import { describe, it, expect, vi, beforeEach } from 'vitest';
import { translateLocal, translateAPI, NLLB_LANG_CODES } from '../src/services/translate';
import type { SubtitleItem } from '../src/services/subtitle';

// Mock worker
const mockPostMessage = vi.fn();
const mockTerminate = vi.fn();

// Mock Worker constructor
class MockWorker {
    onmessage: ((e: MessageEvent) => void) | null = null;
    onerror: ((e: ErrorEvent) => void) | null = null;
    postMessage = mockPostMessage;
    terminate = mockTerminate;

    constructor() {
        // Simulate worker processing
        mockPostMessage.mockImplementation((data) => {
            if (data.type === 'translate') {
                // Simulate async processing
                setTimeout(() => {
                    if (this.onmessage) {
                        // Progress
                        this.onmessage({ data: { type: 'progress', payload: { progress: 0.5 } } } as MessageEvent);

                        // Success
                        const translatedItems = data.payload.items.map((item: SubtitleItem) => ({
                            ...item,
                            text: `[Translated] ${item.text}`
                        }));

                        this.onmessage({ data: { type: 'success', payload: { translatedItems } } } as MessageEvent);
                    }
                }, 10);
            }
        });
    }
}

global.Worker = MockWorker as any;

// Mock LLM
vi.mock('../src/services/llm', () => ({
    callLLM: vi.fn().mockResolvedValue({
        content: '{"result": {"1": "Translated Text", "2": "Translated Text"}}',
        usage: { total_tokens: 10 }
    })
}));

describe('Translation Service', () => {
    const sampleItems: SubtitleItem[] = [
        { start: 1000, end: 2000, text: 'Hello World' },
        { start: 3000, end: 4000, text: 'Test Subtitle' }
    ];

    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('Language Codes', () => {
        it('should have correct NLLB codes for top languages', () => {
            expect(NLLB_LANG_CODES['en']).toBe('eng_Latn');
            expect(NLLB_LANG_CODES['ja']).toBe('jpn_Jpan');
            expect(NLLB_LANG_CODES['zh-CN']).toBe('zho_Hans');
            expect(NLLB_LANG_CODES['ko']).toBe('kor_Hang');
        });
    });

    describe('translateLocal', () => {
        it('should throw error if model path is missing', async () => {
            await expect(translateLocal(sampleItems, {
                sourceLang: 'en',
                targetLang: 'ja',
                modelPath: ''
            })).rejects.toThrow('Model path is required');
        });

        it('should translate items using worker', async () => {
            const onProgress = vi.fn();
            const result = await translateLocal(sampleItems, {
                sourceLang: 'en',
                targetLang: 'ja',
                modelPath: '/tmp/model',
                onProgress
            });

            expect(result).toHaveLength(2);
            expect(result[0].text).toContain('[Translated]');
            expect(result[0].start).toBe(1000); // Timestamp preserved
            expect(onProgress).toHaveBeenCalled();
        });

        it('should apply regex cleaning', async () => {
            const itemsWithTags = [
                { start: 1000, end: 2000, text: '[Music] Hello' }
            ];

            await translateLocal(itemsWithTags, {
                sourceLang: 'en',
                targetLang: 'ja',
                modelPath: '/tmp/model',
                customCleanPatterns: ['\\[.*?\\]']
            });

            // Verify worker received cleaned text
            expect(mockPostMessage).toHaveBeenCalledWith(expect.objectContaining({
                payload: expect.objectContaining({
                    items: expect.arrayContaining([
                        expect.objectContaining({ text: 'Hello' })
                    ])
                })
            }));
        });
    });

    describe('translateAPI', () => {
        it('should throw error if API key is missing', async () => {
            await expect(translateAPI(sampleItems, {
                sourceLang: 'en',
                targetLang: 'ja',
                llmProvider: 'deepseek',
                apiKey: '',
                model: 'test-model'
            })).rejects.toThrow('API Key and Model are required');
        });

        it('should translate items using API', async () => {
            const onProgress = vi.fn();
            const result = await translateAPI(sampleItems, {
                sourceLang: 'en',
                targetLang: 'ja',
                llmProvider: 'deepseek',
                apiKey: 'test-key',
                model: 'test-model',
                onProgress
            });

            expect(result.items).toHaveLength(2);
            expect(result.items[0].text).toBe('Translated Text');
            expect(result.tokenUsage).toBeGreaterThan(0);
            expect(onProgress).toHaveBeenCalled();
        });

        it('should use custom system prompt when provided', async () => {
            const spy = vi.fn().mockResolvedValue({ content: '{"result": {"1": "Translated Text", "2": "Translated Text"}}' });
            (await import('../src/services/llm')).callLLM = spy as any;

            const customPrompt = 'Custom System Prompt';
            await translateAPI(sampleItems, {
                sourceLang: 'en',
                targetLang: 'ja',
                llmProvider: 'deepseek',
                apiKey: 'test-key',
                model: 'test-model',
                systemPrompt: customPrompt
            });

            const args = spy.mock.calls[0][2];
            expect(args[0].role).toBe('system');
            expect(args[0].content).toBe(customPrompt);
        });
    });
});
