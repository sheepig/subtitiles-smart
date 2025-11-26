import { describe, it, expect } from 'vitest'
import { parseSubtitles, stringifySubtitles, detectStartIndex } from '../src/services/subtitle'

describe('Subtitle stringify with start index', () => {
  it('should keep numbering starting from first index in input', () => {
    const input = [
      '5',
      '00:00:01,000 --> 00:00:02,000',
      'Hello',
      '',
      '7',
      '00:00:02,500 --> 00:00:04,000',
      'World',
      '',
    ].join('\n')

    const items = parseSubtitles(input)
    const startIndex = detectStartIndex(input)
    const output = stringifySubtitles(items, 'srt', startIndex)

    const lines = output.trim().split('\n')
    expect(lines[0]).toBe('5')
    expect(lines[4]).toBe('6')
  })

  it('should keep numbering when first index is 386 with multiline text', () => {
    const input = [
      '386',
      '00:22:22,090 --> 00:22:23,884',
      '{\\an8}（シン）ん？　報告書…',
      '',
      '387',
      '00:22:27,637 --> 00:22:28,597',
      '{\\an8}（レーナ）',
      '“忘れないで”と',
      '',
      '388',
      '00:22:28,680 --> 00:22:30,182',
      '{\\an8}言われましたから。',
      '',
    ].join('\n')

    const items = parseSubtitles(input)
    const startIndex = detectStartIndex(input)
    const output = stringifySubtitles(items, 'srt', startIndex)

    const lines = output.trim().split('\n')
    expect(lines[0]).toBe('386')
    expect(lines[4]).toBe('387')
    expect(lines[8]).toBe('388')
  })
})
