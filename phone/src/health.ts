// Where exercise comes from: the native app's Health link, or the text our Shortcut leaves on the clipboard.
import type { Effort } from './core.ts'

const WORDS: [RegExp, keyof Effort][] = [[/steps?/i, 'steps'], [/calories|kcal|energy/i, 'kcal'], [/minutes|exercise|workout/i, 'min']]
/** Shortcuts writes 8,123 or 8.123 or 8 123 by region. Steps are whole, so there a mark before three digits groups thousands; elsewhere a lone point is a decimal. */
function readNumber(line: string, isWhole: boolean) {
  const raw = /\d[\d.,\s\u00a0\u202f]*/.exec(line)?.[0].replace(/[\s\u00a0\u202f]/g, '').replace(/[.,]$/, '')
  if (!raw) return null
  const last = Math.max(raw.lastIndexOf('.'), raw.lastIndexOf(',')), isMixed = raw.includes('.') && raw.includes(',')
  const isGroup = !isMixed && last >= 0 && /^\d{1,3}([.,]\d{3})+$/.test(raw) && (isWhole || raw[last] === ',' || raw.indexOf('.') !== last)
  const n = Number(last < 0 || isGroup ? raw.replace(/[.,]/g, '') : `${raw.slice(0, last).replace(/[.,]/g, '')}.${raw.slice(last + 1)}`)
  return Number.isFinite(n) ? n : null
}

/** Reads "steps 8,123 / calories 410 / minutes 32". A heading may be followed by several lines, which add up. Null when it holds no totals. */
export function readTotals(text: string): Effort | null {
  const out: Effort = { steps: 0, kcal: 0, min: 0 }
  let key: keyof Effort | null = null, isAny = false
  for (const line of text.slice(0, 20_000).split(/\r?\n/)) {
    const head = /^\s*([a-z]+)\s*:?/i.exec(line), named = head && WORDS.find(([w]) => w.test(head[1]!))
    if (named) key = named[1]
    if (!key) continue
    const n = readNumber(named ? line.slice(head[0].length) : line, key === 'steps')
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
