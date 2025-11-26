import { describe, it, expect, vi } from 'vitest'
import { mergeSubtitles } from '../src/services/merge'
import { SubtitleItem } from '../src/services/subtitle'
import { callLLM } from '../src/services/llm'

vi.mock('../src/services/llm', () => ({ callLLM: vi.fn() }))

describe('Merge batching and prompt content', () => {
  it('includes actual input JSON in prompt', async () => {
    ;(callLLM as any).mockImplementation((_p: any, _c: any, messages: any[]) => {
      const prompt = messages[0].content as string
      expect(prompt).toMatch(/Actual Input/i)
      expect(prompt).toMatch(/\"1\"/)
      expect(prompt).toMatch(/Second subtitle/)
      return Promise.resolve({ content: '{"result":[["1","2"]]}' })
    })
    const items: SubtitleItem[] = [
      { start: 1000, end: 2000, text: 'First subtitle' },
      { start: 2000, end: 3000, text: 'Second subtitle' }
    ]
    await mergeSubtitles(items, {
      strategy: 'api', language: 'en', llmConfig: { provider: 'deepseek', apiKey: 'x', model: 'm' }
    })
  })

  it('falls back to maxSize when no candidate gaps', async () => {
    ;(callLLM as any).mockReset?.()
    ;(callLLM as any)
      .mockResolvedValueOnce({ content: '{"result":[["1","2"]]}', usage: { total_tokens: 10 } })
      .mockResolvedValueOnce({ content: '{"result":[["301"]]}', usage: { total_tokens: 20 } })
    const items: SubtitleItem[] = []
    let t = 0
    for (let i = 0; i < 400; i++) {
      const gap = 200
      items.push({ start: t, end: t + 1000, text: `Line ${i + 1}` })
      t = t + 1000 + gap
    }
    const result = await mergeSubtitles(items, {
      strategy: 'api', language: 'en', maxGapMs: 3000,
      llmConfig: { provider: 'dashscope', apiKey: 'k', model: 'qwen-turbo' }, startIndex: 1
    })
    expect((callLLM as any).mock.calls.length).toBe(2)
    expect(result.tokenUsage).toBe(30)
    const p1 = (callLLM as any).mock.calls[0][2][0].content as string
    const p2 = (callLLM as any).mock.calls[1][2][0].content as string
    expect(p1).toMatch(/\"300\"/)
    expect(p2).toMatch(/\"301\"/)
    expect(p2).toMatch(/\"400\"/)
  })

  it('picks >5000ms gap first within 200-300 window', async () => {
    ;(callLLM as any).mockReset?.()
    ;(callLLM as any)
      .mockResolvedValueOnce({ content: '{"result":[["1"]]}', usage: { total_tokens: 10 } })
      .mockResolvedValueOnce({ content: '{"result":[["205"]]}', usage: { total_tokens: 20 } })
    const items: SubtitleItem[] = []
    let t = 0
    for (let i = 0; i < 400; i++) {
      const gap = (i === 205) ? 6000 : 200
      items.push({ start: t, end: t + 1000, text: `Line ${i + 1}` })
      t = t + 1000 + gap
    }
    const result = await mergeSubtitles(items, {
      strategy: 'api', language: 'en', maxGapMs: 3000,
      llmConfig: { provider: 'dashscope', apiKey: 'k', model: 'qwen-turbo' }, startIndex: 1
    })
    expect((callLLM as any).mock.calls.length).toBe(2)
    expect(result.tokenUsage).toBe(30)
    const p1 = (callLLM as any).mock.calls[0][2][0].content as string
    const p2 = (callLLM as any).mock.calls[1][2][0].content as string
    expect(p1).toMatch(/\"1\"/)
    expect(p2).toMatch(/\"400\"/)
    expect(p2).toMatch(/\"2\d\d\"/)
  })

  it('picks >3000ms when no >5000ms', async () => {
    ;(callLLM as any).mockReset?.()
    ;(callLLM as any)
      .mockResolvedValueOnce({ content: '{"result":[["1"]]}', usage: { total_tokens: 10 } })
      .mockResolvedValueOnce({ content: '{"result":[["205"]]}', usage: { total_tokens: 20 } })
    const items: SubtitleItem[] = []
    let t = 0
    for (let i = 0; i < 400; i++) {
      const gap = (i === 205) ? 3500 : 200
      items.push({ start: t, end: t + 1000, text: `Line ${i + 1}` })
      t = t + 1000 + gap
    }
    await mergeSubtitles(items, {
      strategy: 'api', language: 'en', maxGapMs: 3000,
      llmConfig: { provider: 'dashscope', apiKey: 'k', model: 'qwen-turbo' }, startIndex: 1
    })
    expect((callLLM as any).mock.calls.length).toBe(2)
  })

  it('picks >2000ms when no >5000ms or >3000ms', async () => {
    ;(callLLM as any).mockReset?.()
    ;(callLLM as any)
      .mockResolvedValueOnce({ content: '{"result":[["1"]]}', usage: { total_tokens: 10 } })
      .mockResolvedValueOnce({ content: '{"result":[["205"]]}', usage: { total_tokens: 20 } })
    const items: SubtitleItem[] = []
    let t = 0
    for (let i = 0; i < 400; i++) {
      const gap = (i === 205) ? 2500 : 200
      items.push({ start: t, end: t + 1000, text: `Line ${i + 1}` })
      t = t + 1000 + gap
    }
    await mergeSubtitles(items, {
      strategy: 'api', language: 'en', maxGapMs: 3000,
      llmConfig: { provider: 'dashscope', apiKey: 'k', model: 'qwen-turbo' }, startIndex: 1
    })
    expect((callLLM as any).mock.calls.length).toBe(2)
  })

  it('aborts merge when LLM call fails', async () => {
    ;(callLLM as any).mockRejectedValue(new Error('403 Forbidden'))
    const items: SubtitleItem[] = [
      { start: 1000, end: 2000, text: 'A' },
      { start: 2000, end: 3000, text: 'B' }
    ]
    await expect(mergeSubtitles(items, {
      strategy: 'api', language: 'en', llmConfig: { provider: 'deepseek', apiKey: 'x', model: 'm' }
    })).rejects.toThrow(/403 Forbidden/)
  })
})
