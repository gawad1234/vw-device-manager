import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  addTile,
  dataRoute,
  NEW_PATTERN,
  patternProblem,
  patternSize,
  undoTile,
  wallRoute,
  type Drawing
} from '../src/shared/test-pattern.ts'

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

const tile = (s: string): { col: number; row: number } => ({ col: +s[0], row: +s[1] })
const show = (d: Drawing): string =>
  d.runs.map((r) => r.map((t) => `${t.col}${t.row}`).join(' ')).join(' | ') + ` @${d.active}`
const press = (d: Drawing, ...tiles: string[]): Drawing =>
  tiles.reduce((acc, t) => addTile(acc, tile(t), true), d)

test('drawing runs by hand', () => {
  let d = press({ runs: [], active: 0 }, '01', '00', '01') // 01 is used: ignored
  assert.equal(show(d), '01 00 @0')
  d = press({ ...d, active: 1 }, '10', '11')
  assert.equal(show(d), '01 00 | 10 11 @1')
  d = press(d, '00', '20') // pressing run 1's last tile carries on with run 1
  assert.equal(show(d), '01 00 20 | 10 11 @0')
  assert.equal(show(addTile(d, tile('11'), false)), show(d)) // dragging over it doesn't
})

test('undo walks back through every run and stops when nothing is left', () => {
  let d = press({ runs: [[tile('00')]], active: 1 }, '10')
  d = undoTile(d)
  assert.equal(show(d), '00 @1')
  d = undoTile(undoTile(d))
  assert.equal(show(d), ' @0')
})

test('hand-drawn runs replace the automatic route, and tiles off the wall are left out', () => {
  const p = { ...wall, dataByHand: true, tilesPerPort: 0, dataRuns: [[tile('00'), tile('50')]] }
  assert.deepEqual(dataRoute(p), [[tile('00')]])
  assert.equal(patternProblem(p), null)
})
