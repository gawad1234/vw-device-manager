import { useEffect, useMemo, useRef, useState } from 'react'
import type {
  ButtonKey,
  ButtonLayout,
  ButtonLayoutInput,
  IconFolder,
  ImageFile
} from '../../../shared/types'
import {
  keyId,
  layoutProblem,
  MAX_GRID,
  NEW_KEY,
  NEW_LAYOUT,
  SURFACES,
  swapKeys
} from '../../../shared/button-layout'
import {
  companionFiles,
  iconLabel,
  loadIcons,
  pictureFiles,
  readPicture,
  renderKey,
  shrinkPicture
} from '../lib/buttonArt'
import Field from './Field'
import Modal, { type ModalControl } from './Modal'

const SIZES = [7, 9, 10, 12, 14, 18, 24, 30, 44]
const MAX_RESULTS = 120
/** shown before anything is searched */
const COMMON_ICONS =
  'Projector ProjectorOff ProjectorScreen Television TelevisionOff MonitorMultiple VideoInputHdmi Camera Video VideoOff Spotlight SpotlightBeam LightbulbOn LightbulbOff LightbulbGroup Brightness7 WeatherFog Theater Curtains CurtainsClosed Microphone MicrophoneOff VolumeHigh VolumeOff Speaker Play Pause Stop Record SkipNext SkipPrevious Repeat Timer ClockOutline Power PowerOff Lan ServerNetwork Wifi Lock LockOpen Eye EyeOff Alert CheckBold CloseThick ArrowUpBold ArrowDownBold ArrowLeftBold ArrowRightBold Home Cog'
    .split(' ')
    .map((n) => `mdi${n}`)

function KeyFace({ value }: { value: ButtonKey }): React.JSX.Element {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let current = true
    void renderKey(value).then((face) => {
      const view = canvas.current
      if (!current || !view) return
      view.width = face.width
      view.height = face.height
      view.getContext('2d')?.drawImage(face, 0, 0)
    })
    return () => {
      current = false
    }
  }, [value])
  return <canvas ref={canvas} aria-hidden="true" />
}

/** Your pictures, shrunk to key size, by path: read once, on first sight. */
const pictures = new Map<string, Promise<string>>()
function loadPicture(file: string): Promise<string> {
  let p = pictures.get(file)
  if (!p) {
    p = window.api.iconFolder.read(file).then((url) => shrinkPicture(url, file))
    p.catch(() => pictures.delete(file)) // e.g. offline in Dropbox: try again next time
    pictures.set(file, p)
  }
  return p
}

const pictureName = (file: string): string => file.replace(/^.*\//, '').replace(/\.\w+$/, '')

function PictureButton(p: { file: string; onPick: (url: string) => void }): React.JSX.Element {
  const [url, setUrl] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let current = true
    loadPicture(p.file).then(
      (u) => current && setUrl(u),
      () => current && setFailed(true)
    )
    return () => {
      current = false
    }
  }, [p.file])
  return (
    <button
      type="button"
      title={failed ? `${p.file} can’t be read` : p.file}
      aria-label={pictureName(p.file)}
      disabled={!url}
      onClick={() => p.onPick(url)}
    >
      {url ? <img src={url} alt="" /> : failed ? '!' : '…'}
    </button>
  )
}

interface Props {
  layout: ButtonLayout | null
  onClose: () => void
  onSaved: () => void
  /** save files to a folder the user picks; resolves to what to tell the user */
  onExport: (make: () => Promise<ImageFile[]>) => Promise<string>
}

/** Edit one page of buttons: the grid on the right, the selected buttons' look on the left. */
function ButtonLayoutModal({ layout, onClose, onSaved, onExport }: Props): React.JSX.Element {
  const [d, setD] = useState<ButtonLayoutInput>(layout ?? NEW_LAYOUT)
  const [selected, setSelected] = useState<string[]>(['0/0'])
  const [copied, setCopied] = useState<ButtonKey | null>(null)
  const [icons, setIcons] = useState<Record<string, string>>({})
  const [mine, setMine] = useState<IconFolder>({ folder: '', files: [] })
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const savedId = useRef<number | null>(layout?.id ?? null)
  const dragged = useRef<string | null>(null)
  const modal = useRef<ModalControl>(null)

  useEffect(() => {
    void loadIcons().then(setIcons)
    void window.api.iconFolder.files().then(setMine)
  }, [])

  const foundMine = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean)
    return mine.files.filter((f) => words.every((w) => f.toLowerCase().includes(w)))
  }, [mine, search])

  const found = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean)
    if (!words.length) return COMMON_ICONS.filter((n) => icons[n])
    return Object.keys(icons)
      .filter((n) => {
        const label = iconLabel(n)
        return words.every((w) => label.includes(w))
      })
      .sort((a, b) => a.length - b.length)
  }, [icons, search])

  const key = d.keys[selected[0]] ?? NEW_KEY
  const many = selected.length > 1
  const used = selected.some((id) => d.keys[id])

  /** Change every selected button; an empty one becomes a button. */
  function set(patch: Partial<ButtonKey>): void {
    modal.current?.markDirty()
    setD((s) => ({
      ...s,
      keys: {
        ...s.keys,
        ...Object.fromEntries(selected.map((id) => [id, { ...NEW_KEY, ...s.keys[id], ...patch }]))
      }
    }))
  }

  function clear(): void {
    modal.current?.markDirty()
    setD((s) => ({
      ...s,
      keys: Object.fromEntries(Object.entries(s.keys).filter(([id]) => !selected.includes(id)))
    }))
  }

  function select(id: string, add: boolean): void {
    setSelected((s) => {
      if (!add) return [id]
      const next = s.includes(id) ? s.filter((x) => x !== id) : [...s, id]
      return next.length ? next : s
    })
  }

  function drop(to: string): void {
    const from = dragged.current
    dragged.current = null
    if (!from || from === to) return
    modal.current?.markDirty()
    setD((s) => ({ ...s, keys: swapKeys(s.keys, from, to) }))
    setSelected([to])
  }

  function resize(cols: number, rows: number): void {
    setD((s) => ({ ...s, cols, rows }))
    setSelected(['0/0']) // the selected button may be outside the new grid
  }

  async function pickPicture(e: React.ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = e.target.files?.[0]
    e.target.value = '' // so the same file can be picked again
    if (!file) return
    try {
      set({ image: await readPicture(file), icon: '', fill: false })
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  async function chooseFolder(): Promise<void> {
    pictures.clear()
    setMine(await window.api.iconFolder.choose())
  }

  async function persist(): Promise<ButtonLayout | null> {
    const bad = layoutProblem(d)
    setError(bad ?? '')
    if (bad) return null
    const saved = await window.api.buttonLayouts.save(savedId.current, d)
    savedId.current = saved.id // exporting keeps the window open; the next save updates this page
    modal.current?.markClean()
    onSaved()
    return saved
  }

  async function save(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    if (await persist()) onClose()
  }

  // Saves first so the files match what's stored.
  async function exportWith(make: (l: ButtonLayout) => Promise<ImageFile[]>): Promise<void> {
    const saved = await persist()
    if (saved) setNote(await onExport(() => make(saved)))
  }

  async function remove(): Promise<void> {
    if (!layout || !window.confirm(`Delete the page "${layout.name}"?`)) return
    await window.api.buttonLayouts.remove(layout.id)
    onSaved()
    onClose()
  }

  const color = (field: 'color' | 'background' | 'iconColor', label: string): React.JSX.Element => (
    <Field label={label}>
      <input type="color" value={key[field]} onChange={(e) => set({ [field]: e.target.value })} />
    </Field>
  )

  const surface = SURFACES.find((s) => s.cols === d.cols && s.rows === d.rows)
  const problem = layoutProblem({ ...d, name: 'x' })
  const footer = (
    <>
      {layout && (
        <button className="btn btn-danger" onClick={remove}>
          Delete
        </button>
      )}
      <span className="footer-spacer" />
      <button className="btn" onClick={onClose}>
        Cancel
      </button>
      <button className="btn" onClick={() => void exportWith(pictureFiles)}>
        Save &amp; export pictures…
      </button>
      <button className="btn" onClick={() => void exportWith((l) => companionFiles([l]))}>
        Save &amp; export for Companion…
      </button>
      <button className="btn btn-primary" type="submit" form="button-layout-form">
        Save
      </button>
    </>
  )

  return (
    <Modal
      title={layout ? 'Edit button page' : 'New button page'}
      onClose={onClose}
      footer={footer}
      controlRef={modal}
      tall
    >
      <div className="pattern-editor">
        <form id="button-layout-form" className="form-grid" onSubmit={save}>
          {error && <div className="banner banner-error span-2">{error}</div>}
          {note && (
            <div className="banner banner-info span-2" role="status">
              {note}
            </div>
          )}
          <Field label="Page name" className="span-2">
            <input value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
          </Field>
          <Field label="Surface" className="span-2">
            <select
              value={surface?.name ?? ''}
              onChange={(e) => {
                const s = SURFACES.find((x) => x.name === e.target.value)
                if (s) resize(s.cols, s.rows)
              }}
            >
              {!surface && <option value="">Custom</option>}
              {SURFACES.map((s) => (
                <option key={s.name} value={s.name}>
                  {s.name}: {s.cols} × {s.rows}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Columns">
            <input
              type="number"
              min={1}
              max={MAX_GRID}
              value={d.cols || ''}
              onChange={(e) => resize(Number(e.target.value), d.rows)}
            />
          </Field>
          <Field label="Rows">
            <input
              type="number"
              min={1}
              max={MAX_GRID}
              value={d.rows || ''}
              onChange={(e) => resize(d.cols, Number(e.target.value))}
            />
          </Field>

          <h3 className="span-2">{many ? `${selected.length} buttons` : 'Selected button'}</h3>
          <Field label="Does" className="span-2">
            <select
              value={key.kind}
              onChange={(e) => set({ kind: e.target.value as ButtonKey['kind'] })}
            >
              <option value="button">Normal button (add its actions in Companion)</option>
              <option value="pageup">Page up</option>
              <option value="pagenum">Page number</option>
              <option value="pagedown">Page down</option>
            </select>
          </Field>
          {key.kind === 'button' && (
            <>
              <Field label="Text" className="span-2">
                <textarea
                  rows={2}
                  value={many ? '' : key.text}
                  disabled={many}
                  placeholder={many ? 'Select one button to change its text' : ''}
                  onChange={(e) => set({ text: e.target.value })}
                />
              </Field>
              <Field label="Text size">
                <select value={key.size} onChange={(e) => set({ size: Number(e.target.value) })}>
                  {SIZES.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </Field>
              {color('color', 'Text color')}
              {color('background', 'Background')}
              {color('iconColor', 'Icon color')}
              <div className="check-color">
                <label className="checkbox-field">
                  <input
                    type="checkbox"
                    checked={!!key.strip}
                    onChange={(e) => set({ strip: e.target.checked ? '#008000' : undefined })}
                  />
                  Label strip
                </label>
                {key.strip && (
                  <input
                    type="color"
                    aria-label="Label strip color"
                    value={key.strip}
                    onChange={(e) => set({ strip: e.target.value })}
                  />
                )}
              </div>
              <div className="span-2" data-immediate>
                <Field label="Find an icon">
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    // Enter would save and close the window
                    onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
                  />
                </Field>
              </div>
              <div className="span-2 my-icons-head">
                <strong>Your icons</strong>
                <button type="button" className="btn" onClick={() => void chooseFolder()}>
                  {mine.folder ? 'Change folder…' : 'Choose folder…'}
                </button>
              </div>
              {foundMine.length > 0 && (
                <div className="icon-results my-icons span-2">
                  {foundMine.slice(0, MAX_RESULTS).map((f) => (
                    <PictureButton
                      key={`${mine.folder}/${f}`}
                      file={f}
                      onPick={(image) => set({ image, icon: '', fill: true })}
                    />
                  ))}
                </div>
              )}
              <p className="muted span-2 picker-note">
                {mine.error ||
                  (!mine.folder
                    ? 'Pick a folder of PNG, SVG, JPG or WebP pictures to use them here.'
                    : foundMine.length > MAX_RESULTS
                      ? `Showing ${MAX_RESULTS} of ${foundMine.length}. Type more to narrow it down.`
                      : foundMine.length === 0
                        ? 'None of your pictures match.'
                        : '')}
              </p>
              <strong className="span-2">Built-in icons</strong>
              <div className="icon-results span-2">
                {found.slice(0, MAX_RESULTS).map((n) => (
                  <button
                    key={n}
                    type="button"
                    title={iconLabel(n)}
                    aria-label={iconLabel(n)}
                    aria-pressed={key.icon === n}
                    onClick={() => set({ icon: n, image: null, fill: undefined })}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d={icons[n]} />
                    </svg>
                  </button>
                ))}
              </div>
              <p className="muted span-2 picker-note">
                {found.length > MAX_RESULTS
                  ? `Showing ${MAX_RESULTS} of ${found.length}. Type more to narrow it down.`
                  : found.length === 0 && search
                    ? 'No icon matches. Try another word.'
                    : ''}
              </p>
              {key.image && (
                <label className="checkbox-field span-2">
                  <input
                    type="checkbox"
                    checked={!!key.fill}
                    onChange={(e) => set({ fill: e.target.checked })}
                  />
                  Picture covers the whole button, with the text on top
                </label>
              )}
              <Field label="Or use one picture file" className="span-2">
                <input type="file" accept="image/*" onChange={(e) => void pickPicture(e)} />
              </Field>
            </>
          )}
          <div className="pattern-tools span-2">
            <button
              type="button"
              className="btn"
              disabled={!key.icon && !key.image}
              onClick={() => set({ icon: '', image: null, fill: undefined })}
            >
              Remove icon
            </button>
            <button type="button" className="btn" disabled={!used} onClick={() => setCopied(key)}>
              Copy
            </button>
            <button
              type="button"
              className="btn"
              disabled={!copied}
              onClick={() => copied && set(copied)}
            >
              Paste
            </button>
            <button type="button" className="btn" disabled={!used} onClick={clear}>
              Clear
            </button>
          </div>
        </form>

        <div className="keep-in-view">
          {problem ? (
            <p className="muted">{problem}</p>
          ) : (
            <div
              className="key-grid"
              style={{ gridTemplateColumns: `repeat(${d.cols}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: d.rows * d.cols }, (_, i) => {
                const row = Math.floor(i / d.cols)
                const col = i % d.cols
                const id = keyId(row, col)
                const k = d.keys[id]
                const name = !k
                  ? 'empty'
                  : k.kind === 'button'
                    ? k.text || (k.icon ? iconLabel(k.icon) : 'no text')
                    : k.kind
                return (
                  <button
                    key={id}
                    type="button"
                    className="deck-key"
                    aria-pressed={selected.includes(id)}
                    aria-label={`Row ${row + 1}, column ${col + 1}: ${name}`}
                    draggable={!!k}
                    onClick={(e) => select(id, e.shiftKey || e.metaKey || e.ctrlKey)}
                    onDragStart={() => {
                      dragged.current = id
                    }}
                    onDragEnd={() => {
                      dragged.current = null
                    }}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault()
                      drop(id)
                    }}
                  >
                    {k && <KeyFace value={k} />}
                  </button>
                )
              })}
            </div>
          )}
          <p className="muted">
            Click a button to change it, Shift-click to select more, drag to move or swap.
          </p>
          <p className="muted">
            Importing a page in Companion replaces the whole page you import it onto, including any
            actions already on it. Finish the look here first, or import onto a new page.
          </p>
        </div>
      </div>
    </Modal>
  )
}

export default ButtonLayoutModal
