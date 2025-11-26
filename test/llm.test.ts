import { describe, it, expect, vi } from 'vitest'
import { callLLM } from '../src/services/llm'
import axios from 'axios'

vi.mock('axios', () => {
  return {
    default: {
      post: vi.fn(),
    },
  }
})

describe('LLM error formatting', () => {
  it('should include status, code, type, trace and message in error', async () => {
    ;(axios as any).post.mockRejectedValue({
      response: {
        status: 403,
        statusText: 'Forbidden',
        data: { error: { code: 'unauthorized', type: 'auth_error', message: 'Invalid API key' } },
        headers: { 'x-ds-trace-id': 'trace-abc' },
      },
    })

    await expect(
      callLLM('deepseek', { apiKey: 'k', model: 'm', baseURL: 'https://api.deepseek.com' }, [
        { role: 'user', content: 'hi' },
      ])
    ).rejects.toThrow(/403 Forbidden/)
    await expect(
      callLLM('deepseek', { apiKey: 'k', model: 'm', baseURL: 'https://api.deepseek.com' }, [
        { role: 'user', content: 'hi' },
      ])
    ).rejects.toThrow(/code=unauthorized/)
    await expect(
      callLLM('deepseek', { apiKey: 'k', model: 'm', baseURL: 'https://api.deepseek.com' }, [
        { role: 'user', content: 'hi' },
      ])
    ).rejects.toThrow(/type=auth_error/)
    await expect(
      callLLM('deepseek', { apiKey: 'k', model: 'm', baseURL: 'https://api.deepseek.com' }, [
        { role: 'user', content: 'hi' },
      ])
    ).rejects.toThrow(/trace=trace-abc/)
    await expect(
      callLLM('deepseek', { apiKey: 'k', model: 'm', baseURL: 'https://api.deepseek.com' }, [
        { role: 'user', content: 'hi' },
      ])
    ).rejects.toThrow(/msg=Invalid API key/)
  })
})
