import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  companionPage,
  layoutProblem,
  NEW_KEY,
  NEW_LAYOUT,
  SURFACES,
  swapKeys,
  usedKeys
} from '../src/shared/button-layout.ts'

interface PageFile {
  version: number
  type: string
  page: {
    name: string
    gridSize: unknown
    controls: Record<number, Record<number, { type: string; style: Record<string, unknown> }>>
  }
}
const page = (l: typeof layout, art: Record<string, string>): PageFile =>
  companionPage(l, art) as unknown as PageFile

const key = (text: string): typeof NEW_KEY => ({ ...NEW_KEY, text })
const layout = {
  ...NEW_LAYOUT,
  name: ' Video ',
  cols: 3,
  rows: 2,
  keys: {
    '0/0': { ...key('PROJ ON'), color: '#ff8000', background: '#000010' },
    '1/2': { ...NEW_KEY, kind: 'pageup' as const },
    '3/0': key('outside the grid')
  }
}

test('a Studio page counts the dials as columns, as Companion does', () => {
  assert.equal(SURFACES.find((s) => s.name === 'Stream Deck Studio')?.cols, 18)
})

test('a Companion page file holds the keys inside the grid', () => {
  const file = page(layout, { '0/0': 'data:image/png;base64,AA' })
  assert.equal(file.type, 'page')
  assert.equal(file.version, 7)
  assert.equal(file.page.name, 'Video')
  assert.deepEqual(file.page.gridSize, { minColumn: 0, maxColumn: 2, minRow: 0, maxRow: 1 })
  assert.deepEqual(Object.keys(file.page.controls), ['0', '1'])
  const { style } = file.page.controls[0][0]
  assert.equal(style.text, 'PROJ ON')
  assert.equal(style.color, 0xff8000)
  assert.equal(style.bgcolor, 0x10)
  assert.equal(style.alignment, 'center:bottom') // room for the icon above
  assert.deepEqual(file.page.controls[1][2], { type: 'pageup' })
  assert.equal(page(layout, {}).page.controls[0][0].style.alignment, 'center:center')
})

test('moving a key swaps with what was there', () => {
  const a = key('a')
  const b = key('b')
  assert.deepEqual(swapKeys({ '0/0': a, '0/1': b }, '0/0', '0/1'), { '0/1': a, '0/0': b })
  assert.deepEqual(swapKeys({ '0/0': a }, '0/0', '1/1'), { '1/1': a })
  assert.deepEqual(swapKeys({ '0/0': a }, '0/0', '0/0'), { '0/0': a })
})

test('problems and used keys', () => {
  assert.equal(layoutProblem(layout), null)
  assert.match(layoutProblem({ ...layout, name: ' ' })!, /name/)
  assert.match(layoutProblem({ ...layout, cols: 0 })!, /whole numbers/)
  assert.match(layoutProblem({ ...layout, rows: 33 })!, /whole numbers/)
  assert.deepEqual(
    usedKeys(layout).map((k) => k.id),
    ['0/0', '1/2']
  )
})
