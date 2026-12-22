import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Bar, Save } from '../types'
import { AVATARS } from './art-data.ts'
import { addTreat, avatarLevel, buddyPaceOf, callMeteor, catchUp, fish, isMeteor, levelOf, openSave, paceOf, payTokens, short } from './game.ts'
import { SECTIONS } from './menu.ts'
import { PANEL_W, drawCells, label } from './scene.ts'
import type { Cursor, View } from './scene.ts'

const FRAME_MS = 130
// With nothing happening, only every other frame is drawn.
const LIVELY_MS = 1_900
const LONG_TURN_MS = 60_000
const SCENE = 'scene'
const CLOSED_BAR: Bar = { section: null, action: null, canAct: false }

const isOpen = atom({ plugin: 'vibe-fishing', key: 'isOpen' } as const, false)
const bar = atom({ plugin: 'vibe-fishing', key: 'bar' } as const, CLOSED_BAR, { shape: 'bar-1' })

// The panel's own state. A hot reload starts it over; session.start picks the panel up again.
let save: Save | null = null
let open = false
let timer: { cancel: () => void } | null = null
let site: { requestId: string; columns: number; rows: number } | null = null
let landing: View['landing'] = null
let buddyLanding: View['buddyLanding'] = null
let menu: Cursor | null = null
let notice: View['notice'] = null
let workingSince: number | null = null
let doneAt: number | null = null
let isFishing = false
let beat = 0
let queue: Promise<unknown> = Promise.resolve()

// The buttons are only drawn again when their words change; everything else is painted into the picture.
const syncBar = async ($: EngineInterface) => {
  if (!open || !save) return
  const item = menu && SECTIONS[menu.section]!.item(save, menu.index, await $.clock.now())
  const next: Bar = menu && item ? { section: menu.section, action: item.action, canAct: item.canAct } : CLOSED_BAR
  if (JSON.stringify(next) !== JSON.stringify(await read($, bar))) await update($, bar, () => next)
}

// Every change goes through here: read the shared save, change it, write it only if nobody else did meanwhile.
const change = ($: EngineInterface, fn: (s: Save, now: number) => Save): Promise<Save | null> => {
  const run = async () => {
    for (let i = 0; i < 6; i++) {
      const now = await $.clock.now()
      const held = await $.store.get('save', { isVersioned: true })
      const before = openSave(held.value, now)
      const after = fn(before, now)
      if (after !== held.value) {
        const { isSet } = await $.store.set('save', after, { ifVersion: held.version })
        if (!isSet) continue
      }
      save = after
      await syncBar($)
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
  drawCells({ columns, rows, now, save: save ?? openSave(null, now), landing, buddyLanding, notice, workingSince, doneAt, menu })

const paint = async ($: EngineInterface, now: number) => {
  if (open && site) await $.ui.blit({ requestId: site.requestId, key: SCENE, cells: frame(now, site.columns, site.rows), columns: site.columns, rows: site.rows })
}

const tick = async ($: EngineInterface) => {
  const now = await $.clock.now()
  if (save && !isFishing && (now - save.lastAt >= paceOf(save, now) || now - save.buddyAt >= buddyPaceOf(save))) {
    isFishing = true
    let level = 0
    const after = await change($, (s, at) => {
      const bites = fish(s, at, Math.random)
      level = levelOf(s.xp)
      if (bites.mine) landing = { caught: bites.mine, at }
      if (bites.buddys) buddyLanding = { caught: bites.buddys, at }
      return bites.save
    })
    isFishing = false
    const reached = after ? levelOf(after.xp) : 0
    if (reached > level) {
      const unlocked = AVATARS.find((_, i) => avatarLevel(i) > level && avatarLevel(i) <= reached)
      await say($, unlocked ? `Level ${reached}! You can now be ${unlocked.name}` : `Level ${reached}!`)
    }
  }
  beat++
  const isLively = [landing, buddyLanding].some(b => b && now - b.at < LIVELY_MS) || (save && isMeteor(save, now))
  if (isLively || beat % 2 === 0) await paint($, now)
}

/** Moves the menu's cursor, or leaves the menu with null, and shows it at once. */
const go = async ($: EngineInterface, to: Cursor | null) => {
  menu = to
  notice = null
  await syncBar($)
  await paint($, await $.clock.now())
}
const openSection = ($: EngineInterface, section: number) => go($, { section, index: save ? SECTIONS[section]!.start(save) : 0 })
const step = ($: EngineInterface, by: number) => {
  if (!menu) return
  const { count } = SECTIONS[menu.section]!
  return go($, { ...menu, index: (menu.index + by + count) % count })
}

const act = async ($: EngineInterface) => {
  if (!menu) return
  const { section, index } = menu
  let title = '', action: string | null = null, isDone = false
  await change($, (s, now) => {
    const item = SECTIONS[section]!.item(s, index, now), next = item.act(s)
    title = item.title; action = item.action; isDone = next !== s
    return next
  })
  if (action) await say($, !isDone ? 'Not enough tokens yet' : action === 'Buy' ? `Bought: ${title}` : `Now with ${title}`, 2_500)
  await paint($, await $.clock.now())
}

const show = async ($: EngineInterface) => {
  open = true
  landing = buddyLanding = menu = null
  await change($, (s, now) => {
    const { save: next, away } = catchUp(s, now, Math.random)
    if (away.count > 0) notice = { text: `While you were away your buddy caught ${away.count} fish, +${short(away.earned)}${away.best ? `. Best: ${label(away.best)}` : ''}`, until: now + 10_000 }
    return next
  })
  await update($, isOpen, () => true)
  await syncBar($)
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
  site = menu = null
  timer?.cancel()
  timer = null
  await update($, isOpen, () => false)
}

// The menu borrows these keys, but only while the prompt is empty: a draft always keeps its cursor and its Enter.
const takesKeys = async ($: EngineInterface) => menu !== null && (await $.prompt.read()).text === ''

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
    void (menu ? go($, null) : hide($))
    return {}
  })
  on('ui.key', { component: 'Prompt', key: 'left' }, async ($, e, next) => {
    if (!(await takesKeys($))) return next(e)
    void step($, -1)
    return {}
  })
  on('ui.key', { component: 'Prompt', key: 'right' }, async ($, e, next) => {
    if (!(await takesKeys($))) return next(e)
    void step($, 1)
    return {}
  })
  on('ui.key', { component: 'Prompt', key: 'return' }, async ($, e, next) => {
    if (!(await takesKeys($))) return next(e)
    void act($)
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
    const [isShown, { section, action, canAct }] = await Promise.all([read($, isOpen), read($, bar)])
    if (!isShown || e.props.hasSurvey || e.surface !== 'terminal') return next(e)
    const { Box, Button, Raster, Text } = $.ui.resolve(e)
    // Two rows are kept back: the buttons, and room for another plugin's band.
    const columns = Math.min(PANEL_W, e.props.bodyColumns), rows = Math.min(14, e.props.maxRows - 2)
    if (rows < 10 || columns < 64) {
      site = null
      return <Text dimColor>Vibe fishing needs a bigger window. Esc puts it away.</Text>
    }
    site = { requestId: e.requestId, columns, rows }
    const cells = frame(await $.clock.now(), columns, rows)

    return (
      <Box flexDirection="column">
        <Raster key={SCENE} columns={columns} rows={rows} cells={cells} />
        {section === null ? (
          <Box gap={3}>
            <Button key="menu" plain hotkey="1" label="Menu" onPress={() => openSection($, 0)} />
            <Button key="close" plain hotkey="0" label="Close" dimColor onPress={() => hide($)} />
          </Box>
        ) : (
          <Box gap={2}>
            {SECTIONS.map((s, i) => <Button key={`section-${i}`} plain hotkey={String(i + 1)} label={s.name} dimColor={i !== section} onPress={() => openSection($, i)} />)}
            <Button key="prev" plain label="◂" onPress={() => step($, -1)} />
            <Button key="next" plain label="▸" onPress={() => step($, 1)} />
            {action ? <Button key="act" plain label={action} dimColor={!canAct} onPress={() => act($)} /> : null}
            <Button key="back" plain hotkey="0" label="Back" dimColor onPress={() => go($, null)} />
          </Box>
        )}
      </Box>
    )
  })
}
