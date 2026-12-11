import type { SubtitleFormat } from './types'

export interface SubtitleWord {
  text: string
  startSec: number
  endSec: number
}

interface Cue {
  startSec: number
  endSec: number
  text: string
}

interface WhisperFullJsonToken {
  text?: string
  timestamps?: { from?: string; to?: string }
  offsets?: { from?: number; to?: number }
}

interface WhisperFullJson {
  transcription?: Array<{ tokens?: WhisperFullJsonToken[] }>
}

function timestampSeconds(value: string): number {
  const match = value.trim().match(/(\d+):(\d+):(\d+)[,.](\d+)/)
  if (!match) return 0
  return (
    Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) + Number(match[4]) / 1000
  )
}

function parseSrt(srt: string): Cue[] {
  return srt
    .replace(/\r/g, '')
    .split(/\n{2,}/)
    .map((block) => block.split('\n'))
    .map((lines) => {
      const timingIndex = lines.findIndex((line) => line.includes('-->'))
      if (timingIndex < 0) return null
      const [start, end] = lines[timingIndex].split('-->')
      const text = lines
        .slice(timingIndex + 1)
        .join('\n')
        .trim()
      return text
        ? { startSec: timestampSeconds(start), endSec: timestampSeconds(end), text }
        : null
    })
    .filter((cue): cue is Cue => cue !== null)
}

function srtTimestamp(seconds: number): string {
  return vttTimestamp(seconds).replace('.', ',')
}

export function splitSrtByDurations(srt: string, durations: number[]): string[] {
  const cues = parseSrt(srt)
  let offset = 0
  return durations.map((duration) => {
    const start = offset
    const end = start + Math.max(0, duration)
    offset = end
    const part = cues.flatMap((cue) => {
      const overlapStart = Math.max(cue.startSec, start)
      const overlapEnd = Math.min(cue.endSec, end)
      return overlapEnd > overlapStart
        ? [{ startSec: overlapStart - start, endSec: overlapEnd - start, text: cue.text }]
        : []
    })
    return part
      .map(
        (cue, index) =>
          `${index + 1}\n${srtTimestamp(cue.startSec)} --> ${srtTimestamp(cue.endSec)}\n${cue.text}`
      )
      .join('\n\n')
      .concat(part.length ? '\n' : '')
  })
}

function vttTimestamp(seconds: number): string {
  const milliseconds = Math.max(0, Math.round(seconds * 1000))
  const hours = Math.floor(milliseconds / 3_600_000)
  const minutes = Math.floor((milliseconds % 3_600_000) / 60_000)
  const secs = Math.floor((milliseconds % 60_000) / 1000)
  const millis = milliseconds % 1000
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${millis.toString().padStart(3, '0')}`
}

function lrcTimestamp(seconds: number): string {
  const centiseconds = Math.max(0, Math.round(seconds * 100))
  const minutes = Math.floor(centiseconds / 6000)
  const secs = Math.floor((centiseconds % 6000) / 100)
  const fraction = centiseconds % 100
  return `[${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${fraction.toString().padStart(2, '0')}]`
}

function lrcTag(seconds: number): string {
  return lrcTimestamp(seconds).slice(1, -1)
}

function isSpecialWhisperToken(text: string): boolean {
  return /^\[.*\]$/.test(text.trim())
}

/**
 * Extracts word-level timings from whisper.cpp's full JSON output (-ojf).
 * Tokens are grouped into words: a token that begins with whitespace starts a
 * new word, and continuation tokens (usually trailing punctuation) extend the
 * previous word. Timestamps are seconds relative to the transcribed input.
 */
export function parseWhisperFullJsonWords(json: string): SubtitleWord[] {
  let parsed: WhisperFullJson
  try {
    parsed = JSON.parse(json) as WhisperFullJson
  } catch {
    return []
  }
  const words: SubtitleWord[] = []
  for (const segment of parsed.transcription ?? []) {
    for (const token of segment.tokens ?? []) {
      const text = typeof token.text === 'string' ? token.text : ''
      if (!text.trim() || isSpecialWhisperToken(text)) continue
      const startSec = tokenSeconds(token, 'from')
      const endSec = tokenSeconds(token, 'to')
      const previous = words.at(-1)
      if (previous && !/^\s/.test(text)) {
        previous.text += text
        previous.endSec = Math.max(previous.endSec, endSec)
      } else {
        words.push({ text, startSec, endSec: Math.max(startSec, endSec) })
      }
    }
  }
  return words
}

function tokenSeconds(token: WhisperFullJsonToken, edge: 'from' | 'to'): number {
  const offset = token.offsets?.[edge]
  if (typeof offset === 'number' && Number.isFinite(offset)) return Math.max(0, offset / 1000)
  const stamp = token.timestamps?.[edge]
  if (typeof stamp === 'string') {
    const match = stamp.trim().match(/(\d+):(\d+):(\d+)[,.](\d+)/)
    if (match) {
      return (
        Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) + Number(match[4]) / 1000
      )
    }
  }
  return 0
}

function plainLrcLines(srt: string): string {
  const cues = parseSrt(srt)
  return cues
    .map((cue) => `${lrcTimestamp(cue.startSec)}${cue.text.replace(/\s*\n\s*/g, ' ')}`)
    .join('\n')
    .concat(cues.length ? '\n' : '')
}

/**
 * Builds karaoke-style enhanced LRC (A2) content: each SRT cue becomes one
 * line whose words carry their own `<mm:ss.cc>` timestamps, e.g.
 * `[00:12.00]<00:12.00> Words<00:17.20> words<00:21.10> words<00:25.00>`
 * A trailing end tag marks when the last word finishes. When no word timings
 * are available the output degrades gracefully to plain line-timed LRC.
 */
export function convertSrtToEnhancedLrc(srt: string, words: SubtitleWord[]): string {
  const cues = parseSrt(srt)
  if (!cues.length) return ''
  if (!words.length) return plainLrcLines(srt)

  const lines: string[] = []
  let wordIndex = 0
  for (const cue of cues) {
    const cueStart = Math.min(cue.startSec, cue.endSec)
    const cueEnd = Math.max(cue.startSec, cue.endSec)
    while (wordIndex < words.length && words[wordIndex].endSec <= cueStart + 1e-9) wordIndex += 1
    const cueWords: SubtitleWord[] = []
    let scan = wordIndex
    while (scan < words.length && words[scan].startSec < cueEnd - 1e-9) {
      cueWords.push(words[scan])
      scan += 1
    }
    const flatText = cue.text.replace(/\s*\n\s*/g, ' ')
    if (!cueWords.length) {
      lines.push(`${lrcTimestamp(cueStart)}${flatText}`)
      continue
    }
    let lastTagSec = cueStart
    let body = ''
    for (const word of cueWords) {
      const tagSec = Math.max(lastTagSec, word.startSec)
      const wordText = word.text.replace(/\s*\n\s*/g, ' ')
      body += `<${lrcTag(tagSec)}> ${wordText.trimStart()}`
      lastTagSec = Math.max(tagSec, word.endSec)
    }
    lines.push(`${lrcTimestamp(cueStart)}${body}<${lrcTag(lastTagSec)}>`)
  }
  return lines.join('\n').concat('\n')
}

export function convertSrtToFormat(
  srt: string,
  format: SubtitleFormat,
  words: SubtitleWord[] = []
): string {
  if (format === 'srt') return srt
  if (format === 'elrc') return convertSrtToEnhancedLrc(srt, words)
  const cues = parseSrt(srt)
  if (format === 'vtt') {
    const body = cues
      .map((cue) => `${vttTimestamp(cue.startSec)} --> ${vttTimestamp(cue.endSec)}\n${cue.text}`)
      .join('\n\n')
    return `WEBVTT\n\n${body}${body ? '\n' : ''}`
  }
  return plainLrcLines(srt)
}

/**
 * Splits enhanced LRC content onto per-audio-file timelines for ABS delivery.
 * Each line belongs to the file whose window contains the line's timestamp;
 * line and word tags are shifted by the window offset and clamped into range.
 */
export function splitEnhancedLrcByDurations(elrc: string, durations: number[]): string[] {
  const lines = elrc
    .replace(/\r/g, '')
    .split('\n')
    .filter((line) => line.trim())
  let offset = 0
  return durations.map((duration) => {
    const start = offset
    const end = start + Math.max(0, duration)
    offset = end
    const windowLines: string[] = []
    for (const line of lines) {
      const lineMatch = line.match(/^\[(\d+):(\d+)\.(\d+)\](.*)$/)
      if (!lineMatch) continue
      const lineSec = Number(lineMatch[1]) * 60 + Number(lineMatch[2]) + Number(lineMatch[3]) / 100
      if (lineSec < start - 1e-9 || lineSec >= end - 1e-9) continue
      const clampedTag = (seconds: number): string => {
        const centiseconds = Math.max(0, Math.round((seconds - start) * 100))
        const limited = Math.min(centiseconds, Math.round(Math.max(0, duration) * 100))
        return `${Math.floor(limited / 6000)
          .toString()
          .padStart(2, '0')}:${Math.floor((limited % 6000) / 100)
          .toString()
          .padStart(2, '0')}.${(limited % 100).toString().padStart(2, '0')}`
      }
      const parts = lineMatch[4].split(/(<\d+:\d+\.\d+>)/)
      const rebuilt = parts
        .map((part) => {
          const tagMatch = part.match(/^<(\d+):(\d+)\.(\d+)>$/)
          if (tagMatch) {
            return `<${clampedTag(Number(tagMatch[1]) * 60 + Number(tagMatch[2]) + Number(tagMatch[3]) / 100)}>`
          }
          return part
        })
        .join('')
      windowLines.push(`[${clampedTag(lineSec)}]${rebuilt}`)
    }
    return windowLines.join('\n').concat(windowLines.length ? '\n' : '')
  })
}

export function getSubtitleMimeType(format: SubtitleFormat): string {
  if (format === 'vtt') return 'text/vtt'
  if (format === 'lrc' || format === 'elrc') return 'text/plain'
  return 'application/x-subrip'
}
