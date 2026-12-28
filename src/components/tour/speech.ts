// Browser speech for the tour. No audio files and no paid voice service.
// Sentences are spoken one at a time so iOS Safari and Chrome do not cut a long clip off
// around fifteen seconds. Playback starts only from a tap, which those browsers require.

export const SPEEDS = [1, 1.25, 1.5] as const
export type Speed = (typeof SPEEDS)[number]

export function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .trim()
    // An initial or a short title does not end a sentence: D. P. Davis, St. Petersburg.
    .split(/(?<=[.!?])(?<!\b(?:[A-Z]|St|Mr|Mrs|Dr|Jr)\.)\s+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

export function pickEnglishVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const english = voices.filter((v) => /^en([-_]|$)/i.test(v.lang))
  const score = (v: SpeechSynthesisVoice) => {
    let n = 0
    if (/^en-US/i.test(v.lang)) n += 4
    if (/natural|neural|premium|enhanced|samantha|google us english|microsoft.*aria|siri/i.test(v.name)) n += 3
    if (v.localService) n += 1
    if (v.default) n += 1
    return n
  }
  return [...english].sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name))[0]
}

export function spokenChars(sentences: string[], index: number, charIndex = 0) {
  let n = 0
  for (let i = 0; i < index; i++) n += sentences[i].length + 1
  return n + charIndex
}

export function totalChars(sentences: string[]) {
  return sentences.reduce((n, s) => n + s.length + 1, 0)
}
