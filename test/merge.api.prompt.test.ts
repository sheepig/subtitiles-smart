import { describe, it, expect, vi } from 'vitest'
import { mergeSubtitles } from '../src/services/merge'
import { SubtitleItem } from '../src/services/subtitle'
import { callLLM } from '../src/services/llm'

vi.mock('../src/services/llm', () => ({ callLLM: vi.fn() }))

describe('API Merge Prompt', () => {
  it('includes speakers list in prompt variables', async () => {
    ;(callLLM as any).mockImplementation((_p: any, _c: any, messages: any[]) => {
      const prompt = messages[0].content as string
      expect(prompt).toContain('speakers')
      expect(prompt).toContain('John')
      expect(prompt).toContain('Mary')
      return Promise.resolve({ content: '{"result":[["1","2"]]}' })
    })
    const items: SubtitleItem[] = [
      { start: 1000, end: 2000, text: 'John: Hello' },
      { start: 2000, end: 3000, text: 'Mary: Hi' }
    ]
    await mergeSubtitles(items, {
      strategy: 'api', language: 'en', llmConfig: { provider: 'deepseek', apiKey: 'x', model: 'm' }, speakers: ['John', 'Mary']
    })
  })

  it('instructs inference without fixing speaker formats', async () => {
    ;(callLLM as any).mockImplementation((_p: any, _c: any, messages: any[]) => {
      const prompt = messages[0].content as string
      expect(prompt).toMatch(/formats are not fixed/i)
      expect(prompt).toMatch(/infer.*robustly/i)
      expect(prompt).toMatch(/speaker labels/i)
      return Promise.resolve({ content: '{"result":[["1"],["2"]]}' })
    })
    const items: SubtitleItem[] = [
      { start: 1000, end: 2000, text: '(John) Hello' },
      { start: 2000, end: 3000, text: 'Mary: Hi' }
    ]
    await mergeSubtitles(items, {
      strategy: 'api', language: 'en', llmConfig: { provider: 'deepseek', apiKey: 'x', model: 'm' }
    })
  })
})
