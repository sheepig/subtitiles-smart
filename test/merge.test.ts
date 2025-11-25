import { describe, it, expect, vi } from 'vitest';
import { mergeSubtitles } from '../src/services/merge';
import { SubtitleItem } from '../src/services/subtitle';

// Mock the LLM call
vi.mock('../src/services/llm', () => ({
    callLLM: vi.fn()
}));

describe('Merge Service', () => {
    describe('Local Merge Filtering', () => {
        it('should filter out non-English lines when language is English', async () => {
            const items: SubtitleItem[] = [
                { start: 1000, end: 2000, text: 'Hello world' },
                { start: 2000, end: 3000, text: '...' },
                { start: 3000, end: 4000, text: '123' },
                { start: 4000, end: 5000, text: '!!!' },
                { start: 5000, end: 6000, text: 'This is valid.' }
            ];

            const result = await mergeSubtitles(items, {
                strategy: 'local',
                language: 'en',
                maxMergeCount: 1 // Disable merging to test filtering isolation
            });

            expect(result.items).toHaveLength(2);
            expect(result.items[0].text).toBe('Hello world');
            expect(result.items[1].text).toBe('This is valid.');
        });

        it('should filter out non-Japanese lines when language is Japanese', async () => {
            const items: SubtitleItem[] = [
                { start: 1000, end: 2000, text: 'こんにちは' },
                { start: 2000, end: 3000, text: '...' },
                { start: 3000, end: 4000, text: '123' },
                { start: 4000, end: 5000, text: 'Hello' }, // English only should be filtered out if we strictly check for Japanese chars
                { start: 5000, end: 6000, text: '世界' }
            ];

            const result = await mergeSubtitles(items, {
                strategy: 'local',
                language: 'ja',
                maxMergeCount: 1
            });

            expect(result.items).toHaveLength(2);
            expect(result.items[0].text).toBe('こんにちは');
            expect(result.items[1].text).toBe('世界');
        });

        it('should keep mixed content if it contains target language', async () => {
            const items: SubtitleItem[] = [
                { start: 1000, end: 2000, text: 'Hello 世界' }
            ];

            const result = await mergeSubtitles(items, {
                strategy: 'local',
                language: 'ja',
                maxMergeCount: 1
            });

            expect(result.items).toHaveLength(1);
            expect(result.items[0].text).toBe('Hello 世界');
        });

        it('should merge Japanese lines based on heuristics (no punctuation)', async () => {
            const items: SubtitleItem[] = [
                { start: 1000, end: 2000, text: 'これは' },
                { start: 2000, end: 3000, text: 'ペンです' }, // Ends with 'です'
                { start: 3000, end: 4000, text: 'それは' },
                { start: 4000, end: 5000, text: '何ですか' } // Ends with 'か' (heuristic)
            ];

            const result = await mergeSubtitles(items, {
                strategy: 'local',
                language: 'ja',
                maxMergeCount: 5
            });

            // Expected: "これはペンです" and "それは何ですか"
            expect(result.items).toHaveLength(2);
            expect(result.items[0].text).toBe('これはペンです');
            expect(result.items[1].text).toBe('それは何ですか');
        });

        it('should merge Japanese lines based on particle heuristics', async () => {
            const items: SubtitleItem[] = [
                { start: 1000, end: 2000, text: 'そう' },
                { start: 2000, end: 3000, text: 'だね' }, // Ends with 'ね'
                { start: 3000, end: 4000, text: '行く' },
                { start: 4000, end: 5000, text: 'よ' } // Ends with 'よ'
            ];

            const result = await mergeSubtitles(items, {
                strategy: 'local',
                language: 'ja',
                maxMergeCount: 5
            });

            expect(result.items).toHaveLength(2);
            expect(result.items[0].text).toBe('そうだね');
            expect(result.items[1].text).toBe('行くよ');
        });

        it('should not merge if gap exceeds maxGapMs', async () => {
            const items: SubtitleItem[] = [
                { start: 1000, end: 2000, text: 'First subtitle' },
                { start: 6000, end: 7000, text: 'Second subtitle' }, // 4000ms gap (exceeds 3000ms default)
                { start: 7500, end: 8500, text: 'Third subtitle' }  // 500ms gap (within limit)
            ];

            const result = await mergeSubtitles(items, {
                strategy: 'local',
                language: 'en',
                maxMergeCount: 5,
                maxGapMs: 3000 // 3 seconds max gap
            });

            // First should be alone, second and third should merge
            expect(result.items).toHaveLength(2);
            expect(result.items[0].text).toBe('First subtitle');
            expect(result.items[1].text).toBe('Second subtitle Third subtitle');
        });

        it('should merge if gap is within maxGapMs', async () => {
            const items: SubtitleItem[] = [
                { start: 1000, end: 2000, text: 'First part' },
                { start: 4000, end: 5000, text: 'second part' }, // 2000ms gap (within 3000ms)
                { start: 6500, end: 7500, text: 'third part' }  // 1500ms gap (within 3000ms)
            ];

            const result = await mergeSubtitles(items, {
                strategy: 'local',
                language: 'en',
                maxMergeCount: 5,
                maxGapMs: 3000
            });

            // All should merge
            expect(result.items).toHaveLength(1);
            expect(result.items[0].text).toBe('First part second part third part');
        });
    });
});
