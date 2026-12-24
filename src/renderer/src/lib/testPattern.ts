import type { TestPatternInput, WallTile } from '../../../shared/types'
import {
  dataRoute,
  paintI420,
  patternSize,
  powerRoute,
  scanRects,
  toI420
} from '../../../shared/test-pattern'
import { loadOrNull } from './wallpaper'

type Ctx = CanvasRenderingContext2D
const FONT = '-apple-system, "Segoe UI", Roboto, Arial, sans-serif'

/** Set the biggest bold font up to `size` px that keeps `text` within `maxWidth`. */
function fitFont(ctx: Ctx, text: string, size: number, maxWidth: number): number {
  ctx.font = `700 ${size}px ${FONT}`
  const fitted = Math.min(size, (size * maxWidth) / (ctx.measureText(text).width || 1))
  ctx.font = `700 ${fitted}px ${FONT}`
  return fitted
}

/** Outline just inside a rectangle, on exact pixels. */
function border(ctx: Ctx, x: number, y: number, w: number, h: number, line: number): void {
  ctx.fillRect(x, y, w, line)
  ctx.fillRect(x, y + h - line, w, line)
  ctx.fillRect(x, y, line, h)
  ctx.fillRect(x + w - line, y, line, h)
}

const DATA = '#ffffff'
const POWER = '#ffd60a'

/** Draw runs through their tiles: a marker on the first tile, an arrow on every jump.
 *  `at` = where in the tile the line runs, 0–1 on both axes. */
function drawRuns(
  ctx: Ctx,
  p: TestPatternInput,
  runs: WallTile[][],
  o: { at: number; color: string; prefix: string; round: boolean; marker: number; line: number }
): void {
  const { tileWidth: tw, tileHeight: th } = p
  const size = Math.min(tw, th)
  const width = Math.max(o.line, size * 0.035)
  const head = size * 0.06
  const r = size * o.marker
  runs.forEach((tiles, run) => {
    if (!tiles.length) return
    const points = tiles.map(({ col, row }) => [(col + o.at) * tw, (row + o.at) * th])
    ctx.lineJoin = 'round'
    // dark edge first, so the line reads on any port color
    for (const [color, w] of [
      ['#000000', width * 1.8],
      [o.color, width]
    ] as const) {
      ctx.strokeStyle = color
      ctx.lineWidth = w
      ctx.beginPath()
      points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
      ctx.stroke()
    }
    ctx.fillStyle = o.color
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1]
      const [bx, by] = points[i]
      ctx.save()
      ctx.translate((ax + bx) / 2, (ay + by) / 2)
      ctx.rotate(Math.atan2(by - ay, bx - ax))
      ctx.beginPath()
      ctx.moveTo(head, 0)
      ctx.lineTo(-head, -head)
      ctx.lineTo(-head, head)
      ctx.fill()
      ctx.restore()
    }
    // where the home run lands
    const [sx, sy] = points[0]
    ctx.beginPath()
    if (o.round) ctx.arc(sx, sy, r, 0, Math.PI * 2)
    else ctx.rect(sx - r, sy - r, r * 2, r * 2)
    ctx.fill()
    ctx.fillStyle = '#000000'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    fitFont(ctx, `${o.prefix}${run + 1}`, r, r * 1.6)
    ctx.fillText(`${o.prefix}${run + 1}`, sx, sy)
  })
}

function drawWall(ctx: Ctx, p: TestPatternInput, line: number): void {
  const { tileWidth: tw, tileHeight: th } = p
  const size = Math.min(tw, th)
  const data = p.showRoute ? dataRoute(p) : []
  const power = p.showPower ? powerRoute(p) : []
  const both = data.some((r) => r.length) && power.some((r) => r.length)
  const key = (t: WallTile): string => `${t.col},${t.row}`
  const place = (runs: WallTile[][]): Map<string, [number, number]> =>
    new Map(runs.flatMap((run, r) => run.map((t, i) => [key(t), [r, i]] as const)))
  const dataAt = place(data)
  const powerAt = place(power)
  const pad = size * 0.06
  const labelWidth = tw * (both ? 0.24 : 0.33)
  const label = (text: string, x: number, y: number): void => {
    fitFont(ctx, text, size * 0.14, labelWidth)
    ctx.fillText(text, x, y)
  }
  for (let row = 0; row < p.rows; row++)
    for (let col = 0; col < p.cols; col++) {
      const x = col * tw
      const y = row * th
      const light = (col + row) % 2 ? 20 : 28
      const d = dataAt.get(key({ col, row }))
      const w = powerAt.get(key({ col, row }))
      // gray = no data run reaches this tile
      ctx.fillStyle = d ? `hsl(${(d[0] * 137.5) % 360} 65% ${light}%)` : `hsl(0 0% ${light}%)`
      ctx.fillRect(x, y, tw, th)
      ctx.fillStyle = '#ffffff'
      border(ctx, x, y, tw, th, line)
      if (!p.showTileLabels) continue
      ctx.textAlign = 'left'
      ctx.textBaseline = 'top'
      label(`C${col + 1} R${row + 1}`, x + pad, y + pad)
      ctx.textAlign = 'right'
      if (w) {
        ctx.fillStyle = POWER
        label(`${w[0] + 1}-${w[1] + 1}`, x + tw - pad, y + pad)
      }
      ctx.fillStyle = DATA
      ctx.textBaseline = 'bottom'
      if (d) label(`P${d[0] + 1}-${d[1] + 1}`, x + tw - pad, y + th - pad)
    }
  // side by side when both are there, so neither hides the other
  const marker = both ? 0.12 : 0.17
  drawRuns(ctx, p, data, {
    at: both ? 0.38 : 0.5,
    color: DATA,
    prefix: 'P',
    round: true,
    marker,
    line
  })
  drawRuns(ctx, p, power, {
    at: both ? 0.62 : 0.5,
    color: POWER,
    prefix: 'PW',
    round: false,
    marker,
    line
  })
}

function drawProjector(ctx: Ctx, w: number, h: number, line: number): void {
  const cx = w / 2
  const cy = h / 2
  const step = Math.max(2, Math.round(Math.min(w, h) / 12))
  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, w, h)
  // squares counted out from the centre, so both sides match
  ctx.fillStyle = '#8a8a8a'
  for (let d = step; d < Math.max(cx, cy); d += step)
    for (const s of [-d, d]) {
      ctx.fillRect(Math.round(cx + s), 0, line, h)
      ctx.fillRect(0, Math.round(cy + s), w, line)
    }
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = line * 2
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(w, h)
  ctx.moveTo(w, 0)
  ctx.lineTo(0, h)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(cx, cy, Math.min(w, h) * 0.45, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = '#ff3b30'
  ctx.fillRect(Math.round(cx) - line, 0, line * 2, h)
  ctx.fillRect(0, Math.round(cy) - line, w, line * 2)
  ctx.fillStyle = '#ffffff'
  border(ctx, 0, 0, w, h, line * 2)
}

export interface Logos {
  show: HTMLImageElement | null
  company: HTMLImageElement | null
}

/** The show's logo and the company's, as set in Settings. */
export async function loadLogos(): Promise<Logos> {
  const [show, company] = await Promise.all([
    window.api.showLogo.get().then(loadOrNull),
    window.api.companyLogo.get().then(loadOrNull)
  ])
  return { show, company }
}

/** Is the visible part of a logo dark? Then it needs a light plate to be seen. */
function isDark(img: HTMLImageElement): boolean {
  const c = document.createElement('canvas')
  c.width = c.height = 48
  const ctx = c.getContext('2d')
  if (!ctx) return false
  ctx.drawImage(img, 0, 0, 48, 48)
  const { data } = ctx.getImageData(0, 0, 48, 48)
  let light = 0
  let seen = 0
  for (let i = 0; i < data.length; i += 4) {
    light += (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) * data[i + 3]
    seen += data[i + 3]
  }
  return seen > 0 && light / seen < 90
}

/** Draw a logo on a plate, centered on `cx` with the plate's bottom edge at `bottom`. */
function drawLogo(
  ctx: Ctx,
  img: HTMLImageElement,
  cx: number,
  bottom: number,
  maxW: number,
  maxH: number
): void {
  const scale = Math.min(maxW / img.width, maxH / img.height)
  const w = img.width * scale
  const h = img.height * scale
  const pad = maxH * 0.12
  ctx.fillStyle = isDark(img) ? 'rgba(255, 255, 255, 0.85)' : 'rgba(0, 0, 0, 0.6)'
  ctx.fillRect(cx - w / 2 - pad, bottom - h - pad * 2, w + pad * 2, h + pad * 2)
  ctx.drawImage(img, cx - w / 2, bottom - h - pad, w, h)
}

/** Draw a valid pattern (see patternProblem). `line` = the thinnest line, in pattern pixels. */
function draw(ctx: Ctx, p: TestPatternInput, logos: Logos, line: number): void {
  const { width: w, height: h } = patternSize(p)
  const min = Math.min(w, h)
  if (p.kind === 'wall') drawWall(ctx, p, line)
  else drawProjector(ctx, w, h, line)
  let logoBottom = h / 2 + min * 0.1 // no name: the show logo sits in the middle
  if (p.showName) {
    const name = p.name.trim()
    const detail =
      p.kind === 'wall' ? `${w} × ${h} px · ${p.cols} × ${p.rows} tiles` : `${w} × ${h} px`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const small = fitFont(ctx, detail, min * 0.045, w * 0.8)
    const detailWidth = ctx.measureText(detail).width
    const big = fitFont(ctx, name, min * 0.1, w * 0.8)
    const plateW = Math.max(ctx.measureText(name).width, detailWidth) + big * 0.6
    const plateH = (big + small) * 1.3
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)'
    ctx.fillRect((w - plateW) / 2, (h - plateH) / 2, plateW, plateH)
    ctx.fillStyle = '#ffffff'
    ctx.fillText(name, w / 2, h / 2 - small * 0.6)
    fitFont(ctx, detail, small, w * 0.8)
    ctx.fillText(detail, w / 2, h / 2 + big * 0.6)
    logoBottom = (h - plateH) / 2 - min * 0.01
  }
  if (p.showShowLogo && logos.show)
    drawLogo(ctx, logos.show, w / 2, logoBottom, w * 0.6, min * 0.18)
  if (p.showCompanyLogo && logos.company)
    drawLogo(ctx, logos.company, w / 2, h - min * 0.03, w * 0.4, min * 0.11)
}

/** Draw the pattern scaled to fit `maxWidth` × `maxHeight` on a canvas, for the on-screen preview. */
export function drawPreview(
  canvas: HTMLCanvasElement,
  p: TestPatternInput,
  logos: Logos,
  maxWidth: number,
  maxHeight: number
): void {
  const { width, height } = patternSize(p)
  const scale = Math.min(1, maxWidth / width, maxHeight / height)
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.scale(scale, scale)
  draw(ctx, p, logos, 1 / scale)
}

/** Draw the scan lines `at` 0–1 of the way through the loop. */
export function drawScanLines(ctx: Ctx, p: TestPatternInput, at: number): void {
  for (const r of scanRects(p, at)) {
    ctx.fillStyle = r.white ? '#ffffff' : '#000000'
    ctx.fillRect(r.x, r.y, r.width, r.height)
  }
}

function patternCanvas(p: TestPatternInput, logos: Logos): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  const { width, height } = patternSize(p)
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('no canvas context')
  draw(ctx, p, logos, 1)
  return canvas
}

/** The pattern as a PNG data URL at its exact pixel size. */
export function renderTestPattern(p: TestPatternInput, logos: Logos): string {
  const canvas = patternCanvas(p, logos)
  const url = canvas.toDataURL('image/png')
  if (!url.startsWith('data:image/png'))
    throw new Error(`${canvas.width} × ${canvas.height} px is too big.`)
  return url
}

const VIDEO_FPS = 60

/** One loop of the moving scan lines as an MP4 at the pattern's exact pixel size (see videoProblem). */
export async function renderTestVideo(
  p: TestPatternInput,
  logos: Logos,
  onProgress: (done: number) => void
): Promise<{ data: Uint8Array; codec: string }> {
  const {
    BufferTarget,
    getFirstEncodableVideoCodec,
    Mp4OutputFormat,
    Output,
    Quality,
    VideoSample,
    VideoSampleSource
  } = await import('mediabunny')
  const still = patternCanvas(p, logos)
  const { width, height } = still
  const bitrate = Math.round(width * height * VIDEO_FPS * 0.15)
  const quality = new Quality({ bitrate })
  // H.264 plays nearly everywhere but stops around 4096 px; H.265 goes further where this computer has it
  const codec = await getFirstEncodableVideoCodec(['avc', 'hevc'], { width, height, quality })
  if (!codec)
    throw new Error(
      `This computer can’t make a ${width} × ${height} px video. Split the wall into sections, or export a PNG.`
    )
  const pixels = still.getContext('2d')?.getImageData(0, 0, width, height).data
  if (!pixels) throw new Error('no canvas context')
  const background = toI420(pixels, width, height)
  const frame = new Uint8Array(background.length)
  const target = new BufferTarget()
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target })
  const source = new VideoSampleSource({ codec, quality, keyFrameInterval: 1 })
  output.addVideoTrack(source, { frameRate: VIDEO_FPS })
  await output.start()
  const frames = p.loopSeconds * VIDEO_FPS
  for (let i = 0; i < frames; i++) {
    frame.set(background)
    for (const r of scanRects(p, i / frames)) paintI420(frame, width, height, r)
    const sample = new VideoSample(frame, {
      format: 'I420',
      codedWidth: width,
      codedHeight: height,
      timestamp: i / VIDEO_FPS,
      duration: 1 / VIDEO_FPS,
      colorSpace: { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false }
    })
    await source.add(sample)
    sample.close()
    if (i % VIDEO_FPS === 0) onProgress(i / frames)
  }
  await output.finalize()
  if (!target.buffer) throw new Error('the video came out empty')
  return { data: new Uint8Array(target.buffer), codec: codec === 'avc' ? 'H.264' : 'H.265' }
}
