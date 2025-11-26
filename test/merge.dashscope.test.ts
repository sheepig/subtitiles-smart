import { describe, it, expect, vi } from 'vitest'
import { mergeSubtitles } from '../src/services/merge'
import { SubtitleItem } from '../src/services/subtitle'
import { callLLM } from '../src/services/llm'

vi.mock('../src/services/llm', () => ({ callLLM: vi.fn() }))

describe('DashScope response reconstruction', () => {
  it('reconstructs merged items and reports token usage', async () => {
    ;(callLLM as any).mockResolvedValue({
      content: '{\n  "result": [\n    ["386"],\n    ["387", "388"],\n    ["389", "390"],\n    ["391"],\n    ["392"],\n    ["393"],\n    ["394"],\n    ["395"]\n  ]\n}',
      usage: { total_tokens: 715 }
    })
    const items: SubtitleItem[] = []
    let t = 0
    const make = (text: string) => ({ start: t, end: t + 1000, text })
    const texts = ['A','B','C','D','E','F','G','H','I','J']
    for (let i = 0; i < 10; i++) { items.push(make(texts[i])); t += 1200 }
    const result = await mergeSubtitles(items, {
      strategy: 'api', language: 'en', maxGapMs: 5000, startIndex: 386,
      llmConfig: { provider: 'dashscope', apiKey: 'k', model: 'qwen-turbo' }
    })
    expect(result.tokenUsage).toBe(715)
    expect(result.items.length).toBe(8)
  })
})
