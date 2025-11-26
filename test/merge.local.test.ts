import { describe, it, expect } from 'vitest'
import { mergeSubtitles } from '../src/services/merge'
import { SubtitleItem } from '../src/services/subtitle'

describe('Local Merge Filtering', () => {
  it('filters non-English when language=en', async () => {
    const items: SubtitleItem[] = [
      { start: 1000, end: 2000, text: 'Hello world' },
      { start: 2000, end: 3000, text: '...' },
      { start: 3000, end: 4000, text: '123' },
      { start: 4000, end: 5000, text: '!!!' },
      { start: 5000, end: 6000, text: 'This is valid.' }
    ]
    const result = await mergeSubtitles(items, { strategy: 'local', language: 'en', maxMergeCount: 1 })
    expect(result.items).toHaveLength(2)
    expect(result.items[0].text).toBe('Hello world')
    expect(result.items[1].text).toBe('This is valid.')
  })

  it('returns items unchanged for non-English (filter-only path)', async () => {
    const items: SubtitleItem[] = [
      { start: 1000, end: 2000, text: 'こんにちは' },
      { start: 2000, end: 3000, text: '...' },
      { start: 3000, end: 4000, text: '123' },
      { start: 4000, end: 5000, text: 'Hello' },
      { start: 5000, end: 6000, text: '世界' }
    ]
    const result = await mergeSubtitles(items, { strategy: 'local', language: 'ja', localLanguageMode: 'other', maxMergeCount: 1 })
    expect(result.items).toHaveLength(items.length)
    expect(result.items[0].text).toBe('こんにちは')
    expect(result.items[4].text).toBe('世界')
  })

  it('does not merge when localLanguageMode is other', async () => {
    const items: SubtitleItem[] = [
      { start: 1000, end: 2000, text: 'これは' },
      { start: 2000, end: 3000, text: 'ペンです' },
      { start: 3000, end: 4000, text: 'それは' },
      { start: 4000, end: 5000, text: '何ですか' }
    ]
    const result = await mergeSubtitles(items, { strategy: 'local', language: 'ja', localLanguageMode: 'other', maxMergeCount: 5 })
    expect(result.items).toHaveLength(items.length)
  })

  it('honors maxGapMs for local strategy', async () => {
    const items: SubtitleItem[] = [
      { start: 1000, end: 2000, text: 'First subtitle' },
      { start: 6000, end: 7000, text: 'Second subtitle' },
      { start: 7500, end: 8500, text: 'Third subtitle' }
    ]
    const result = await mergeSubtitles(items, { strategy: 'local', language: 'en', maxMergeCount: 5, maxGapMs: 3000 })
    expect(result.items).toHaveLength(2)
    expect(result.items[0].text).toBe('First subtitle')
    expect(result.items[1].text).toBe('Second subtitle Third subtitle')
  })
})
