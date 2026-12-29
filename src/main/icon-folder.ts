// Button layouts › Your icons: pictures from a folder on this computer. Only the ones used on a
// button are copied into the show; the folder itself is never written to.
import { readdirSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { extname, isAbsolute, join, relative, sep } from 'node:path'
import { BrowserWindow, dialog } from 'electron'
import { readSettings, writeSettings } from './settings'
import type { IconFolder } from '../shared/types'

const TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp'
}
const typeOf = (file: string): string | undefined => TYPES[extname(file).toLowerCase()]

export function getIconFolder(): IconFolder {
  const folder = readSettings().iconFolder ?? ''
  if (!folder) return { folder, files: [] }
  try {
    const files = readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.') && typeOf(e.name))
      .map((e) => relative(folder, join(e.parentPath, e.name)).split(sep).join('/'))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    return { folder, files }
  } catch {
    return { folder, files: [], error: 'That folder can’t be opened on this computer.' }
  }
}

export async function chooseIconFolder(): Promise<IconFolder> {
  const win = BrowserWindow.getFocusedWindow()
  const opts = {
    title: 'Choose your icon folder',
    defaultPath: readSettings().iconFolder,
    properties: ['openDirectory' as const]
  }
  const res = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts)
  if (!res.canceled && res.filePaths[0])
    writeSettings({ ...readSettings(), iconFolder: res.filePaths[0] })
  return getIconFolder()
}

/** One picture from the folder as a data URL. */
export async function readIcon(file: string): Promise<string> {
  const { iconFolder } = readSettings()
  const type = typeOf(file)
  const path = join(iconFolder ?? '', file)
  const inside = relative(iconFolder ?? '', path)
  if (!iconFolder || !type || inside.startsWith('..') || isAbsolute(inside))
    throw new Error('That picture isn’t in your icon folder.')
  return `data:${type};base64,${(await readFile(path)).toString('base64')}`
}
