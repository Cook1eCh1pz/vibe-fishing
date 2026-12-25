// Where exercise comes from: the native app's Health link, or the text our Shortcut leaves on the clipboard.
import type { Effort } from './core.ts'

const WORDS: [RegExp, keyof Effort][] = [[/steps?/i, 'steps'], [/calories|kcal|energy/i, 'kcal'], [/minutes|exercise|workout/i, 'min']]
const readNumber = (line: string) => { const m = /\d[\d.,\s\u00a0\u202f]*/.exec(line); if (!m) return null; const raw = m[0].replace(/[\s\u00a0\u202f]/g, '').replace(/[.,]$/, ''), n = Number(raw.replace(/[.,](?=\d{3}(\D|$))/g, '').replace(',', '.')); return Number.isFinite(n) ? n : null }

/** Reads "steps 8,123 / calories 410 / minutes 32". A heading may be followed by several lines, which add up. Null when it holds no totals. */
export function readTotals(text: string): Effort | null {
  const out: Effort = { steps: 0, kcal: 0, min: 0 }
  let key: keyof Effort | null = null, isAny = false
  for (const line of text.slice(0, 20_000).split(/\r?\n/)) {
    const head = /^\s*([a-z]+)\s*:?/i.exec(line), named = head && WORDS.find(([w]) => w.test(head[1]!))
    if (named) key = named[1]
    if (!key) continue
    const n = readNumber(named ? line.slice(head[0].length) : line)
    if (n !== null) { out[key] += n; isAny = true }
  }
  return isAny ? out : null
}

type Native = { save: string | null; version: string }
type Message = { type: 'save'; save: string } | { type: 'sync' | 'authorize' } | { type: 'haptic'; style: Haptic }
export type Haptic = 'light' | 'medium' | 'heavy' | 'success' | 'error'
declare global {
  interface Window {
    __TB_NATIVE__?: Native
    TB?: { onHealth(days: string, status: string): void; onSave(save: string): void }
    webkit?: { messageHandlers?: { tb?: { postMessage(m: Message): void } } }
  }
}
export const native = typeof window === 'undefined' ? undefined : window.__TB_NATIVE__
export const tell = (m: Message) => window.webkit?.messageHandlers?.tb?.postMessage(m)
