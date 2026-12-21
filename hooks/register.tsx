import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Save, Shop } from '../types'
import { CHARACTERS, RODS } from './art-data.ts'
import { addTreat, buyRod, buyUpgrade, callMeteor, catchUp, fish, isMeteor, newSave, paceOf, payTokens, rodPrice, short, upgradePrice } from './game.ts'
import type { Upgrade } from './game.ts'
import { drawCells, label } from './scene.ts'
import type { View } from './scene.ts'

const FRAME_MS = 130
// With nothing happening, only every other frame is drawn.
const LIVELY_MS = 1_800
const LONG_TURN_MS = 60_000
const SCENE = 'scene'

const isOpen = atom({ plugin: 'vibe-fishing', key: 'isOpen' } as const, false)
const shop = atom({ plugin: 'vibe-fishing', key: 'shop' } as const, null as Shop | null, { shape: 'shop-1' })

const shopOf = (s: Save): Shop => {
  const next = RODS[s.rods], prices = [rodPrice(s.rods), upgradePrice(s, 'bait'), upgradePrice(s, 'luck'), upgradePrice(s, 'buddy')]
  return {
    rod: next ? `${next.name} ${short(prices[0]!)}` : null,
    bait: `Bait ${short(prices[1]!)}`,
    luck: `Luck ${short(prices[2]!)}`,
    buddy: `Buddy ${short(prices[3]!)}`,
    canBuy: [next !== undefined && s.wallet >= prices[0]!, s.wallet >= prices[1]!, s.wallet >= prices[2]!, s.wallet >= prices[3]!],
  }
}

// The panel's own state. A hot reload starts it over; session.start picks the panel up again.
let save: Save | null = null
let open = false
let timer: { cancel: () => void } | null = null
let site: { requestId: string; columns: number; rows: number } | null = null
let landing: View['landing'] = null
let notice: View['notice'] = null
let workingSince: number | null = null
let doneAt: number | null = null
let isFishing = false
let beat = 0
let queue: Promise<unknown> = Promise.resolve()

// Every change goes through here: read the shared save, change it, write it only if nobody else did meanwhile.
const change = ($: EngineInterface, fn: (s: Save, now: number) => Save): Promise<Save | null> => {
  const run = async () => {
    for (let i = 0; i < 6; i++) {
      const now = await $.clock.now()
      const held = await $.store.get('save', { isVersioned: true })
      const before = (held.value as Save | undefined) ?? newSave(now)
      const after = fn(before, now)
      if (after !== before || !held.value) {
        const { isSet } = await $.store.set('save', after, { ifVersion: held.version })
        if (!isSet) continue
      }
      save = after
      if (open) {
        const next = shopOf(after)
        if (JSON.stringify(next) !== JSON.stringify(await read($, shop))) await update($, shop, () => next)
      }
      return after
    }
    return null
  }
  const result = queue.then(run).catch(err => { $.ui.log(`vibe-fishing: ${String(err)}`, { to: 'debug' }); return null })
  queue = result
  return result
}

const say = async ($: EngineInterface, text: string, ms = 6_000) => { notice = { text, until: (await $.clock.now()) + ms } }

const frame = (now: number, columns: number, rows: number) =>
  drawCells({ columns, rows, now, save: save ?? newSave(now), landing, notice, workingSince, doneAt })

const tick = async ($: EngineInterface) => {
  const now = await $.clock.now()
  if (save && !isFishing && now - save.lastAt >= paceOf(save, now)) {
    isFishing = true
    await change($, (s, at) => {
      const bite = fish(s, at, Math.random)
      if (bite) landing = { caught: bite.caught, at }
      return bite?.save ?? s
    })
    isFishing = false
  }
  beat++
  const isLively = (landing && now - landing.at < LIVELY_MS) || (save && isMeteor(save, now))
  if (open && site && (isLively || beat % 2 === 0)) await $.ui.blit({ requestId: site.requestId, key: SCENE, cells: frame(now, site.columns, site.rows), columns: site.columns, rows: site.rows })
}

const show = async ($: EngineInterface) => {
  open = true
  landing = null
  await change($, (s, now) => {
    const { save: next, away } = catchUp(s, now, Math.random)
    if (away.count > 0) notice = { text: `While you were away your buddy caught ${away.count} fish, +${short(away.earned)}${away.best ? `. Best: ${label(away.best)}` : ''}`, until: now + 10_000 }
    return next
  })
  await update($, isOpen, () => true)
  timer?.cancel()
  let isBusy = false
  timer = $.clock.every(FRAME_MS, () => {
    if (isBusy) return
    isBusy = true
    void tick($).catch(err => $.ui.log(`vibe-fishing: ${String(err)}`, { to: 'debug' })).finally(() => { isBusy = false })
  })
}

const hide = async ($: EngineInterface) => {
  open = false
  site = null
  timer?.cancel()
  timer = null
  await update($, isOpen, () => false)
}

const buy = async ($: EngineInterface, name: string, fn: (s: Save) => Save) => {
  let isBought = false
  const after = await change($, s => { const next = fn(s); isBought = next !== s; return next })
  if (after) await say($, isBought ? `${name}! ${short(after.wallet)} tokens left` : 'Not enough tokens yet', 3_500)
}
const upgrade = ($: EngineInterface, u: Upgrade, text: string) => buy($, text, s => buyUpgrade(s, u))

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    await $.command.register({ name: 'vibe-fishing', description: 'Fish while Claude works. Type it again, or press Esc, to put it away', immediate: true, isTerminalOnly: true })
    // A hot reload starts the module over while the panel is still up.
    if (await read($, isOpen)) await show($)
    return started
  })

  on('command.run', { command: 'vibe-fishing' }, async $ => {
    await (open ? hide($) : show($))
    return {}
  })

  on('ui.key', { component: 'Prompt', key: 'escape' }, async ($, e, next) => {
    if (!open) return next(e)
    void hide($)
    return {}
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) { workingSince = await $.clock.now(); doneAt = null }
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const u = e.usage
    const tokens = u ? u.input_tokens + u.output_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) : 0
    const isMain = e.agentId === undefined, isTreat = isMain && e.reason === 'answer' && e.durationMs >= LONG_TURN_MS
    if (isMain) { workingSince = null; doneAt = await $.clock.now() }
    if (tokens > 0 || isTreat) {
      void change($, s => (isTreat ? addTreat(payTokens(s, tokens)) : payTokens(s, tokens)))
      if (open && tokens > 0) void say($, `Payday: +${short(tokens)} tokens for the work${isTreat ? '. Next catch is Rare or better' : ''}`)
    }
    return next(e)
  })

  on('session.compact', ($, e, next) => {
    if (e.trigger !== 'precompute' && e.agentId === undefined) void change($, (s, now) => callMeteor(s, now, open))
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const [isShown, items] = await Promise.all([read($, isOpen), read($, shop)])
    if (!isShown || e.props.hasSurvey || e.surface !== 'terminal') return next(e)
    const { Box, Button, Raster, Text } = $.ui.resolve(e)
    // Two rows are kept back: the buttons, and room for another plugin's band.
    const columns = Math.min(200, e.props.bodyColumns), rows = Math.min(24, e.props.maxRows - 2)
    if (rows < 10 || columns < 50) {
      site = null
      return <Text dimColor>Vibe fishing needs a bigger window. Esc puts it away.</Text>
    }
    site = { requestId: e.requestId, columns, rows }
    const cells = frame(await $.clock.now(), columns, rows)
    const can = items?.canBuy ?? [false, false, false, false]

    return (
      <Box flexDirection="column">
        <Raster key={SCENE} columns={columns} rows={rows} cells={cells} />
        <Box gap={2}>
          {items?.rod ? <Button key="rod" plain hotkey="1" label={items.rod} dimColor={!can[0]} onPress={() => buy($, 'New rod', s => buyRod(s, RODS.length))} /> : null}
          <Button key="bait" plain hotkey="2" label={items?.bait ?? 'Bait'} dimColor={!can[1]} onPress={() => upgrade($, 'bait', 'Faster bites')} />
          <Button key="luck" plain hotkey="3" label={items?.luck ?? 'Luck'} dimColor={!can[2]} onPress={() => upgrade($, 'luck', 'Luckier')} />
          <Button key="buddy" plain hotkey="4" label={items?.buddy ?? 'Buddy'} dimColor={!can[3]} onPress={() => upgrade($, 'buddy', 'Your buddy fishes faster')} />
          <Button key="who" plain hotkey="5" label="Character" dimColor onPress={() => change($, s => ({ ...s, character: (s.character + 1) % CHARACTERS.length }))} />
          <Button key="swap" plain hotkey="6" label="Swap rod" dimColor onPress={() => change($, s => ({ ...s, rod: (s.rod + 1) % s.rods }))} />
        </Box>
      </Box>
    )
  })
}
