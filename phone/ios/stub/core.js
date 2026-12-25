// Stand-in for phone/dist/core.js, used only when the web game has not been built. Same API.
globalThis.TouchBass = (() => {
  const S = JSON.stringify, P = JSON.parse
  const touch = s => (s.rev++, s)
  return {
    newSave: now => S({ rev: 1, made: now, steps: 0, kcal: 0, min: 0, coins: 0, bait: 5, credited: {}, last: null }),
    credit(save, days, now) {
      const s = P(save), gained = { steps: 0, kcal: 0, min: 0 }
      for (const [day, t] of Object.entries(P(days))) for (const k of Object.keys(gained)) {
        const had = (s.credited[day] ??= { steps: 0, kcal: 0, min: 0 }), more = Math.max(0, t[k] - had[k])
        had[k] += more; s[k] += more; gained[k] += more
      }
      if (gained.steps || gained.kcal || gained.min) touch(s)
      return S({ save: s, gained })
    },
    quickCast(save, now, seed) {
      const s = P(save)
      if (s.bait < 1 || s.min < 1) return S({ save: s, ok: false, reason: s.bait < 1 ? 'No bait left' : 'No fishing time', catch: null })
      s.bait--; s.min--; s.coins += 12
      const isNew = !s.last
      s.last = { name: 'Boolean Bass', tierName: 'Uncommon', color: '#54cf7e' }
      return S({ save: touch(s), ok: true, reason: null, catch: { ...s.last, value: 12, isNew } })
    },
    widget(save, now, w, h, seed) {
      const s = P(save), short = n => n < 1e4 ? String(n) : (n / 1e3).toFixed(1) + 'K'
      let px = ''
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
        px += y > h * 0.6 ? ((x + y * 3) % 11 ? '14a6b8' : '8ff0ec') : y > h * 0.3 ? '83dbfa' : '35b7f1'
      return S({ w, h, px, steps: s.steps, kcal: s.kcal, minutes: s.min, coins: s.coins, level: 1,
        stepsText: short(s.steps), kcalText: short(s.kcal), coinsText: short(s.coins),
        bait: { name: 'Worm', count: s.bait }, rod: 'Plain Rod', last: s.last,
        canCast: s.bait > 0 && s.min > 0, hint: s.bait > 0 ? 'Walk to earn time' : 'Walk to buy bait' })
    },
  }
})()
