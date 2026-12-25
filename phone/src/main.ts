// The phone game: one state machine for the fishing, one loop for the clock, and the taps from ui.ts.
import { RODS } from '../../hooks/art-data.ts'
import { fishArt, tier } from '../../hooks/fish.ts'
import { animate, hydrate, pic, spriteOf } from './art.ts'
import * as core from './core.ts'
import type { Catch, Effort, Save } from './core.ts'
import { GOALS, PLACES, baitOf } from './data.ts'
import type { WorkoutId } from './data.ts'
import { native, readTotals, tell } from './health.ts'
import type { Haptic } from './health.ts'
import { hexOf, newBuf, sizeOf } from './pixels.ts'
import type { Buf } from './pixels.ts'
import { newReel, reelEnd, stepReel } from './reel.ts'
import type { Reel } from './reel.ts'
import { paintScene } from './scene.ts'
import type { Act } from './scene.ts'
import { sound, setMuted, wake } from './sound.ts'
import { earned, fishCard, icon, loader, oneIn, pills, sheet, welcome } from './ui.ts'
import type { Shelf, Tab, Ui } from './ui.ts'

type Phase =
  | { kind: 'idle' }
  | { kind: 'charge'; from: number }
  | { kind: 'fly'; from: number; isPerfect: boolean }
  | { kind: 'wait'; biteAt: number; isPerfect: boolean }
  | { kind: 'bite'; until: number; caught: Catch; chance: number }
  | { kind: 'reel'; reel: Reel; caught: Catch; chance: number }
  | { kind: 'leap'; from: number; caught: Catch; chance: number }
  | { kind: 'reveal' }

const KEY = 'touch-bass-save', FLY_MS = 650, LEAP_MS = 850, BITE_MS = 1_700, CHARGE_MS = 900
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const rng = Math.random, now = () => Date.now()
const scene = $<HTMLCanvasElement>('scene'), hud = $('hud'), callout = $('callout'), meter = $('meter'), reelBox = $('reel'), touch = $('touch'), controls = $('controls'), tabs = $('tabs'), page = $('sheet'), reveal = $('reveal'), toasts = $('toasts'), modal = $('modal'), spot = $('spot')

function parse(text: string | null): Save | null { try { return text ? core.openSave(JSON.parse(text)) : null } catch { return null } }
function stored(): Save | null { try { return parse(localStorage.getItem(KEY)) } catch { return null } }
/** The newer of the two copies: the app's own store, which the widget shares, and the page's. */
function firstSave(): Save { const a = parse(native?.save ?? null), b = stored(); return (a && b ? (a.rev >= b.rev ? a : b) : a ?? b) ?? core.newSave() }

let s = firstSave(), phase: Phase = { kind: 'idle' }, unpaid = 0, isHeld = false, isDirty = true
const ui: Ui = { tab: 'fish', shelf: 'rods', rod: null, buddy: null, isPasting: false, health: '', isStandalone: matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true }
setMuted(s.isMuted)

let writing = 0
function write() {
  writing = 0
  const text = JSON.stringify(s)
  try { localStorage.setItem(KEY, text) } catch { if (!native) toast('Your phone is out of space. The game cannot save.', '#bf2f34') }
  if (native) tell({ type: 'save', save: text })
}
function set(next: Save) { if (next === s) return false; s = next; isDirty = true; writing ||= window.setTimeout(write, 350); return true }
const flush = () => { settle(); if (writing) { clearTimeout(writing); write() } }
/** Fishing time runs in small bits; they reach the save about once a second. */
function settle() { if (unpaid <= 0) return; const ms = unpaid; unpaid = 0; const b = core.buddyFish(core.spendTime(s, ms), ms, rng); set(b.save); if (b.caught) toast(`${core.label(b.caught)} +${core.short(b.caught.value)}`, b.caught.tier < 0 ? '#6b5a48' : hexOf(tier(b.caught.tier).color), true) }
const timeLeft = () => Math.max(0, s.ms - unpaid)

const buzz = (style: Haptic) => { if (native) tell({ type: 'haptic', style }); else navigator.vibrate?.({ light: 8, medium: 18, heavy: 40, success: [12, 40, 24], error: 60 }[style] as number) }
function toast(text: string, color = '#3b4bc0', isBuddy = false) {
  if (isBuddy && toasts.childElementCount > 1) return
  const el = document.createElement('div'), span = document.createElement('span')
  el.className = 'toast'; el.style.setProperty('--c', color); span.textContent = text; el.append(span); toasts.append(el)
  while (toasts.childElementCount > 2) toasts.firstElementChild!.remove()
  setTimeout(() => el.remove(), 3_100)
}
function shout(text: string, color = '#fff') { callout.innerHTML = ''; const e = document.createElement('span'); e.textContent = text; e.style.color = color; callout.append(e); callout.classList.remove('pop'); void callout.offsetWidth; callout.classList.add('pop') }

// --- Fishing ---

function go(next: Phase) {
  phase = next; isDirty = true
  meter.hidden = next.kind !== 'charge'; reelBox.hidden = next.kind !== 'reel'
  touch.hidden = !['bite', 'reel', 'wait'].includes(next.kind)
  if (next.kind === 'wait' || next.kind === 'idle' || next.kind === 'leap') callout.innerHTML = ''
}
const chargeAt = (from: number) => { const u = ((now() - from) / CHARGE_MS) % 2; return u < 1 ? u : 2 - u }
const zone = () => { const w = core.perfectZone(s), to = 0.94; return { from: to - w, to } }
function charge() {
  if (phase.kind !== 'idle' || !core.canCast(s)) return
  const z = zone(), el = meter.querySelector<HTMLElement>('.perfect')!
  el.style.left = `${z.from * 100}%`; el.style.width = `${(z.to - z.from) * 100}%`
  go({ kind: 'charge', from: now() }); buzz('light')
}
function release() {
  if (phase.kind !== 'charge') return
  const u = chargeAt(phase.from), z = zone(), isPerfect = u >= z.from && u <= z.to
  set(core.castOff(s, isPerfect, rng)); go({ kind: 'fly', from: now(), isPerfect }); sound.cast()
  if (isPerfect) { shout('PERFECT!', '#ffd93a'); sound.perfect(); buzz('success') }
}
function bite(isPerfect: boolean) {
  const caught = core.rollCatch(s, rng, { isPerfect }), chance = caught.tier < 0 ? core.JUNK_CHANCE : core.oddsOf(s, isPerfect)[caught.tier]!
  go({ kind: 'bite', until: now() + BITE_MS, caught, chance }); shout('TAP!', caught.tier >= 4 ? hexOf(tier(caught.tier).color) : '#fff'); sound.bite(); buzz('heavy')
}
function hook() {
  if (phase.kind !== 'bite') return
  const { caught, chance } = phase
  shout(''); go({ kind: 'reel', caught, chance, reel: newReel({ tier: caught.tier, control: core.controlOf(s.rod), power: core.powerOf(s.rod), hold: baitOf(s.bait).hold, calm: core.fightOf(s) }) }); lastTick = 0
}
let lastTick = 0
function escape(text: string) { go({ kind: 'idle' }); shout(text, '#ff8b8b'); sound.lost(); buzz('error'); setTimeout(() => { if (phase.kind === 'idle') callout.innerHTML = '' }, 1_100) }
function landed(caught: Catch, chance: number) {
  settle()
  const isFirst = caught.isNew, double = core.rollDouble(s, rng), level = core.levelOf(s.xp)
  set(core.land(s, caught))
  if (double) { set(core.land(s, double)); toast(`Your rod caught one more: ${core.label(double)}`, hexOf(tier(double.tier).color)) }
  const up = core.levelOf(s.xp)
  if (up > level) toast(`Level ${up}!`, '#6f7dff')
  showCatch({ ...caught, isNew: isFirst }, chance)
}
function showCatch(c: Catch, chance: number) {
  const size = sizeOf(spriteOf(`catch:|${c.name}`)), room = Math.min(300, innerWidth - 60), scale = Math.max(3, Math.min(14, Math.floor(room / (size.w + 6)), Math.floor(Math.min(240, innerHeight * 0.3) / (size.h + 6))))
  const t = c.tier, color = t < 0 ? '#c9b28a' : hexOf(tier(t).color), art = t < 0 ? null : fishArt(c.name)
  reveal.style.setProperty('--c', color)
  const bits = t >= 2 ? Array.from({ length: 14 + t * 8 }, (_, i) => { const a = Math.random() * 6.283, d = 120 + Math.random() * 260; return `<i class="confetti" style="--x:${(Math.cos(a) * d).toFixed(0)}px;--y:${(Math.sin(a) * d).toFixed(0)}px;--r:${(Math.random() * 900).toFixed(0)}deg;background:${['#ffcc33', '#ff5f8f', '#36a5ff', '#3ddc62', color][i % 5]}"></i>` }).join('') : ''
  reveal.innerHTML = `${t >= 1 ? '<div class="rays"></div>' : ''}${bits}${c.isNew ? '<div class="new">NEW!</div>' : ''}<div class="tier">${t < 0 ? 'Junk' : tier(t).name}${c.finish ? `, ${c.finish}` : ''}</div>
    <div class="art">${pic(`catch:${c.finish ?? ''}|${c.name}`, 'data-live')}</div><h1></h1><p class="about"></p>
    <div class="facts"><span class="pill" style="flex:none">${icon('coin')}<span>+${core.short(c.value)}</span></span>${t < 0 ? '' : `<span class="pill" style="flex:none;padding-left:9px"><span>${c.size >= 1.9 ? 'Huge ' : c.size < 0.65 ? 'Tiny ' : ''}x${c.size.toFixed(2)}</span></span><span class="pill" style="flex:none;padding-left:9px"><span>${oneIn(chance)}</span></span>`}</div>
    <button class="btn gold" data-do="again"><span>${core.canCast(s) ? 'Fish on' : 'Nice'}</span></button>`
  reveal.querySelector('h1')!.textContent = core.label(c)
  reveal.querySelector('.about')!.textContent = art?.about ?? 'The sea thanks you.'
  reveal.hidden = false; hydrate(reveal)
  const big = reveal.querySelector<HTMLCanvasElement>('.art canvas')!; big.style.width = `${big.width * scale}px`
  go({ kind: 'reveal' }); sound.win(t); buzz(t >= 3 ? 'success' : 'medium')
  if (t >= 4) { document.body.classList.remove('shake'); void document.body.offsetWidth; document.body.classList.add('shake') }
}

const mark = reelBox.querySelector<HTMLElement>('.mark')!, fishy = reelBox.querySelector<HTMLCanvasElement>('.fishy')!, fill = reelBox.querySelector<HTMLElement>('.fill i')!, needle = meter.querySelector<HTMLElement>('b')!
{ const f = spriteOf('ui:fish'), b = newBuf(12, 12); f.frames.idle!.forEach((r, y) => [...r].forEach((k, x) => { if (k !== '.') { const i = (y * 12 + x) * 4, c = parseInt(f.palette[k]!.slice(1), 16); b.px.set([c >> 16, (c >> 8) & 255, c & 255, 255], i) } })); fishy.getContext('2d')!.putImageData(new ImageData(b.px, 12, 12), 0, 0) }

function step(dt: number) {
  const t = now()
  if (phase.kind === 'wait' || phase.kind === 'bite' || phase.kind === 'reel') {
    unpaid += dt * 1_000
    if (unpaid >= 1_000) settle()
  }
  if (phase.kind === 'charge') needle.style.left = `${chargeAt(phase.from) * 100}%`
  else if (phase.kind === 'fly' && t - phase.from >= FLY_MS) { sound.plop(); go({ kind: 'wait', isPerfect: phase.isPerfect, biteAt: t + core.biteMs(s, t, rng) }) }
  else if (phase.kind === 'wait') { if (timeLeft() <= 0) { settle(); go({ kind: 'idle' }); toast('Time is up. Your line comes in.', '#1f9a63') } else if (t >= phase.biteAt) bite(phase.isPerfect) }
  else if (phase.kind === 'bite' && t >= phase.until) escape('Too slow!')
  else if (phase.kind === 'reel') {
    // A fish on the hook when the time runs out may still be landed.
    const r = stepReel(phase.reel, dt, isHeld, rng); phase.reel = r
    mark.style.width = `${r.width * 100}%`; mark.style.transform = `translateX(${((r.bar - r.width / 2) / r.width) * 100}%)`; fishy.style.left = `${r.fish * 100}%`
    fill.style.transform = `scaleX(${r.progress})`; reelBox.classList.toggle('is-on', r.isOn)
    if (r.isOn && t - lastTick > 110) { lastTick = t; sound.tick(r.progress) }
    const end = reelEnd(r)
    if (end === 'landed') { go({ kind: 'leap', from: t, caught: phase.caught, chance: phase.chance }); sound.plop(); buzz('medium') } else if (end === 'lost') escape('It got away!')
  } else if (phase.kind === 'leap' && t - phase.from >= LEAP_MS) landed(phase.caught, phase.chance)
}

// --- Drawing ---

let buf: Buf = newBuf(120, 260), image = new ImageData(buf.px, buf.w, buf.h), shore = 142
function resize() {
  const box = document.body.getBoundingClientRect(), dpr = Math.min(3, devicePixelRatio || 1), cell = Math.max(1, Math.round(box.width * dpr / 120)), W = Math.max(1, Math.ceil(box.width * dpr / cell)), H = Math.max(1, Math.ceil(box.height * dpr / cell)), css = box.height / H
  buf = newBuf(W, H); image = new ImageData(buf.px, W, H); scene.width = W; scene.height = H
  const hudEnd = hud.getBoundingClientRect().bottom / css, floor = controls.getBoundingClientRect().top / css
  // The rod needs about 62 rows above the dock, and the reel panel about 45 below it.
  shore = Math.round(Math.min(floor - 52, Math.max(hudEnd + 70, H * 0.53)))
  const below = (shore + 10) * css
  for (const el of [meter, reelBox]) el.style.top = `${below + 8}px`
  callout.style.top = `${Math.max(hud.getBoundingClientRect().bottom + 22, (shore - 86) * css)}px`
  spot.style.top = `${below + 10}px`
}
function actNow(): Act {
  const t = now()
  switch (phase.kind) {
    case 'fly': return { kind: 'fly', share: Math.min(1, (t - phase.from) / FLY_MS) }
    case 'reel': return { kind: 'reel', pull: phase.reel.progress }
    case 'leap': return { kind: 'leap', share: Math.min(1, (t - phase.from) / LEAP_MS), sprite: spriteOf(`catch:|${phase.caught.name}`), finish: phase.caught.finish }
    case 'reveal': return { kind: 'idle' }
    default: return { kind: phase.kind }
  }
}
function drawHud() {
  const left = timeLeft(), level = core.levelOf(s.xp)
  if (!hud.childElementCount) {
    hud.innerHTML = `<div class="row"><div class="pill level"><i></i><span data-h="level"></span></div><div class="pill" data-p="coins">${icon('coin')}<span data-h="coins"></span></div><div class="pill is-time" data-p="time">${icon('watch')}<span data-h="time"></span></div></div><div class="row"><div class="pill" data-p="steps">${icon('shoe')}<span data-h="steps"></span></div><div class="pill" data-p="kcal">${icon('flame')}<span data-h="kcal"></span></div></div>`
    hydrate(hud)
  }
  const values: Record<string, string> = { level: `Level ${level}`, time: core.clock(left), ...Object.fromEntries(pills(s).map(([k, , n]) => [k, n])) }
  for (const el of hud.querySelectorAll<HTMLElement>('[data-h]')) { const v = values[el.dataset.h!]!; if (el.textContent !== v) { const isMoney = el.dataset.h !== 'time' && el.textContent !== ''; el.textContent = v; if (isMoney) { const p = el.parentElement!; p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump') } } }
  hud.querySelector<HTMLElement>('.level i')!.style.width = `${core.levelShare(s.xp) * 100}%`
  hud.querySelector('[data-p=time]')!.classList.toggle('is-out', left <= 0)
}
let shownControls = '', shownTabs = ''
function drawControls() {
  const left = core.baitLeft(s), isBusy = phase.kind !== 'idle' && phase.kind !== 'charge' && phase.kind !== 'reveal'
  const text = s.workout ? 'Finish workout' : s.ms <= 0 ? 'Move to fish' : left <= 0 ? 'Get bait' : isBusy ? 'Fishing' : 'CAST', does = s.workout || s.ms <= 0 ? 'tab:move' : left <= 0 ? 'shelf:bait' : 'cast'
  const key = [s.bait, left, s.rod, text].join()
  if (key !== shownControls) {
    shownControls = key
    controls.innerHTML = `<button class="slot ${left <= 0 ? 'is-low' : ''}" data-do="shelf:bait" aria-label="Bait">${pic(`bait:${s.bait}`)}<em>${left === Infinity ? 'free' : core.short(left)}</em></button><button class="btn cast ${text.length > 5 ? 'is-long' : ''} ${does === 'cast' ? '' : 'gold'}" data-do="${does}" ${isBusy && does === 'cast' ? 'disabled' : ''}><span>${text}</span></button><button class="slot" data-do="shelf:rods" aria-label="Rod">${pic(`rod:${s.rod}`)}</button>`
    hydrate(controls)
  }
  const dots = { shop: s.rods < RODS.length && s.kcal >= core.rodPrice(s.rods), you: GOALS.some(g => core.isGoalReady(s, g)), move: s.workout !== null }
  const tabKey = [ui.tab, dots.shop, dots.you, dots.move].join()
  if (tabKey !== shownTabs) {
    shownTabs = tabKey
    tabs.innerHTML = ([['fish', 'fish', 'Fish'], ['move', 'dumbbell', 'Move'], ['shop', 'bag', 'Shop'], ['dex', 'book', 'Fishdex'], ['you', 'crown', 'You']] as [Tab, string, string][]).map(([id, i, name]) => `<button data-do="tab:${id}" aria-current="${ui.tab === id}" class="${dots[id as keyof typeof dots] ? 'dot' : ''}">${icon(i)}${name}</button>`).join('')
    hydrate(tabs)
  }
  spot.textContent = phase.kind === 'idle' || phase.kind === 'wait' ? PLACES[s.place]!.name : ''
}
function drawSheet(isFresh = false) {
  page.hidden = ui.tab === 'fish'; document.body.classList.toggle('has-sheet', !page.hidden)
  if (page.hidden) { page.innerHTML = ''; return }
  const at = isFresh ? 0 : page.querySelector('.scroll')?.scrollTop ?? 0, isOpen = page.querySelector('details')?.open
  page.innerHTML = sheet(s, ui, now()); hydrate(page)
  if (isOpen && !isFresh) page.querySelector('details')?.setAttribute('open', '')
  page.querySelector('.scroll')!.scrollTop = at
}
function openModal(html: string) { modal.innerHTML = html; modal.hidden = false; hydrate(modal) }

let last = performance.now(), lastScene = 0
function frame(at: number) {
  requestAnimationFrame(frame)
  const dt = Math.min(0.05, (at - last) / 1_000); last = at
  if (modal.hidden && ui.tab === 'fish') step(dt)
  if (at - lastScene > 31 && page.hidden) { lastScene = at; paintScene(buf, { now: now(), shore, place: s.place, avatar: s.avatar, rod: s.rod, buddy: s.buddies ? s.buddy : null, act: actNow() }); scene.getContext('2d')!.putImageData(image, 0, 0) }
  drawHud()
  if (isDirty) { isDirty = false; drawControls() }
  if (s.workout && ui.tab === 'move') { const clock = page.querySelector('[data-clock]'), pay = page.querySelector<HTMLElement>('[data-earn]'), text = core.clock(Math.min(core.WORKOUT_CAP * 60_000, now() - s.workout.from)); if (clock && clock.textContent !== text) { clock.textContent = text; const html = earned(core.workoutSoFar(s, now())); if (pay && pay.dataset.v !== html) { pay.dataset.v = html; pay.innerHTML = html; hydrate(pay) } } }
  animate(at)
}

// --- Taps ---

function gained(e: Effort, none: string) {
  const parts = [e.min && `${core.short(e.min)} min of fishing`, e.steps && `${core.short(e.steps)} steps`, e.kcal && `${core.short(e.kcal)} calories`].filter(Boolean)
  if (parts.length) { toast(`+${parts.join(', ')}`, '#1f9a63'); sound.coins(); buzz('success') } else toast(none)
}
function claimText(text: string): boolean {
  const e = readTotals(text)
  if (!e) return false
  const r = core.creditPasted(s, e, now())
  if (!r) { toast('That is from an earlier day. Run the Shortcut again.', '#bf2f34'); return true }
  ui.isPasting = false; set(r.save); gained(r.gained, 'All of that is paid already. Go and move.'); drawSheet()
  return true
}
async function claim() {
  let text = ''
  try { text = await navigator.clipboard.readText() } catch { ui.isPasting = true; drawSheet(); return }
  if (!claimText(text)) { ui.isPasting = true; drawSheet(); toast('No workout on the clipboard. Run the Shortcut first.', '#bf2f34') }
}
const purchase = (next: Save, text: string) => { if (set(next)) { sound.buy(); buzz('success'); toast(text, '#1f9a63') } else { sound.nope(); buzz('error') } drawSheet() }
const quietly = (next: Save) => { if (set(next)) sound.tap(); drawSheet() }
function openTab(tab: Tab, shelf?: Shelf) {
  if ((phase.kind !== 'idle' && phase.kind !== 'wait') || (tab === ui.tab && !shelf)) return
  if (phase.kind === 'wait') go({ kind: 'idle' })
  settle(); ui.tab = tab; ui.rod = ui.buddy = null; if (shelf) ui.shelf = shelf
  isDirty = true; sound.tap(); drawSheet(true)
}

function act(name: string, a = '', b = '') {
  const n = Number(a)
  switch (name) {
    case 'tab': return openTab(a as Tab)
    case 'shelf': return openTab('shop', a as Shelf)
    case 'again': reveal.hidden = true; reveal.innerHTML = ''; return go({ kind: 'idle' })
    case 'start': wake(); set(core.startWorkout(s, a as WorkoutId, now())); sound.perfect(); return drawSheet(true)
    case 'finish': { const r = core.finishWorkout(s, now()); set(r.save); gained(r.gained, 'That was under a minute. Nothing to pay yet.'); return drawSheet() }
    case 'drop': return quietly(core.dropWorkout(s))
    case 'claim': return void claim()
    case 'paste': if (!claimText($<HTMLTextAreaElement>('paste').value)) toast('That has no steps, calories or minutes in it.', '#bf2f34'); return
    case 'sync': return tell({ type: 'sync' })
    case 'watch': return quietly(core.setWatch(s, !s.hasWatch, now()))
    case 'pick-rod': ui.rod = n; sound.tap(); return drawSheet(true)
    case 'pick-buddy': ui.buddy = n; sound.tap(); return drawSheet(true)
    case 'pick-fish': sound.tap(); return openModal(fishCard(s, n))
    case 'buy-rod': { ui.rod = s.rods; return purchase(core.buyRod(s), `${RODS[s.rods]?.name} is yours!`) }
    case 'buy-buddy': { ui.buddy = s.buddies; return purchase(core.buyBuddy(s), 'New buddy on the dock!') }
    case 'buy-luck': return purchase(core.buyLuck(s), 'Luckier!')
    case 'buy-bait': return purchase(core.buyBait(s, a, Number(b)), `+${b} bait`)
    case 'rod': return quietly(core.useRod(s, n))
    case 'buddy': return quietly(core.useBuddy(s, n))
    case 'bait': return quietly(core.useBait(s, a))
    case 'avatar': if (core.levelOf(s.xp) < core.avatarLevel(n)) return toast(`Opens at level ${core.avatarLevel(n)}`); return quietly(core.wearAvatar(s, n))
    case 'place': return quietly(core.goTo(s, n))
    case 'goal': return purchase(core.claimGoal(s, a), 'Goal paid!')
    case 'mute': set(core.setFlags(s, { isMuted: !s.isMuted })); setMuted(s.isMuted); sound.tap(); return drawSheet()
    case 'export': return void navigator.clipboard.writeText(btoa(JSON.stringify(s))).then(() => toast('Save code copied', '#1f9a63'), () => toast('Your phone did not allow copying', '#bf2f34'))
    case 'import': return openModal(loader())
    case 'load': {
      let next: Save | null = null
      try { next = core.openSave(JSON.parse(atob($<HTMLTextAreaElement>('code').value.trim()))) } catch { /* not a save code: next stays null */ }
      if (!next) return toast('That is not a save code', '#bf2f34')
      set({ ...next, rev: Math.max(next.rev, s.rev) + 1 }); setMuted(s.isMuted); modal.hidden = true; toast('Welcome back', '#1f9a63'); return drawSheet(true)
    }
    case 'hello': set(core.setWatch(s, a === 'yes', now())); modal.hidden = true; sound.perfect(); if (native) tell({ type: 'authorize' }); return
    case 'close': modal.hidden = true; modal.innerHTML = ''; return
  }
}

document.addEventListener('click', e => { const el = (e.target as Element).closest<HTMLButtonElement>('[data-do]'); if (!el || el.disabled) return; const [name = '', a, b] = el.dataset.do!.split(':'); if (name !== 'cast') act(name, a, b) })
document.addEventListener('pointerdown', e => {
  wake()
  if ((e.target as Element).closest('[data-do=cast]')) { e.preventDefault(); charge() }
})
document.addEventListener('pointerup', () => { wake(); release(); isHeld = false })
document.addEventListener('pointercancel', () => { release(); isHeld = false })
touch.addEventListener('pointerdown', e => { e.preventDefault(); if (phase.kind === 'bite') hook(); isHeld = true })
document.addEventListener('keydown', e => { if (e.code !== 'Space' || e.repeat || ui.tab !== 'fish' || !modal.hidden) return; e.preventDefault(); wake(); if (phase.kind === 'reveal') act('again'); else if (phase.kind === 'idle') charge(); else { hook(); isHeld = true } })
document.addEventListener('keyup', e => { if (e.code === 'Space') { release(); isHeld = false } })
document.addEventListener('contextmenu', e => { if (!(e.target as Element).closest('textarea')) e.preventDefault() })
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (phase.kind === 'charge') go({ kind: 'idle' }); flush() } else { last = performance.now(); if (ui.tab !== 'fish') drawSheet() } })
addEventListener('pagehide', flush)
addEventListener('resize', resize)

/** Another copy of the game moved on: the widget, or a second tab. */
function adopt(next: Save) { s = next; unpaid = 0; isDirty = true; setMuted(s.isMuted); drawSheet() }
addEventListener('storage', e => { const next = e.key === KEY ? parse(e.newValue) : null; if (next && next.rev > s.rev) adopt(next) })

window.TB = {
  onHealth(days, status) {
    if (status === 'ok') { const r = core.credit(s, JSON.parse(days), now()); set(r.save); ui.health = `Last synced ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`; if (r.gained.steps || r.gained.kcal || r.gained.min) gained(r.gained, '') }
    else ui.health = status === 'denied' ? 'Nothing came back. Open Settings, Health, Data Access, Touch Bass, and turn everything on.' : 'This device has no Health data.'
    if (ui.tab === 'move') drawSheet()
  },
  onSave(text) { const next = parse(text); if (next && next.rev > s.rev) adopt(next) },
}

drawHud(); drawControls(); resize()
if (!s.isOnboarded) openModal(welcome()); else if (native) tell({ type: 'sync' })
void navigator.storage?.persist?.()
if ('serviceWorker' in navigator && location.protocol === 'https:') void navigator.serviceWorker.register('sw.js')
requestAnimationFrame(frame)
