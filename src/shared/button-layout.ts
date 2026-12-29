import type { ButtonKey, ButtonLayoutInput } from './types'

/** Surfaces offered when making a page. Dials and touch strips aren't laid out. */
export const SURFACES: { name: string; cols: number; rows: number }[] = [
  { name: 'Stream Deck (15 keys)', cols: 5, rows: 3 },
  { name: 'Stream Deck XL', cols: 8, rows: 4 },
  { name: 'Stream Deck +', cols: 4, rows: 2 },
  { name: 'Stream Deck + XL', cols: 9, rows: 4 },
  { name: 'Stream Deck Neo', cols: 4, rows: 2 },
  { name: 'Stream Deck Mini', cols: 3, rows: 2 },
  // Companion counts the Studio's two dials as the first and last column
  { name: 'Stream Deck Studio', cols: 18, rows: 2 },
  { name: 'Stream Deck Studio with an XL below', cols: 18, rows: 6 }
]

export const MAX_GRID = 32

export const NEW_KEY: ButtonKey = {
  kind: 'button',
  text: '',
  size: 14,
  color: '#ffffff',
  background: '#000000',
  icon: '',
  iconColor: '#ffffff',
  image: null
}

export const NEW_LAYOUT: ButtonLayoutInput = { name: '', cols: 8, rows: 4, keys: {} }

export const keyId = (row: number, col: number): string => `${row}/${col}`

/** The used keys inside the grid, in reading order. */
export function usedKeys(
  layout: ButtonLayoutInput
): { id: string; row: number; col: number; key: ButtonKey }[] {
  const out: { id: string; row: number; col: number; key: ButtonKey }[] = []
  for (let row = 0; row < layout.rows; row++)
    for (let col = 0; col < layout.cols; col++) {
      const id = keyId(row, col)
      if (layout.keys[id]) out.push({ id, row, col, key: layout.keys[id] })
    }
  return out
}

/** Swap two keys; moving onto an empty key leaves the old place empty. */
export function swapKeys(
  keys: Record<string, ButtonKey>,
  a: string,
  b: string
): Record<string, ButtonKey> {
  const { [a]: from, [b]: to, ...rest } = keys
  if (from) rest[b] = from
  if (to) rest[a] = to
  return a === b ? keys : rest
}

export function layoutProblem(layout: ButtonLayoutInput): string | null {
  if (!layout.name.trim()) return 'Give the page a name.'
  const ok = (n: number): boolean => Number.isInteger(n) && n >= 1 && n <= MAX_GRID
  if (!ok(layout.cols) || !ok(layout.rows))
    return `Columns and rows must be whole numbers from 1 to ${MAX_GRID}.`
  return null
}

const rgb = (hex: string): number => parseInt(hex.slice(1), 16) || 0

/** A Companion page file (`.companionconfig`). Written in the 4.0 format (version 7): newer
 *  Companions upgrade it on import, but an older one refuses a newer format.
 *  `art` = each key's picture as a PNG data URL, by "row/col". */
export function companionPage(
  layout: ButtonLayoutInput,
  art: Record<string, string>
): Record<string, unknown> {
  const controls: Record<number, Record<number, unknown>> = {}
  for (const { id, row, col, key } of usedKeys(layout)) {
    controls[row] ??= {}
    controls[row][col] =
      key.kind !== 'button'
        ? { type: key.kind }
        : {
            type: 'button',
            options: { rotaryActions: false, stepAutoProgress: true },
            style: {
              text: key.text,
              textExpression: false,
              size: String(key.size),
              alignment: art[id] ? 'center:bottom' : 'center:center',
              pngalignment: 'center:center',
              color: rgb(key.color),
              bgcolor: rgb(key.background),
              show_topbar: false,
              png64: art[id] ?? null
            },
            feedbacks: [],
            steps: {
              '0': { action_sets: { down: [], up: [] }, options: { runWhileHeld: [] } }
            }
          }
  }
  return {
    version: 7,
    type: 'page',
    page: {
      name: layout.name.trim(),
      controls,
      gridSize: { minColumn: 0, maxColumn: layout.cols - 1, minRow: 0, maxRow: layout.rows - 1 }
    },
    instances: {},
    oldPageNumber: 1
  }
}
