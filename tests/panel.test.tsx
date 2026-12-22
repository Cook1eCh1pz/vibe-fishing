import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import type { Save } from '../types'
import { avatarLevel, newSave, openSave, xpFor } from '../hooks/game.ts'

const BAND = {
  plugin: 'vibe-fishing', component: 'AbovePrompt', surface: 'terminal', requestId: 'band',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 20, bodyColumns: 140, scroll: { offset: 0, bodyRows: 19 }, view: {} },
} as const
const usage = { input_tokens: 100, output_tokens: 400, cache_creation_input_tokens: 500, cache_read_input_tokens: 9_000, model: 'm' }

// Stands in for the engine; a logged error fails the test.
const host = (on: On, first?: Partial<Save>) => {
  const clock = mock.clock(on)
  const seen = { blits: 0, save: { ...newSave(0), ...first } as Save }
  let version = first ? 1 : 0
  on('store.get', () => ({ value: version ? seen.save : undefined, version }) as never)
  on('store.set', (_, e) => {
    if (e.ifVersion !== undefined && e.ifVersion !== version) return { value: { isSet: false, version } }
    seen.save = e.value as Save
    return { value: { isSet: true, version: ++version } }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'vibe-fishing' } }))
  on('ui.blit', () => { seen.blits++; return { value: {} } })
  on('ui.log', (_, e) => { throw new Error(e.text) })
  on('ui.render', ($, e) => { const { Text } = $.ui.resolve(e); return <Text>engine</Text> })
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('session.compact', () => ({ skip: 'test' }) as never)
  return { clock, seen }
}
const start = ($: any) => $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
const toggle = ($: any) => $.command.run({ command: 'vibe-fishing', args: '' })

test('the panel is hidden until /vibe-fishing, and again puts it away', async ($, on) => {
  host(on)
  await start($)
  const ui = await $.ui.mount(BAND)
  expect((await ui.find({ type: 'Text' }))?.text).toBe('engine')
  await toggle($)
  expect(await ui.find({ type: 'Raster' })).toBeTruthy()
  await toggle($)
  expect(await ui.find({ type: 'Raster' })).toBeFalsy()
  await ui.unmount()
})

test('it fishes by itself while open, and stops repainting when closed', async ($, on) => {
  const { clock, seen } = host(on)
  await start($)
  await toggle($)
  const ui = await $.ui.mount(BAND)
  for (let i = 0; i < 150; i++) await clock.advance(160)
  expect(seen.save.caught).toBeGreaterThan(1)
  expect(seen.blits).toBeGreaterThan(50)
  await toggle($)
  const after = seen.blits
  for (let i = 0; i < 20; i++) await clock.advance(160)
  expect(seen.blits).toBe(after)
  await ui.unmount()
})

test('a finished turn pays every token it used, open or closed', async ($, on) => {
  const { clock, seen } = host(on, { wallet: 5 })
  await start($)
  await $.turn.complete({ answer: 'ok', durationMs: 90_000, isAborted: false, turnId: 't', reason: 'answer', usage } as never)
  await clock.advance(10)
  expect(seen.save.wallet).toBe(10_005)
  expect(seen.save.treats).toBe(1)
})

test('the buddy fishes while the panel is closed', async ($, on) => {
  const { clock, seen } = host(on, { lastAt: 0, buddyAt: 0, wallet: 0 })
  await start($)
  await clock.advance(3_600_000)
  await toggle($)
  expect(seen.save.caught).toBe(40)
  expect(seen.save.wallet).toBeGreaterThan(0)
})

test('compaction while closed keeps the meteor for later', async ($, on) => {
  const { clock, seen } = host(on, { lastAt: 3_000_000, buddyAt: 3_000_000 })
  await start($)
  await clock.advance(3_000_000)
  await $.session.compact({ trigger: 'precompute', messages: [{ role: 'user', text: 'hi' }] } as never)
  await $.session.compact({ trigger: 'auto', messages: [{ role: 'user', text: 'hi' }] } as never)
  await clock.advance(10)
  expect(seen.save.meteors).toBe(1)
  await toggle($)
  expect(seen.save.meteorUntil).toBeGreaterThan(3_000_000)
})

test('the menu buys the next rod once, and never goes into debt', async ($, on) => {
  const { seen } = host(on, { wallet: 600_000 })
  await start($)
  await toggle($)
  const ui = await $.ui.mount(BAND)
  await ui.press({ key: 'menu' })
  await ui.press({ key: 'next' })
  await ui.press({ key: 'act' })
  expect(await ui.find({ key: 'act' })).toBeFalsy()
  await ui.press({ key: 'next' })
  await ui.press({ key: 'act' })
  expect(seen.save.rods).toBe(2)
  expect(seen.save.rod).toBe(1)
  expect(seen.save.wallet).toBeLessThan(200_000)
  expect(seen.save.wallet).toBeGreaterThan(-1)
  await ui.unmount()
})

test('Back leaves the menu and keeps the panel, Close puts it away', async ($, on) => {
  host(on)
  await start($)
  await toggle($)
  const ui = await $.ui.mount(BAND)
  await ui.press({ key: 'menu' })
  expect(await ui.find({ key: 'section-0' })).toBeTruthy()
  await ui.press({ key: 'back' })
  expect(await ui.find({ key: 'section-0' })).toBeFalsy()
  expect(await ui.find({ type: 'Raster' })).toBeTruthy()
  await ui.press({ key: 'close' })
  expect(await ui.find({ type: 'Raster' })).toBeFalsy()
  await ui.unmount()
})

test('an avatar can be worn only from its level on', async ($, on) => {
  const { seen } = host(on, { xp: xpFor(avatarLevel(1)) })
  await start($)
  await toggle($)
  const ui = await $.ui.mount(BAND)
  await ui.press({ key: 'menu' })
  await ui.press({ key: 'section-1' })
  await ui.press({ key: 'next' })
  await ui.press({ key: 'act' })
  expect(seen.save.avatar).toBe(1)
  await ui.press({ key: 'next' })
  expect(await ui.find({ key: 'act' })).toBeFalsy()
  await ui.unmount()
})

test('a version 1 save keeps its tokens, rods and fish', () => {
  const old = { v: 1, wallet: 7, worked: 9, caught: 20, rods: 3, rod: 2, character: 4, bait: 2, luck: 1, buddy: 2, lastAt: 5, meteorUntil: 0, meteors: 0, treats: 0, dex: { 'Null Herring': 2 }, log: [] }
  const now = openSave(old, 100)
  expect(now.wallet).toBe(7)
  expect(now.rods).toBe(3)
  expect(now.buddies).toBe(3)
  expect(now.dex['Null Herring']).toBe(2)
  expect(now.xp).toBeGreaterThan(0)
})
