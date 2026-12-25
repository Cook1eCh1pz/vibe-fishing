// The screens behind the tabs, as strings of HTML made from the save. Every button says what it does in data-do.
import { AVATARS, BUDDIES, RODS } from '../../hooks/art-data.ts'
import { DEX, TIERS, tier } from '../../hooks/fish.ts'
import { pic } from './art.ts'
import * as core from './core.ts'
import type { Bite, Save } from './core.ts'
import { BAITS, GOALS, PLACES, WORKOUTS, baitOf, perkOf } from './data.ts'
import type { Bait } from './data.ts'
import { native } from './health.ts'
import { hexOf } from './pixels.ts'

export type Tab = 'fish' | 'move' | 'shop' | 'dex' | 'you'
export type Shelf = 'rods' | 'bait' | 'luck' | 'buddies'
export type Ui = { tab: Tab; shelf: Shelf; rod: number | null; buddy: number | null; isPasting: boolean; health: string; isStandalone: boolean }

const { short } = core
export const icon = (name: string) => pic(`ui:${name}`)
const btn = (does: string, text: string, cls = '', extra = '') => `<button class="btn ${cls}" data-do="${does}" ${extra}><span>${text}</span></button>`
const price = (kind: string, n: number) => `<span class="price">${icon(kind)}${short(n)}</span>`
const buy = (does: string, kind: string, cost: number, has: number, text = 'Buy') => `<button class="btn ${has >= cost ? '' : 'grey'}" data-do="${does}" ${has >= cost ? '' : 'disabled'}><span>${text}</span>${icon(kind)}<span>${short(cost)}</span></button>`
const bar = (share: number, color = 'var(--gold)') => `<div class="fill" style="--c:${color}"><i style="transform:scaleX(${Math.min(1, share).toFixed(3)})"></i></div>`
const tierColor = (t: number) => hexOf(tier(t).color)
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
export const oneIn = (p: number) => { const n = 1 / p; return n < 1.05 ? 'always' : n < 10 ? `1 in ${n.toFixed(1)}` : `1 in ${short(n)}` }

const LOOK: Record<Exclude<Tab, 'fish'>, { title: string; color: string }> = { move: { title: 'Get Moving', color: '#1f9a63' }, shop: { title: 'Shop', color: '#d6437a' }, dex: { title: 'Fishdex', color: '#7a4be0' }, you: { title: 'You', color: '#d9891a' } }
const SHELVES: [Shelf, string][] = [['rods', 'Rods'], ['bait', 'Bait'], ['luck', 'Luck'], ['buddies', 'Buddies']]

export function sheet(s: Save, ui: Ui, now: number): string {
  if (ui.tab === 'fish') return ''
  const { title, color } = LOOK[ui.tab], isShop = ui.tab === 'shop'
  const body = { move, shop: { rods, bait, luck, buddies }[ui.shelf], dex, you }[ui.tab](s, ui, now)
  const segs = isShop ? `<div class="segs">${SHELVES.map(([id, name]) => `<button data-do="shelf:${id}" aria-pressed="${ui.shelf === id}">${name}</button>`).join('')}</div>` : ''
  return `<header class="${isShop ? 'has-segs' : ''}" style="background-color:${color}"><h1>${title}</h1>${wallet(s)}${segs}</header><div class="scroll">${body}</div>`
}
export const pills = (s: Save): [string, string, string][] => [['steps', 'shoe', short(s.steps)], ['kcal', 'flame', short(s.kcal)], ['coins', 'coin', short(s.coins)]]
const wallet = (s: Save) => `<div class="wallet">${pills(s).map(([, i, n]) => `<div class="pill">${icon(i)}<span>${n}</span></div>`).join('')}</div>`

// --- Move ---

function move(s: Save, ui: Ui, now: number) {
  return [workout(s, now), native ? nativeHealth(ui) : webHealth(ui), watch(s), `<section class="card"><h2>What it pays</h2><ul class="sources muted">
    <li>${icon('shoe')}<span>1 step is 1 step. Spend them on bait.</span></li><li>${icon('flame')}<span>1 active calorie is 1 calorie. Spend them on rods.</span></li>
    <li>${icon('bolt')}<span>1 minute of exercise is 1 minute of fishing energy. He fishes by himself while it lasts, even with the game closed. No exercise, no fishing.</span></li><li>${icon('coin')}<span>Fish pay coins. Spend them on luck and buddies.</span></li></ul></section>`].join('')
}
function workout(s: Save, now: number) {
  if (!s.workout) return `<section class="card"><h2>Start a workout</h2><p>The clock keeps running with your phone locked. Come back and finish it to get paid. It stops by itself after 3 hours.</p>
    <div class="kinds" style="margin-top:12px">${WORKOUTS.map(w => `<button data-do="start:${w.id}">${icon(w.icon)}${w.name}</button>`).join('')}</div></section>`
  const kind = WORKOUTS.find(w => w.id === s.workout!.id)!, did = core.workoutSoFar(s, now)
  return `<section class="card running"><h2>${kind.name} in progress</h2><div class="big out" data-clock>${core.clock(Math.min(core.WORKOUT_CAP * 60_000, now - s.workout.from))}</div>
    <div class="earn" data-earn>${earned(did)}</div><div class="stack">${btn('finish', 'Finish and get paid', 'wide')}${btn('drop', 'Throw it away', 'grey small wide')}</div></section>`
}
export const earned = (e: core.Effort) => `<span>${icon('bolt')}${e.min} min</span><span>${icon('flame')}${short(e.kcal)}</span>${e.steps ? `<span>${icon('shoe')}${short(e.steps)}</span>` : ''}`
const nativeHealth = (ui: Ui) => `<section class="card"><h2>Apple Health</h2><p data-health>${ui.health || 'Your steps, calories and exercise come in by themselves each time you open the game.'}</p><div class="stack" style="margin-top:12px">${btn('sync', 'Sync now', 'blue wide')}</div></section>`
const webHealth = (ui: Ui) => `<section class="card"><h2>Apple Health</h2><p>A small Shortcut reads today from Health. Run it, come back, then claim. Claiming twice only pays for what is new.</p>
  <div class="buys" style="margin-top:12px"><a class="btn blue" href="shortcuts://run-shortcut?name=Touch%20Bass" style="text-decoration:none;color:inherit"><span>1. Run</span></a>${btn('claim', '2. Claim', 'gold')}</div>
  ${ui.isPasting ? `<div class="stack" style="margin-top:12px"><p>Nothing came through by itself. Hold in the box, choose Paste, and claim it here.</p><textarea id="paste" aria-label="Paste the Shortcut's text" placeholder="steps 8123&#10;calories 410&#10;minutes 32"></textarea>${btn('paste', 'Claim this', 'gold wide')}</div>` : ''}
  <details><summary>Make the Shortcut, about 3 minutes, once</summary><ol class="steps">
    <li>Open the Shortcuts app, tap +, and name it exactly <code>Touch Bass</code></li>
    <li>Add <b>Find Health Samples</b>. Set Type to <b>Steps</b>, Start Date to <b>is today</b>, and Group By to <b>Day</b></li>
    <li>Add it again with Type <b>Active Calories</b>, same date and grouping</li>
    <li>Add it a third time with Type <b>Exercise Minutes</b></li>
    <li>Add <b>Text</b> and type these three lines. After each word, insert the matching Health Samples from above<span class="code">steps [Health Samples]
calories [Health Samples]
minutes [Health Samples]</span></li>
    <li>Add <b>Copy to Clipboard</b>, then run it once and allow Health access</li></ol></details></section>`
const watch = (s: Save) => `<section class="card"><button class="switch" role="switch" aria-checked="${s.hasWatch}" data-do="watch"><span><b>I wear an Apple Watch</b><br><span class="muted">${s.hasWatch ? 'Only real exercise minutes become energy.' : 'Without one, 100 steps count as a minute of walking.'}</span></span></button></section>`

// --- Shop ---

function rods(s: Save, ui: Ui) {
  const i = ui.rod ?? Math.min(s.rods, RODS.length - 1), rod = RODS[i]!, t = Math.floor(i / 5), perk = perkOf(i), isOwned = i < s.rods, isNext = i === s.rods, cost = core.rodPrice(i)
  const action = isOwned ? (i === s.rod ? `<button class="btn grey wide" disabled><span>In your hands</span></button>` : btn(`rod:${i}`, 'Use this rod', 'blue wide')) : isNext ? `<div class="stack">${bar(s.kcal / cost, 'var(--burn)')}${buy('buy-rod', 'flame', cost, s.kcal)}</div>` : `<p>Rods come in order. ${s.rods === i - 1 ? 'One more' : `${i - s.rods} more`} before this one.</p>`
  const next = isOwned && s.rods < RODS.length ? btn(`pick-rod:${s.rods}`, 'See the next rod', 'small wide') : ''
  return `<section class="card hero" style="--c:${tierColor(t)}"><div class="art">${pic(`rod:${i}`, 'data-live style="height:190px"')}</div><h2>${esc(rod.name)}</h2><span class="tag">${TIERS[t]!.name}</span><p style="margin-top:8px">${esc(rod.about)}</p>
    <div class="stats"><div><b>x${short1(core.rodLuck(i))}</b>luck</div><div><b>${Math.round(core.rodChance(i) * 100)}%</b>catch chance</div><div><b>x${core.rodSpeed(i).toFixed(2)}</b>speed</div></div>
    ${perk ? `<p style="margin-bottom:12px"><span class="chip" style="--c:var(--gold)">${perk.text}</span></p>` : ''}<div class="stack">${action}${next}</div></section>
    <div class="grid">${RODS.map((r, k) => tile(`pick-rod:${k}`, `rod:${k}`, tierColor(Math.floor(k / 5)), k > s.rods, k === i, k === s.rod ? 'Using' : '', r.name)).join('')}</div>`
}
const short1 = (n: number) => (n < 100 ? n.toFixed(n < 10 ? 2 : 1) : short(n))
const tile = (does: string, art: string, color: string, isLocked: boolean, isPicked: boolean, on: string, name: string, count = '') => `<button class="tile ${isLocked ? 'is-locked' : ''} ${isPicked ? 'is-picked' : ''}" style="--c:${color}" data-do="${does}" aria-label="${esc(isLocked ? 'Locked' : name).replace(/"/g, '&quot;')}">${pic(art)}${on ? `<span class="on">${on}</span>` : ''}${count ? `<em>${count}</em>` : ''}</button>`

export function baitChips(b: Bait) {
  const chips = [[`x${b.luck} luck`, '#7fd66b']]
  if (b.speed !== 1) chips.push([b.speed > 1 ? `bites x${b.speed} faster` : 'slow bites', b.speed > 1 ? '#5ad0ff' : '#a8b0cc'])
  if (b.hold >= 0.05) chips.push([`+${Math.round(b.hold * 100)}% catch chance`, '#ffb36b'])
  if (b.aim) for (const t of b.aim.tiers) chips.push([`${tier(t).name} x${b.aim.times}`, tierColor(t)])
  return `<div class="chips">${chips.map(([text, c]) => `<span class="chip" style="--c:${c}">${text}</span>`).join('')}</div>`
}
const bait = (s: Save) => BAITS.map(b => {
  const left = core.baitLeft(s, b.id), isUsing = s.bait === b.id
  const use = isUsing ? `<button class="btn grey small" disabled><span>Using</span></button>` : left > 0 ? btn(`bait:${b.id}`, 'Use', 'blue small') : ''
  const buys = b.steps ? [1, 10].map(n => `<button class="btn small" data-do="buy-bait:${b.id}:${n}" ${s.steps >= b.steps * n ? '' : 'disabled'}><span>x${n}</span>${icon('shoe')}<span>${short(b.steps * n)}</span></button>`).join('') : ''
  return `<section class="card item"><div class="pic">${pic(`bait:${b.id}`, b.steps >= 130 ? 'data-live' : '')}</div><div><h3>${b.name}<small>${left === Infinity ? 'free' : `x${short(left)}`}</small></h3><p>${b.about}</p>${baitChips(b)}<div class="buys">${buys}${use}</div></div></section>`
}).join('')

function luck(s: Save) {
  const odds = core.oddsOf(s), cost = core.luckPrice(s)
  return `<section class="card hero" style="--c:#4fbf5a"><div class="art" style="height:120px">${pic('luck:', 'data-live style="height:104px"')}</div><h2>Lucky Clover, level ${s.luck}</h2><p style="margin:7px 0 12px">Each level is 10% more luck, for good. You have x${short1(1.1 ** s.luck)} from clovers.</p>${buy('buy-luck', 'coin', cost, s.coins)}</section>
    <section class="card"><h2>Your real odds right now</h2><p>With ${esc(RODS[s.rod]!.name)}, ${baitOf(s.bait).name} and ${PLACES[s.place]!.name}. ${Math.round(core.chanceOf(s) * 100)}% of bites become fish, and one comes about every ${Math.round(core.paceOf(s) / 1000)} seconds.</p><div class="odds" style="margin-top:12px">${odds.slice(0, 10).map((p, t) => `<div style="--c:${tierColor(t)}"><span>${tier(t).name}</span><i style="width:${Math.max(2, 100 * Math.max(0, 1 + Math.log10(p) / 7)).toFixed(0)}%"></i><b>${oneIn(p)}</b></div>`).join('')}</div></section>`
}
function buddies(s: Save, ui: Ui) {
  const i = ui.buddy ?? Math.min(s.buddies, BUDDIES.length - 1), b = BUDDIES[i]!, isOwned = i < s.buddies, isNext = i === s.buddies, cost = core.buddyPrice(i), pace = Math.round(core.buddyPace(Math.max(s.buddies, i + 1)) / 1000)
  const action = isOwned ? (i === s.buddy ? `<button class="btn grey wide" disabled><span>On your dock</span></button>` : btn(`buddy:${i}`, 'Bring along', 'blue wide')) : isNext ? `<div class="stack">${bar(s.coins / cost)}${buy('buy-buddy', 'coin', cost, s.coins)}</div>` : '<p>Meet the one before first.</p>'
  const next = isOwned && s.buddies < BUDDIES.length ? btn(`pick-buddy:${s.buddies}`, 'See the next buddy', 'small wide') : ''
  return `<section class="card hero" style="--c:#36a5ff"><div class="art" style="height:150px">${pic(`buddy:${i}`, 'data-live style="height:132px"')}</div><h2>${esc(b.name)}</h2><p style="margin:7px 0 4px">${esc(b.about)}</p><p style="margin-bottom:12px">${isOwned ? 'Your buddies catch' : 'With this one, buddies catch'} a fish every ${pace} seconds while you fish.</p><div class="stack">${action}${next}</div></section>
    <div class="grid">${BUDDIES.map((x, k) => tile(`pick-buddy:${k}`, `buddy:${k}`, '#36a5ff', k > s.buddies, k === i, s.buddies > 0 && k === s.buddy ? 'Here' : '', x.name)).join('')}</div>`
}

// --- Fishdex ---

function dex(s: Save) {
  const known = core.knownFish(s)
  return `<section class="card"><h2>${known} of ${DEX.length} found</h2>${bar(known / DEX.length, 'var(--violet)')}</section>` + TIERS.map((t, k) => {
    const list = DEX.map((d, i) => ({ ...d, i })).filter(d => d.tier === k), have = list.filter(d => s.dex[d.sprite.name]).length
    return `<section class="stack" style="--c:${hexOf(t.color)}"><h2 style="color:var(--c)" class="out">${t.name} <span style="float:right">${have}/${list.length}</span></h2><div class="grid">${list.map(d => { const n = s.dex[d.sprite.name] ?? 0; return tile(`pick-fish:${d.i}`, `dex:${d.i}`, hexOf(t.color), !n, false, '', d.sprite.name, n > 1 ? short(n) : '') }).join('')}</div></section>`
  }).join('')
}
export function fishCard(s: Save, i: number) {
  const { sprite, tier: t } = DEX[i]!, n = s.dex[sprite.name] ?? 0, inTier = DEX.filter(d => d.tier === t).length, p = core.oddsOf(s)[t]! / inTier
  return `<section class="card hero" style="--c:${tierColor(t)}"><div class="art" ${n ? '' : 'style="filter:brightness(0) opacity(.5)"'}>${pic(`dex:${i}`, 'data-live style="height:160px"')}</div><h2>${n ? esc(sprite.name) : '???'}</h2><span class="tag">${tier(t).name}</span><p style="margin-top:8px">${n ? esc(sprite.about) : 'Not caught yet.'}</p>
    <div class="stats"><div><b>${short(n)}</b>caught</div><div><b>${n ? `x${(s.best[sprite.name] ?? 1).toFixed(2)}` : '-'}</b>biggest</div><div><b>${oneIn(p).replace('1 in ', '1:')}</b>your odds</div></div>${btn('close', 'Close', 'blue wide')}</section>`
}

// --- You ---

function you(s: Save, ui: Ui) {
  const level = core.levelOf(s.xp), goals = [...GOALS].sort((a, b) => rank(s, a.id) - rank(s, b.id))
  return `<section class="card item"><div class="pic">${pic(`avatar:${s.avatar}`, 'data-live')}</div><div><h3>Level ${level}<small>${short(s.caught)} caught</small></h3>${bar(core.levelShare(s.xp), '#6f7dff')}<p style="margin-top:6px">${short(core.xpFor(level + 1) - s.xp)} XP to level ${level + 1}. Lifetime: ${short(s.total.steps)} steps, ${short(s.total.kcal)} calories, ${short(s.total.min)} minutes.</p></div></section>
    <h2 class="out">Goals</h2>${goals.map(g => { const isDone = s.goals.includes(g.id), have = Math.min(g.need, g.have(s)), prize = `${short(g.coins)} coins${g.bait ? ` and ${g.bait[1]}x ${baitOf(g.bait[0]).name}` : ''}`; return `<section class="card goal ${isDone ? 'is-done' : ''}"><div><h2>${g.name}</h2><p>${g.about}. ${isDone ? 'Paid.' : `Pays ${prize}.`}</p></div>${isDone ? '<span class="tag" style="--c:#3ddc62">Done</span>' : core.isGoalReady(s, g) ? btn(`goal:${g.id}`, 'Claim', 'gold small') : `<b>${short(have)}/${short(g.need)}</b>`}${isDone ? '' : bar(have / g.need)}</section>` }).join('')}
    <h2 class="out">Places</h2><p class="muted">Walk further, fish further. Lifetime steps open these, so spending never closes one.</p>${PLACES.map((p, i) => { const isOpen = core.placeOpen(i, s.total.steps); return `<section class="card spot ${isOpen ? '' : 'is-shut'}"><canvas data-place="${i}"></canvas><div><h2>${p.name}</h2><p>${isOpen ? p.about : `Opens at ${short(p.steps)} steps`}</p>${p.tiers.length ? `<div class="chips" style="margin-bottom:0">${p.tiers.map(t => `<span class="chip" style="--c:${tierColor(t)}">${tier(t).name} x${p.times}</span>`).join('')}</div>` : ''}</div>${i === s.place ? '<span class="tag" style="--c:#3ddc62">Here</span>' : isOpen ? btn(`place:${i}`, 'Go', 'blue small') : ''}</section>` }).join('')}
    <h2 class="out">Avatars</h2><div class="grid">${AVATARS.map((a, i) => { const need = core.avatarLevel(i), isLocked = level < need; return tile(`avatar:${i}`, `avatar:${i}`, '#ffc62e', isLocked, i === s.avatar, i === s.avatar ? 'You' : '', a.name, isLocked ? `Lv ${need}` : '') }).join('')}</div>
    <h2 class="out">Settings</h2><section class="card stack"><button class="switch" role="switch" aria-checked="${!s.isMuted}" data-do="mute"><b>Sound</b></button>
    ${native || ui.isStandalone ? '' : `<p><b>Put it on your Home Screen.</b> In Safari tap Share, then Add to Home Screen. It opens full screen and works offline. That copy starts empty, so press Copy save here first and Load save there.</p>`}
    <p>Your game lives only on this phone. A save code moves it to another one.</p><div class="buys">${btn('export', 'Copy save', 'blue small')}${btn('import', 'Load save', 'grey small')}</div></section>`
}
const rank = (s: Save, id: string) => (s.goals.includes(id) ? 2 : core.isGoalReady(s, GOALS.find(g => g.id === id)!) ? 0 : 1)

export const welcome = () => `<section class="card"><h1 class="out">Touch Bass</h1><ul class="sources"><li>${icon('shoe')}<span>Steps buy bait</span></li><li>${icon('flame')}<span>Calories buy rods</span></li><li>${icon('bolt')}<span>Exercise is fishing energy</span></li></ul>
  <p style="margin-top:12px">Spend energy and he fishes by himself, even with the game closed. No exercise, no energy. Here are 3 warm-up minutes and 10 worms, once.</p><p>Do you wear an Apple Watch?</p><div class="stack">${btn('hello:yes', 'Yes, I do', 'blue wide')}${btn('hello:no', 'No, just my phone', 'wide')}</div></section>`
export const loader = () => `<section class="card stack"><h1 class="out">Load a save</h1><p>This replaces the game on this phone.</p><textarea id="code" aria-label="Save code" placeholder="Paste your save code"></textarea>${btn('load', 'Replace my game', 'red wide')}${btn('close', 'Keep this one', 'grey wide')}</section>`

/** What came in while nobody was looking. */
export function away(bites: Bite[], isDone: boolean) {
  const fish = bites.flatMap(b => (b.caught ? [b.caught] : [])), coins = fish.reduce((n, c) => n + c.value, 0), fresh = fish.filter(c => c.isNew).length
  const best = [...fish].sort((a, b) => b.tier - a.tier || b.value - a.value).slice(0, 8)
  return `<section class="card"><h1 class="out">While you were away</h1><p class="center">${fish.length === 1 ? '1 fish' : `${short(fish.length)} fish`} and ${short(coins)} coins${fresh ? `. ${fresh} new for the Fishdex` : ''}.</p>
    <div class="haul">${best.map(c => tile('close', `catch:${c.finish ?? ''}|${c.name}`, c.tier < 0 ? '#7b84a8' : tierColor(c.tier), false, false, c.isNew ? 'NEW' : '', core.label(c))).join('')}</div>
    <p class="center">${isDone ? 'The energy is used up. Move to charge it again.' : 'He is still fishing.'}</p><div class="stack">${btn('close', 'Nice', 'gold wide')}</div></section>`
}
export const feedCard = ({ who, caught: c }: Bite) => c
  ? `<div class="catch" style="--c:${c.tier < 0 ? '#a08a6c' : tierColor(c.tier)}">${pic(`catch:${c.finish ?? ''}|${c.name}`)}<div><b>${esc(core.label(c))}</b><small>${c.isNew ? '<span class="badge">NEW</span>' : ''}${c.tier < 0 ? 'Junk' : tier(c.tier).name}${who === 'buddy' ? ', by your buddy' : ''}</small></div><em>+${short(c.value)}</em></div>`
  : `<div class="catch" style="--c:#58608a">${pic('ui:fish')}<div><b>It got away</b><small>Better rods and bait help</small></div><em></em></div>`
