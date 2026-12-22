import type { TestPatternInput } from '../../../shared/types'
import { patternSize, wallRoute } from '../../../shared/test-pattern'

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

function drawWall(ctx: Ctx, p: TestPatternInput, line: number): void {
  const { tileWidth: tw, tileHeight: th } = p
  const size = Math.min(tw, th)
  const ports = wallRoute(p)
  ports.forEach((tiles, port) => {
    tiles.forEach(({ col, row }, i) => {
      const x = col * tw
      const y = row * th
      const light = (col + row) % 2 ? 20 : 28
      ctx.fillStyle = p.showRoute
        ? `hsl(${(port * 137.5) % 360} 65% ${light}%)`
        : `hsl(0 0% ${light}%)`
      ctx.fillRect(x, y, tw, th)
      ctx.fillStyle = '#ffffff'
      border(ctx, x, y, tw, th, line)
      if (!p.showTileLabels) return
      const pad = size * 0.06
      ctx.textAlign = 'left'
      ctx.textBaseline = 'top'
      const name = `C${col + 1} R${row + 1}`
      fitFont(ctx, name, size * 0.14, tw * 0.33)
      ctx.fillText(name, x + pad, y + pad)
      if (!p.showRoute) return
      ctx.textAlign = 'right'
      ctx.textBaseline = 'bottom'
      const place = `P${port + 1}-${i + 1}`
      fitFont(ctx, place, size * 0.14, tw * 0.33)
      ctx.fillText(place, x + tw - pad, y + th - pad)
    })
  })
  if (!p.showRoute) return

  ctx.strokeStyle = ctx.fillStyle = '#ffffff'
  ctx.lineWidth = Math.max(line, size * 0.035)
  ctx.lineJoin = 'round'
  const head = size * 0.07
  ports.forEach((tiles, port) => {
    const at = tiles.map(({ col, row }) => [(col + 0.5) * tw, (row + 0.5) * th])
    ctx.beginPath()
    at.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    ctx.stroke()
    // an arrow head halfway along every jump
    for (let i = 1; i < at.length; i++) {
      const [ax, ay] = at[i - 1]
      const [bx, by] = at[i]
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
    // where the port's home run lands
    const [sx, sy] = at[0]
    const label = `P${port + 1}`
    ctx.beginPath()
    ctx.arc(sx, sy, size * 0.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#000000'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    fitFont(ctx, label, size * 0.2, size * 0.3)
    ctx.fillText(label, sx, sy)
    ctx.fillStyle = '#ffffff'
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

/** Draw a valid pattern (see patternProblem). `line` = the thinnest line, in pattern pixels. */
function draw(ctx: Ctx, p: TestPatternInput, line: number): void {
  const { width: w, height: h } = patternSize(p)
  if (p.kind === 'wall') drawWall(ctx, p, line)
  else drawProjector(ctx, w, h, line)
  if (!p.showName) return
  const name = p.name.trim()
  const detail =
    p.kind === 'wall' ? `${w} × ${h} px · ${p.cols} × ${p.rows} tiles` : `${w} × ${h} px`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const small = fitFont(ctx, detail, Math.min(w, h) * 0.045, w * 0.8)
  const detailWidth = ctx.measureText(detail).width
  const big = fitFont(ctx, name, Math.min(w, h) * 0.1, w * 0.8)
  const plateW = Math.max(ctx.measureText(name).width, detailWidth) + big * 0.6
  const plateH = (big + small) * 1.3
  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)'
  ctx.fillRect((w - plateW) / 2, (h - plateH) / 2, plateW, plateH)
  ctx.fillStyle = '#ffffff'
  ctx.fillText(name, w / 2, h / 2 - small * 0.6)
  fitFont(ctx, detail, small, w * 0.8)
  ctx.fillText(detail, w / 2, h / 2 + big * 0.6)
}

/** Draw the pattern scaled to fit `maxWidth` × `maxHeight` on a canvas, for the on-screen preview. */
export function drawPreview(
  canvas: HTMLCanvasElement,
  p: TestPatternInput,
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
  draw(ctx, p, 1 / scale)
}

/** The pattern as a PNG data URL at its exact pixel size. */
export function renderTestPattern(p: TestPatternInput): string {
  const canvas = document.createElement('canvas')
  const { width, height } = patternSize(p)
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('no canvas context')
  draw(ctx, p, 1)
  const url = canvas.toDataURL('image/png')
  if (!url.startsWith('data:image/png')) throw new Error(`${width} × ${height} px is too big.`)
  return url
}
