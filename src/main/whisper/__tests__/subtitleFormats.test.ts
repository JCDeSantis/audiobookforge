import { describe, expect, it } from 'vitest'
import {
  convertSrtToFormat,
  getSubtitleMimeType,
  parseWhisperFullJsonWords,
  splitEnhancedLrcByDurations,
  splitSrtByDurations
} from '../subtitleFormats'

const SRT = `1
00:00:01,250 --> 00:00:03,500
First line

2
01:02:03,040 --> 01:02:05,900
Second
line
`

describe('subtitle format conversion', () => {
  it('converts SRT cues to WebVTT', () => {
    expect(convertSrtToFormat(SRT, 'vtt')).toBe(`WEBVTT

00:00:01.250 --> 00:00:03.500
First line

01:02:03.040 --> 01:02:05.900
Second
line
`)
  })

  it('converts SRT cue starts to LRC timestamps and flattens multiline text', () => {
    expect(convertSrtToFormat(SRT, 'lrc')).toBe(`[00:01.25]First line
[62:03.04]Second line
`)
  })

  it('keeps SRT unchanged and exposes upload MIME types', () => {
    expect(convertSrtToFormat(SRT, 'srt')).toBe(SRT)
    expect(getSubtitleMimeType('srt')).toBe('application/x-subrip')
    expect(getSubtitleMimeType('vtt')).toBe('text/vtt')
    expect(getSubtitleMimeType('lrc')).toBe('text/plain')
    expect(getSubtitleMimeType('elrc')).toBe('text/plain')
  })

  it('extracts word timings from whisper.cpp full JSON output', () => {
    const json = JSON.stringify({
      transcription: [
        {
          tokens: [
            { text: '[_BEG_]', offsets: { from: 0, to: 0 } },
            { text: ' Where', offsets: { from: 8010, to: 8150 } },
            { text: ' am', offsets: { from: 8150, to: 8250 } },
            { text: ' I', offsets: { from: 8250, to: 8300 } },
            { text: ' going', offsets: { from: 8300, to: 8500 } },
            { text: '?', offsets: { from: 8500, to: 8600 } }
          ]
        }
      ]
    })

    expect(parseWhisperFullJsonWords(json)).toEqual([
      { text: ' Where', startSec: 8.01, endSec: 8.15 },
      { text: ' am', startSec: 8.15, endSec: 8.25 },
      { text: ' I', startSec: 8.25, endSec: 8.3 },
      { text: ' going?', startSec: 8.3, endSec: 8.6 }
    ])
  })

  it('returns no words for malformed full JSON', () => {
    expect(parseWhisperFullJsonWords('not json')).toEqual([])
  })

  it('builds karaoke-style enhanced LRC with per-word tags', () => {
    const srt = `1\n00:00:08,000 --> 00:00:09,500\nWhere am I\n`
    const words = [
      { text: ' Where', startSec: 8.01, endSec: 8.15 },
      { text: ' am', startSec: 8.15, endSec: 8.25 },
      { text: ' I', startSec: 8.25, endSec: 8.9 }
    ]

    expect(convertSrtToFormat(srt, 'elrc', words)).toBe(
      '[00:08.00]<00:08.01> Where<00:08.15> am<00:08.25> I<00:08.90>\n'
    )
  })

  it('degrades enhanced LRC to plain line timing without word data', () => {
    const srt = `1\n00:00:01,250 --> 00:00:03,500\nFirst line\n`

    expect(convertSrtToFormat(srt, 'elrc')).toBe('[00:01.25]First line\n')
  })

  it('splits enhanced LRC onto per-file timelines with clamped word tags', () => {
    const elrc = '[00:09.00]<00:09.10> Across<00:09.60> boundary<00:10.50>\n'

    const parts = splitEnhancedLrcByDurations(elrc, [10, 10])

    expect(parts[0]).toBe('[00:09.00]<00:09.10> Across<00:09.60> boundary<00:10.00>\n')
    expect(parts[1]).toBe('')
  })

  it('shifts enhanced LRC tags when a line crosses onto the next file', () => {
    const elrc = '[00:09.90]<00:09.90> Late<00:10.40> word<00:10.90>\n'

    const parts = splitEnhancedLrcByDurations(elrc, [10, 10])

    expect(parts[0]).toBe('[00:09.90]<00:09.90> Late<00:10.00> word<00:10.00>\n')
    expect(parts[1]).toBe('')
  })

  it('splits merged cues onto per-file timelines for ABS multipart delivery', () => {
    const parts = splitSrtByDurations(
      `1\n00:00:09,000 --> 00:00:11,000\nAcross boundary\n`,
      [10, 10]
    )
    expect(parts[0]).toContain('00:00:09,000 --> 00:00:10,000')
    expect(parts[1]).toContain('00:00:00,000 --> 00:00:01,000')
  })
})
