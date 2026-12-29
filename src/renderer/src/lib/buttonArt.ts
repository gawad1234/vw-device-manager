import type { ButtonKey, ButtonLayout, ImageFile } from '../../../shared/types'
import { companionPage, usedKeys } from '../../../shared/button-layout'
import { fileSafe, loadOrNull } from './wallpaper'

/** px per side: three times a Stream Deck XL key, so nothing looks soft on the bigger ones */
export const ART_SIZE = 288

/** export name → SVG path (24 × 24) of every Material Design icon; loaded on first use */
let icons: Promise<Record<string, string>> | undefined
export function loadIcons(): Promise<Record<string, string>> {
  return (icons ??= import('@mdi/js').then((m) => ({ ...m }) as unknown as Record<string, string>))
}

/** `mdiProjectorScreen` → "projector screen" */
export const iconLabel = (name: string): string =>
  name
    .replace(/^mdi/, '')
    .replace(/([a-z])([A-Z0-9])/g, '$1 $2')
    .toLowerCase()

function newCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = ART_SIZE
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('no canvas context')
  return [canvas, ctx]
}

/** the label strip's share of the key's height */
const STRIP = 0.23

/** The key's icon or picture (and label strip) on a transparent square, placed as it sits on the
 *  key: centered, or in the top part when there is text or a strip. Null = nothing to draw. */
export async function renderArt(key: ButtonKey): Promise<HTMLCanvasElement | null> {
  if (key.kind !== 'button' || (!key.icon && !key.image && !key.strip)) return null
  const [canvas, ctx] = newCanvas()
  if (key.strip) {
    ctx.fillStyle = key.strip
    ctx.fillRect(0, ART_SIZE * (1 - STRIP), ART_SIZE, ART_SIZE * STRIP)
  }
  if (!key.icon && !key.image) return canvas
  const text = !(key.image && key.fill) && (!!key.text.trim() || !!key.strip)
  const box = ART_SIZE * (text ? 0.6 : key.image ? 1 : 0.76)
  const top = text ? ART_SIZE * 0.04 : (ART_SIZE - box) / 2
  if (key.image) {
    const img = await loadOrNull(key.image)
    if (!img) return null
    // with text, a wide picture may use the key's full width
    const scale = Math.min(ART_SIZE / img.width, box / img.height)
    const w = img.width * scale
    const h = img.height * scale
    ctx.drawImage(img, (ART_SIZE - w) / 2, top + (box - h) / 2, w, h)
    return canvas
  }
  const path = (await loadIcons())[key.icon]
  if (!path) return null
  ctx.translate((ART_SIZE - box) / 2, top)
  ctx.scale(box / 24, box / 24)
  ctx.fillStyle = key.iconColor
  ctx.fill(new Path2D(path))
  return canvas
}

const FONT = 'Arial, "Liberation Sans", sans-serif'

/** Break text into lines that fit, at spaces, or inside a word that is too long on its own. */
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const fits = (s: string): boolean => ctx.measureText(s).width <= width
  return text.split(/\r?\n|\\n/).flatMap((paragraph) => {
    const lines: string[] = []
    let line = ''
    for (let word of paragraph.split(' ')) {
      const joined = line ? `${line} ${word}` : word
      if (fits(joined)) {
        line = joined
        continue
      }
      if (line) lines.push(line)
      while (word.length > 1 && !fits(word)) {
        let n = word.length - 1
        while (n > 1 && !fits(word.slice(0, n))) n--
        lines.push(word.slice(0, n))
        word = word.slice(n)
      }
      line = word
    }
    return [...lines, line]
  })
}

const PAGE_KEYS = { pageup: '▲\nUP', pagenum: 'PAGE\n1', pagedown: 'DOWN\n▼' }

/** The whole key: background, picture and text, close to how Companion draws it. */
export async function renderKey(key: ButtonKey): Promise<HTMLCanvasElement> {
  const art = await renderArt(key)
  const [canvas, ctx] = newCanvas()
  const own = key.kind === 'button'
  ctx.fillStyle = own ? key.background : '#0f0f0f'
  ctx.fillRect(0, 0, ART_SIZE, ART_SIZE)
  if (art) ctx.drawImage(art, 0, 0)
  const text = key.kind === 'button' ? key.text.trim() : PAGE_KEYS[key.kind]
  if (!text) return canvas
  const px = ((own ? key.size : 14) / 72) * ART_SIZE
  ctx.font = `${px}px ${FONT}`
  ctx.fillStyle = own ? key.color : '#ffc600'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const lines = wrap(ctx, text, ART_SIZE * 0.95)
  const step = px * 1.15
  const height = step * lines.length
  const top = art ? ART_SIZE * 0.98 - height : (ART_SIZE - height) / 2
  lines.forEach((l, i) => ctx.fillText(l, ART_SIZE / 2, top + step * (i + 0.5)))
  return canvas
}

/** A picked picture file as a PNG data URL. */
export async function readPicture(file: File): Promise<string> {
  const url = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
  return shrinkPicture(url, file.name)
}

/** A picture as a PNG data URL no bigger than a key is drawn, to keep the show file small. */
export async function shrinkPicture(url: string, name: string): Promise<string> {
  const img = await loadOrNull(url)
  if (!img || !img.width || !img.height)
    throw new Error(`${name} isn’t a picture this app can read.`)
  const fit = ART_SIZE / Math.max(img.width, img.height)
  // an SVG stays sharp at any size, so a small one is drawn bigger
  const scale = url.startsWith('data:image/svg') ? fit : Math.min(1, fit)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(img.width * scale))
  canvas.height = Math.max(1, Math.round(img.height * scale))
  canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/png')
}

/** One Companion page file per layout; pages with the same name get a number. */
export async function companionFiles(layouts: ButtonLayout[]): Promise<ImageFile[]> {
  const used = new Set<string>()
  const files: ImageFile[] = []
  for (const layout of layouts) {
    const art: Record<string, string> = {}
    for (const { id, key } of usedKeys(layout)) {
      const canvas = await renderArt(key)
      if (canvas) art[id] = canvas.toDataURL('image/png')
    }
    const base = fileSafe(layout.name)
    let name = base
    for (let n = 2; used.has(name.toLowerCase()); n++) name = `${base}_${n}`
    used.add(name.toLowerCase())
    const json = JSON.stringify(companionPage(layout, art), null, 1)
    files.push({ name: `${name}.companionconfig`, data: new TextEncoder().encode(json) })
  }
  return files
}

/** For Buttons and other software: every key as a full picture, and its icon alone on transparent. */
export async function pictureFiles(layout: ButtonLayout): Promise<ImageFile[]> {
  const files: ImageFile[] = []
  for (const { row, col, key } of usedKeys(layout)) {
    if (key.kind !== 'button') continue
    const label = key.text.trim() ? `_${fileSafe(key.text)}` : ''
    const base = `${fileSafe(layout.name)}_r${row + 1}c${col + 1}${label}`
    files.push({ name: `${base}.png`, data: (await renderKey(key)).toDataURL('image/png') })
    // drawn as if there were no text, so the icon fills its own file
    const icon = await renderArt({ ...key, text: '', strip: undefined })
    if (icon) files.push({ name: `${base}_icon.png`, data: icon.toDataURL('image/png') })
  }
  return files
}
