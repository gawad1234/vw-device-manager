import { test } from 'node:test'
import assert from 'node:assert/strict'
import { NEW_PATTERN, patternProblem, patternSize, wallRoute } from '../src/shared/test-pattern.ts'

const wall = { ...NEW_PATTERN, name: 'USC', cols: 3, rows: 2, tilesPerPort: 6 }
const route = (p: Partial<typeof wall>): string =>
  wallRoute({ ...wall, ...p })
    .map((port) => port.map((t) => `${t.col}${t.row}`).join(' '))
    .join(' | ')

test('the route snakes from the chosen corner', () => {
  assert.equal(route({}), '01 00 10 11 21 20')
  assert.equal(route({ start: 'top-right', direction: 'rows' }), '20 10 00 01 11 21')
  assert.equal(route({ snake: false }), '01 00 11 10 21 20')
})

test('ports split the route; ports feeding whole columns all start at the start edge', () => {
  assert.equal(route({ tilesPerPort: 4 }), '01 00 10 11 | 21 20')
  assert.equal(route({ tilesPerPort: 2 }), '01 00 | 11 10 | 21 20')
  assert.equal(route({ tilesPerPort: 3 }), '01 00 10 | 11 21 20') // part columns: one continuous run
})

test('size and problems', () => {
  assert.deepEqual(patternSize(wall), { width: 576, height: 384 })
  assert.equal(patternProblem(wall), null)
  assert.match(patternProblem({ ...wall, name: ' ' })!, /name/)
  assert.match(patternProblem({ ...wall, tilesPerPort: 0 })!, /whole numbers/)
  assert.match(patternProblem({ ...wall, tileWidth: 1.5 })!, /whole numbers/)
  assert.match(patternProblem({ ...wall, cols: 100 })!, /too big/)
  assert.equal(patternProblem({ ...wall, kind: 'projector', cols: 0 }), null)
})
