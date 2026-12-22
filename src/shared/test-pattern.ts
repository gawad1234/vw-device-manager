import type { TestPattern, TestPatternInput } from './types'

// The planned data route of an LED wall and the size of a test pattern. Everything is as
// seen from the FRONT of the wall; col/row count from 0 at the top left.

export interface RouteTile {
  col: number
  row: number
}

/** Largest canvas side Chromium can draw. */
export const MAX_SIDE = 16384

export function patternSize(p: TestPatternInput): { width: number; height: number } {
  return p.kind === 'wall'
    ? { width: p.cols * p.tileWidth, height: p.rows * p.tileHeight }
    : { width: p.width, height: p.height }
}

/** What stops this pattern from being drawn, or null. */
export function patternProblem(p: TestPatternInput): string | null {
  if (!p.name.trim()) return 'A name is required.'
  const numbers =
    p.kind === 'wall'
      ? [p.cols, p.rows, p.tileWidth, p.tileHeight, p.tilesPerPort]
      : [p.width, p.height]
  if (numbers.some((n) => !Number.isInteger(n) || n < 1))
    return 'Sizes and counts must be whole numbers of 1 or more.'
  const { width, height } = patternSize(p)
  if (width > MAX_SIDE || height > MAX_SIDE)
    return `${width} × ${height} px is too big for one image. The limit is ${MAX_SIDE} px per side, so split the wall into sections.`
  return null
}

/** The tiles each processor port feeds, in cable order: ports[0][0] is the first tile on port 1. */
export function wallRoute(p: TestPatternInput): RouteTile[][] {
  const byColumn = p.direction === 'columns'
  const lineLength = byColumn ? p.rows : p.cols
  const lines = byColumn ? p.cols : p.rows
  // Ports that feed whole lines each start at the start edge, where the home runs are.
  const linesPerPort =
    p.tilesPerPort % lineLength === 0 ? p.tilesPerPort / lineLength : Number.POSITIVE_INFINITY
  const order: RouteTile[] = []
  for (let line = 0; line < lines; line++) {
    const back = p.snake && (line % linesPerPort) % 2 === 1
    for (let i = 0; i < lineLength; i++) {
      const along = back ? lineLength - 1 - i : i
      const col = byColumn ? line : along
      const row = byColumn ? along : line
      order.push({
        col: p.start.endsWith('right') ? p.cols - 1 - col : col,
        row: p.start.startsWith('bottom') ? p.rows - 1 - row : row
      })
    }
  }
  const ports: RouteTile[][] = []
  for (let i = 0; i < order.length; i += p.tilesPerPort)
    ports.push(order.slice(i, i + p.tilesPerPort))
  return ports
}

export const NEW_PATTERN: Omit<TestPattern, 'id'> = {
  name: '',
  kind: 'wall',
  width: 1920,
  height: 1200,
  cols: 10,
  rows: 6,
  tileWidth: 192,
  tileHeight: 192,
  start: 'bottom-left',
  direction: 'columns',
  snake: true,
  tilesPerPort: 12,
  showRoute: true,
  showTileLabels: true,
  showName: true
}
