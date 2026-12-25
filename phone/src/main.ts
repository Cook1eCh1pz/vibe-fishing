// The phone game: a clock that lets him fish while there is energy, and the taps from ui.ts.
import { RODS } from '../../hooks/art-data.ts'
import { fishArt, tier } from '../../hooks/fish.ts'
import { animate, hydrate, pic, spriteOf } from './art.ts'
import * as core from './core.ts'
import type { Bite, Catch, Effort, Save } from './core.ts'
import { GOALS, PLACES } from './data.ts'
import type { WorkoutId } from './data.ts'
import { native, readTotals, tell } from './health.ts'
import type { Haptic } from './health.ts'
import { hexOf, newBuf, sizeOf } from './pixels.ts'
import type { Buf } from './pixels.ts'
import { paintScene } from './scene.ts'
import type { Act } from './scene.ts'
import { setMuted, sound, wake } from './sound.ts'
import { away, earned, feedCard, fishCard, icon, loader, oneIn, pills, sheet, welcome } from './ui.ts'
import type { Shelf, Tab, Ui } from './ui.ts'

const KEY = 'touch-bass-save', LEAP_MS = 1_200, FEED = 3
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const now = () => Date.now()
const scene = $<HTMLCanvasElement>('scene'), hud = $('hud'), feedBox = $('feed'), controls = $('controls'), tabs = $('tabs'), page = $('sheet'), reveal = $('reveal'), toasts = $('toasts'), modal = $('modal'), spot = $('spot')

function parse(text: string | null): Save | null { try { return text ? core.openSave(JSON.parse(text)) : null } catch { return null } }
function stored(): Save | null { try { return parse(localStorage.getItem(KEY)) } catch { return null } }
/** The newer of the two copies: the app's own store, which the widget shares, and the page's. */
function firstSave(): Save { const a = parse(native?.save ?? null), b = stored(); return (a && b ? (a.rev >= b.rev ? a : b) : a ?? b) ?? core.newSave(Math.random() * 2 ** 31) }

let s = firstSave(), isDirty = true, feed: Bite[] = [], leap: { from: number; caught: Catch | null } | null = null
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
const flush = () => { if (writing) { clearTimeout(writing); write() } }

const buzz = (style: Haptic) => { if (native) tell({ type: 'haptic', style }); else navigator.vibrate?.({ light: 8, medium: 18, heavy: 40, success: [12, 40, 24], error: 60 }[style] as number) }
function toast(text: string, color = '#3b4bc0') {
  const el = document.createElement('div'), span = document.createElement('span')
  el.className = 'toast'; el.style.setProperty('--c', color); span.textContent = text; el.append(span); toasts.append(el)
  while (toasts.childElementCount > 2) toasts.firstElementChild!.remove()
  setTimeout(() => el.remove(), 3_100)
}

// --- Fishing ---

/** Brings the save up to this moment. Runs all the time, and first thing before anything else changes the save. */
function catchUp() {
  const was = s, { save, bites } = core.advance(s, now())
  if (!set(save)) return
  if (bites.length) { feed = [...bites.slice(-FEED).reverse(), ...feed].slice(0, FEED); drawFeed() }
  if (core.levelOf(s.xp) > core.levelOf(was.xp)) toast(`Level ${core.levelOf(s.xp)}!`, '#6f7dff')
  if (was.bait !== s.bait) toast('Out of that bait. He went on with crumbs.', '#d58a10')
  const isDone = was.fishing !== null && s.fishing === null
  if (bites.length > 6 || (bites.length > 0 && now() - bites[0]!.at > 25_000)) { if (modal.hidden && bites.some(b => b.caught)) openModal(away(bites, isDone)); return }
  const mine = bites.findLast(b => b.who === 'you')
  if (mine) {
    leap = { from: now(), caught: mine.caught }
    const c = mine.caught
    if (c && ui.tab === 'fish') { sound.plop(); if (c.tier >= 5 || (c.isNew && c.tier >= 3)) showCatch(c, core.oddsOf(was)[c.tier]!); else if (c.isNew) sound.ding(); else sound.coins(); buzz(c.tier >= 3 ? 'success' : 'light') }
  }
  if (isDone) toast('Energy used up. Move to charge it again.', '#1f9a63')
}
let closing = 0
function hideCatch() { clearTimeout(closing); reveal.hidden = true; reveal.innerHTML = '' }
/** The full fuss, for catches worth it. It leaves by itself, and he keeps fishing behind it. */
function showCatch(c: Catch, chance: number) {
  hideCatch()
  const size = sizeOf(spriteOf(`catch:|${c.name}`)), room = Math.min(300, innerWidth - 60), scale = Math.max(3, Math.min(14, Math.floor(room / (size.w + 6)), Math.floor(Math.min(240, innerHeight * 0.3) / (size.h + 6))))
  const t = c.tier, color = t < 0 ? '#c9b28a' : hexOf(tier(t).color), art = t < 0 ? null : fishArt(c.name)
  reveal.style.setProperty('--c', color)
  const bits = t >= 2 ? Array.from({ length: 14 + t * 8 }, (_, i) => { const a = Math.random() * 6.283, d = 120 + Math.random() * 260; return `<i class="confetti" style="--x:${(Math.cos(a) * d).toFixed(0)}px;--y:${(Math.sin(a) * d).toFixed(0)}px;--r:${(Math.random() * 900).toFixed(0)}deg;background:${['#ffcc33', '#ff5f8f', '#36a5ff', '#3ddc62', color][i % 5]}"></i>` }).join('') : ''
  reveal.innerHTML = `${t >= 1 ? '<div class="rays"></div>' : ''}${bits}${c.isNew ? '<div class="new">NEW!</div>' : ''}<div class="tier">${t < 0 ? 'Junk' : tier(t).name}${c.finish ? `, ${c.finish}` : ''}</div>
    <div class="art">${pic(`catch:${c.finish ?? ''}|${c.name}`, 'data-live')}</div><h1></h1><p class="about"></p>
    <div class="facts"><span class="pill" style="flex:none">${icon('coin')}<span>+${core.short(c.value)}</span></span>${t < 0 ? '' : `<span class="pill" style="flex:none;padding-left:9px"><span>${c.size >= 1.9 ? 'Huge ' : c.size < 0.65 ? 'Tiny ' : ''}x${c.size.toFixed(2)}</span></span><span class="pill" style="flex:none;padding-left:9px"><span>${oneIn(chance)}</span></span>`}</div>
    <button class="btn gold" data-do="nice"><span>Nice</span></button>`
  reveal.querySelector('h1')!.textContent = core.label(c)
  reveal.querySelector('.about')!.textContent = art?.about ?? 'The sea thanks you.'
  reveal.hidden = false; hydrate(reveal)
  const big = reveal.querySelector<HTMLCanvasElement>('.art canvas')!; big.style.width = `${big.width * scale}px`
  closing = window.setTimeout(hideCatch, 5_000); sound.win(t); buzz(t >= 3 ? 'success' : 'medium')
  if (t >= 4) { document.body.classList.remove('shake'); void document.body.offsetWidth; document.body.classList.add('shake') }
}

// --- Drawing ---

let buf: Buf = newBuf(120, 260), image = new ImageData(buf.px, buf.w, buf.h), shore = 142
function resize() {
  const box = document.body.getBoundingClientRect(), dpr = Math.min(3, devicePixelRatio || 1), cell = Math.max(1, Math.round(box.width * dpr / 120)), W = Math.max(1, Math.ceil(box.width * dpr / cell)), H = Math.max(1, Math.ceil(box.height * dpr / cell)), css = box.height / H
  buf = newBuf(W, H); image = new ImageData(buf.px, W, H); scene.width = W; scene.height = H
  const top = hud.getBoundingClientRect().bottom / css, floor = controls.getBoundingClientRect().top / css
  // The rod needs about 62 rows above the dock, and the last catches some room below it.
  shore = Math.round(Math.min(floor - 48, Math.max(top + 70, H * 0.5)))
  spot.style.top = `${(shore + 10) * css + 8}px`
  feedBox.style.top = `${(shore + 10) * css + 34}px`; feedBox.style.height = `${Math.max(54, Math.floor(((floor - shore - 10) * css - 40) / 61) * 61)}px`
}
function actNow(): Act {
  const share = leap ? (now() - leap.from) / LEAP_MS : 1
  if (leap && share < 1) return { kind: 'leap', share, sprite: leap.caught && spriteOf(`catch:|${leap.caught.name}`), finish: leap.caught?.finish ?? null }
  return { kind: s.fishing ? 'wait' : 'idle' }
}
function drawFeed() { feedBox.innerHTML = feed.length ? feed.map(feedCard).join('') : s.fishing ? '<p>Line is out. The first bite is on its way.</p>' : '<p>Use some energy and he fishes by himself, even with the game closed.</p>'; hydrate(feedBox) }
function drawHud() {
  const left = core.energyLeft(s, now()), level = core.levelOf(s.xp)
  if (!hud.childElementCount) {
    hud.innerHTML = `<div class="row"><div class="pill level"><i></i><span data-h="level"></span></div><div class="pill" data-p="coins">${icon('coin')}<span data-h="coins"></span></div><div class="pill is-time" data-p="time">${icon('bolt')}<span data-h="time"></span></div></div><div class="row"><div class="pill" data-p="steps">${icon('shoe')}<span data-h="steps"></span></div><div class="pill" data-p="kcal">${icon('flame')}<span data-h="kcal"></span></div></div>`
    hydrate(hud)
  }
  const values: Record<string, string> = { level: `Level ${level}`, time: core.clock(left), ...Object.fromEntries(pills(s).map(([k, , n]) => [k, n])) }
  for (const el of hud.querySelectorAll<HTMLElement>('[data-h]')) { const v = values[el.dataset.h!]!; if (el.textContent !== v) { const isMoney = el.dataset.h !== 'time' && el.textContent !== ''; el.textContent = v; if (isMoney) { const p = el.parentElement!; p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump') } } }
  hud.querySelector<HTMLElement>('.level i')!.style.width = `${core.levelShare(s.xp) * 100}%`
  hud.querySelector('[data-p=time]')!.classList.toggle('is-out', left <= 0)
}
let shownControls = '', shownTabs = ''
function drawControls() {
  const left = core.baitLeft(s), does = s.fishing ? 'stop' : s.ms > 0 ? 'fish' : 'tab:move'
  const text = { stop: 'Fishing<small>tap to stop</small>', fish: 'Use Fishing Energy', 'tab:move': 'Get energy<small>go and move</small>' }[does], key = [s.bait, left, s.rod, does].join()
  if (key !== shownControls) {
    shownControls = key
    controls.innerHTML = `<button class="slot" data-do="shelf:bait" aria-label="Bait">${pic(`bait:${s.bait}`)}<em>${left === Infinity ? 'free' : core.short(left)}</em></button><button class="btn cast ${s.fishing ? 'is-on' : does === 'fish' ? '' : 'gold'}" data-do="${does}"><span>${text}</span></button><button class="slot" data-do="shelf:rods" aria-label="Rod">${pic(`rod:${s.rod}`)}</button>`
    hydrate(controls)
  }
  const dots = { shop: s.rods < RODS.length && s.kcal >= core.rodPrice(s.rods), you: GOALS.some(g => core.isGoalReady(s, g)), move: s.workout !== null }
  const tabKey = [ui.tab, dots.shop, dots.you, dots.move].join()
  if (tabKey !== shownTabs) {
    shownTabs = tabKey
    tabs.innerHTML = ([['fish', 'fish', 'Fish'], ['move', 'dumbbell', 'Move'], ['shop', 'bag', 'Shop'], ['dex', 'book', 'Fishdex'], ['you', 'crown', 'You']] as [Tab, string, string][]).map(([id, i, name]) => `<button data-do="tab:${id}" aria-current="${ui.tab === id}" class="${dots[id as keyof typeof dots] ? 'dot' : ''}">${icon(i)}${name}</button>`).join('')
    hydrate(tabs)
  }
  spot.textContent = PLACES[s.place]!.name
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

let lastScene = 0
function frame(at: number) {
  requestAnimationFrame(frame)
  if (s.fishing && modal.hidden) catchUp()
  if (at - lastScene > 31 && page.hidden) { lastScene = at; paintScene(buf, { now: now(), shore, place: s.place, avatar: s.avatar, rod: s.rod, buddy: s.buddies ? s.buddy : null, act: actNow() }); scene.getContext('2d')!.putImageData(image, 0, 0) }
  drawHud()
  if (isDirty) { isDirty = false; drawControls() }
  if (s.workout && ui.tab === 'move') { const clock = page.querySelector('[data-clock]'), pay = page.querySelector<HTMLElement>('[data-earn]'), text = core.clock(Math.min(core.WORKOUT_CAP * 60_000, now() - s.workout.from)); if (clock && clock.textContent !== text) { clock.textContent = text; const html = earned(core.workoutSoFar(s, now())); if (pay && pay.dataset.v !== html) { pay.dataset.v = html; pay.innerHTML = html; hydrate(pay) } } }
  animate(at)
}

// --- Taps ---

function gained(e: Effort, none: string) {
  const parts = [e.min && `${core.short(e.min)} min of energy`, e.steps && `${core.short(e.steps)} steps`, e.kcal && `${core.short(e.kcal)} calories`].filter(Boolean)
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
  if (tab === ui.tab && !shelf) return
  hideCatch(); ui.tab = tab; ui.rod = ui.buddy = null; if (shelf) ui.shelf = shelf
  isDirty = true; sound.tap(); drawSheet(true)
}

function act(name: string, a = '', b = '') {
  catchUp()
  const n = Number(a)
  switch (name) {
    case 'tab': return openTab(a as Tab)
    case 'shelf': return openTab('shop', a as Shelf)
    case 'nice': return hideCatch()
    case 'fish': if (set(core.startFishing(s, now()))) { feed = []; drawFeed(); sound.cast(); buzz('medium') } return
    case 'stop': set(core.stopFishing(s, now())); drawFeed(); return sound.tap()
    case 'start': wake(); set(core.startWorkout(s, a as WorkoutId, now())); sound.ding(); return drawSheet(true)
    case 'finish': { const r = core.finishWorkout(s, now()); set(r.save); gained(r.gained, 'That was under a minute. Nothing to pay yet.'); return drawSheet() }
    case 'drop': return quietly(core.dropWorkout(s))
    case 'claim': return void claim()
    case 'paste': if (!claimText($<HTMLTextAreaElement>('paste').value)) toast('That has no steps, calories or minutes in it.', '#bf2f34'); return
    case 'sync': return tell({ type: 'authorize' })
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
    case 'hello': set(core.setWatch(s, a === 'yes', now())); modal.hidden = true; sound.ding(); if (native) tell({ type: 'authorize' }); return
    case 'close': modal.hidden = true; modal.innerHTML = ''; return
  }
}

document.addEventListener('click', e => { const el = (e.target as Element).closest<HTMLButtonElement>('[data-do]'); if (!el || el.disabled) return; const [name = '', a, b] = el.dataset.do!.split(':'); act(name, a, b) })
document.addEventListener('pointerdown', wake)
document.addEventListener('pointerup', wake)
document.addEventListener('contextmenu', e => { if (!(e.target as Element).closest('textarea')) e.preventDefault() })
document.addEventListener('visibilitychange', () => { if (document.hidden) { catchUp(); flush() } else { catchUp(); if (ui.tab !== 'fish') drawSheet() } })
addEventListener('pagehide', () => { catchUp(); flush() })
addEventListener('resize', resize)

/** Another copy of the game moved on: the widget, or a second tab. */
function adopt(next: Save) { s = next; isDirty = true; setMuted(s.isMuted); drawSheet(); drawFeed() }
addEventListener('storage', e => { const next = e.key === KEY ? parse(e.newValue) : null; if (next && next.rev > s.rev) adopt(next) })

window.TB = {
  onHealth(days, status) {
    catchUp()
    if (status === 'ok') { const r = core.credit(s, JSON.parse(days), now()); set(r.save); ui.health = `Last synced ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`; if (r.gained.steps || r.gained.kcal || r.gained.min) gained(r.gained, '') }
    else ui.health = status === 'denied' ? 'Nothing came back. Open Settings, Health, Data Access, Touch Bass, and turn everything on.' : 'This device has no Health data.'
    if (ui.tab === 'move') drawSheet()
  },
  onSave(text) { const next = parse(text); if (next && next.rev > s.rev) adopt(next) },
}

drawHud(); drawControls(); drawFeed(); resize()
if (!s.isOnboarded) openModal(welcome()); else if (native) tell({ type: 'authorize' }) // iOS asks only if it has no answer yet, say after its sheet was swiped away
void navigator.storage?.persist?.()
if ('serviceWorker' in navigator && location.protocol === 'https:') void navigator.serviceWorker.register('sw.js')
requestAnimationFrame(frame)
