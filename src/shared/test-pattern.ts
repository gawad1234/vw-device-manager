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

/** What stops this pattern from being made into a video, or null. */
export function videoProblem(p: TestPatternInput): string | null {
  if (!p.scanHorizontal && !p.scanVertical) return 'Pick a horizontal or vertical scan line first.'
  if (!Number.isInteger(p.loopSeconds) || p.loopSeconds < 1 || p.loopSeconds > 60)
    return 'The video length must be a whole number from 1 to 60 seconds.'
  const { width, height } = patternSize(p)
  // H.264 and H.265 store color for pairs of pixels
  if (width % 2 || height % 2)
    return `Video needs an even number of pixels each way, and this is ${width} × ${height}. Export a PNG instead.`
  return null
}

export interface ScanRect {
  x: number
  y: number
  width: number
  height: number
  white: boolean
}

/** The scan lines `at` 0–1 of the way through the loop, in drawing order: black edges, then white, so
 *  they show over white borders and runs. Lines wrap around the wall's edges, so the video loops cleanly. */
export function scanRects(p: TestPatternInput, at: number): ScanRect[] {
  const { width: w, height: h } = patternSize(p)
  const thick = Math.max(2, Math.round(Math.min(w, h) / 150))
  const rects: ScanRect[] = []
  const add = (x: number, y: number, right: number, bottom: number, white: boolean): void => {
    const r = { x: Math.max(0, x), y: Math.max(0, y), white }
    const width = Math.min(w, right) - r.x
    const height = Math.min(h, bottom) - r.y
    if (width > 0 && height > 0) rects.push({ ...r, width, height })
  }
  for (const white of [false, true]) {
    const edge = white ? 0 : thick
    const x = Math.floor(at * w) - edge
    const y = Math.floor(at * h) - edge
    const size = thick + edge * 2
    if (p.scanHorizontal) for (const o of [-h, 0, h]) add(0, y + o, w, y + o + size, white)
    if (p.scanVertical) for (const o of [-w, 0, w]) add(x + o, 0, x + o + size, h, white)
  }
  return rects
}

/** RGBA pixels → I420 video planes in one buffer: BT.709, limited range (16–235), which every
 *  player expects. Browsers may pick full range by themselves, and then blacks and whites shift. */
export function toI420(rgba: Uint8ClampedArray, width: number, height: number): Uint8Array {
  const out = new Uint8Array((width * height * 3) / 2)
  const cw = width / 2
  const uAt = width * height
  const vAt = uAt + uAt / 4
  for (let y = 0; y < height; y += 2)
    for (let x = 0; x < width; x += 2) {
      let r = 0
      let g = 0
      let b = 0
      for (const at of [y * width + x, y * width + x + 1]) {
        for (const i of [at, at + width]) {
          const pr = rgba[i * 4]
          const pg = rgba[i * 4 + 1]
          const pb = rgba[i * 4 + 2]
          out[i] = Math.round(16 + (0.2126 * pr + 0.7152 * pg + 0.0722 * pb) * (219 / 255))
          r += pr / 4
          g += pg / 4
          b += pb / 4
        }
      }
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b
      const c = (y / 2) * cw + x / 2
      out[uAt + c] = Math.round(128 + ((b - luma) / 1.8556) * (224 / 255))
      out[vAt + c] = Math.round(128 + ((r - luma) / 1.5748) * (224 / 255))
    }
  return out
}

/** Paint a black or white rectangle into I420 planes. */
export function paintI420(planes: Uint8Array, width: number, height: number, r: ScanRect): void {
  for (let y = r.y; y < r.y + r.height; y++)
    planes.fill(r.white ? 235 : 16, y * width + r.x, y * width + r.x + r.width)
  const cw = width / 2
  const left = r.x >> 1
  const right = (r.x + r.width + 1) >> 1
  for (const plane of [width * height, (width * height * 5) / 4])
    for (let y = r.y >> 1; y < (r.y + r.height + 1) >> 1; y++)
      planes.fill(128, plane + y * cw + left, plane + y * cw + right)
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
  showCompanyLogo: true,
  scanHorizontal: false,
  scanVertical: false,
  loopSeconds: 10
}
