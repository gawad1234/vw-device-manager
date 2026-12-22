import type { TestPattern, TestPatternInput, WallTile } from './types'

// The planned data route of an LED wall and the size of a test pattern. Everything is as
// seen from the FRONT of the wall; col/row count from 0 at the top left.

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
      ? [p.cols, p.rows, p.tileWidth, p.tileHeight, ...(p.dataByHand ? [] : [p.tilesPerPort])]
      : [p.width, p.height]
  if (numbers.some((n) => !Number.isInteger(n) || n < 1))
    return 'Sizes and counts must be whole numbers of 1 or more.'
  const { width, height } = patternSize(p)
  if (width > MAX_SIDE || height > MAX_SIDE)
    return `${width} × ${height} px is too big for one image. The limit is ${MAX_SIDE} px per side, so split the wall into sections.`
  return null
}

/** The automatic data route: the tiles each processor port feeds, in cable order: ports[0][0] is the first tile on port 1. */
export function wallRoute(p: TestPatternInput): WallTile[][] {
  const byColumn = p.direction === 'columns'
  const lineLength = byColumn ? p.rows : p.cols
  const lines = byColumn ? p.cols : p.rows
  // Ports that feed whole lines each start at the start edge, where the home runs are.
  const linesPerPort =
    p.tilesPerPort % lineLength === 0 ? p.tilesPerPort / lineLength : Number.POSITIVE_INFINITY
  const order: WallTile[] = []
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
  const ports: WallTile[][] = []
  for (let i = 0; i < order.length; i += p.tilesPerPort)
    ports.push(order.slice(i, i + p.tilesPerPort))
  return ports
}

// Runs keep tiles outside the wall, so making it smaller and bigger again loses nothing.
const onWall = (p: TestPatternInput, runs: WallTile[][]): WallTile[][] =>
  runs.map((run) => run.filter((t) => t.col < p.cols && t.row < p.rows))

/** The data runs to draw, by hand or automatic; run 1 is port 1. A hand-drawn run can be empty. */
export const dataRoute = (p: TestPatternInput): WallTile[][] =>
  p.dataByHand ? onWall(p, p.dataRuns) : wallRoute(p)

export const powerRoute = (p: TestPatternInput): WallTile[][] => onWall(p, p.powerRuns)

/** Runs being drawn. `active` is the run the next tile joins; runs.length starts a new one. */
export interface Drawing {
  runs: WallTile[][]
  active: number
}

const sameTile = (a: WallTile, b: WallTile): boolean => a.col === b.col && a.row === b.row

/** Add a tile to the active run. A tile has one run at most: pressing (`pick`) the last tile
 *  of a run carries on from there, and any other used tile is left alone. */
export function addTile(d: Drawing, tile: WallTile, pick: boolean): Drawing {
  const used = d.runs.findIndex((run) => run.some((t) => sameTile(t, tile)))
  if (used >= 0) return pick && sameTile(d.runs[used].at(-1)!, tile) ? { ...d, active: used } : d
  if (d.active >= d.runs.length) return { runs: [...d.runs, [tile]], active: d.runs.length }
  return { ...d, runs: d.runs.map((run, i) => (i === d.active ? [...run, tile] : run)) }
}

/** Take back the active run's last tile (the last run's, when a new run hasn't started). */
export function undoTile(d: Drawing): Drawing {
  const i = Math.min(d.active, d.runs.length - 1)
  if (i < 0) return d
  const run = d.runs[i].slice(0, -1)
  if (run.length) return { runs: d.runs.map((r, n) => (n === i ? run : r)), active: i }
  const runs = d.runs.filter((_, n) => n !== i)
  return { runs, active: runs.length }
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
  dataByHand: false,
  dataRuns: [],
  powerRuns: [],
  showRoute: true,
  showPower: true,
  showTileLabels: true,
  showName: true,
  showShowLogo: true,
  showCompanyLogo: true
}
