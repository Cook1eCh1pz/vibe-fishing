import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readTotals } from '../src/health.ts'

test('reads what the Shortcut copies, in the shapes Shortcuts writes numbers', () => {
  assert.deepEqual(readTotals('steps 8123\ncalories 410.5\nminutes 32'), { steps: 8123, kcal: 410.5, min: 32 })
  assert.deepEqual(readTotals('Steps: 8,123 count\nCalories: 1.234,5 kcal\nMinutes:'), { steps: 8123, kcal: 1234.5, min: 0 })
  assert.deepEqual(readTotals('steps 8.123\ncalories 410.567\nminutes 31.25'), { steps: 8123, kcal: 410.567, min: 31.25 })
  assert.deepEqual(readTotals('steps 1,234,567\ncalories 1,234\nminutes 7,5'), { steps: 1234567, kcal: 1234, min: 7.5 })
  assert.deepEqual(readTotals('steps 12 345\ncalories 0\nminutes 7'), { steps: 12345, kcal: 0, min: 7 })
})
test('adds up samples that came out one per line', () => assert.deepEqual(readTotals('steps\n1000\n2,500 count\ncalories 50\n60\nminutes'), { steps: 3500, kcal: 110, min: 0 }))
test('ignores anything else on the clipboard', () => {
  assert.equal(readTotals('see you at 7'), null)
  assert.equal(readTotals('steps\ncalories\nminutes'), null)
  assert.equal(readTotals(''), null)
})
