import { useEffect, useRef, useState } from 'react'
import type { TestPattern, TestPatternInput, WallTile } from '../../../shared/types'
import {
  addTile,
  dataRoute,
  NEW_PATTERN,
  patternProblem,
  patternSize,
  powerRoute,
  undoTile,
  videoProblem,
  type Drawing
} from '../../../shared/test-pattern'
import {
  drawPreview,
  drawScanLines,
  loadLogos,
  renderTestVideo,
  type Logos
} from '../lib/testPattern'
import { fileSafe } from '../lib/wallpaper'
import Field from './Field'
import Modal, { type ModalControl } from './Modal'

type NumberKey =
  'width' | 'height' | 'cols' | 'rows' | 'tileWidth' | 'tileHeight' | 'tilesPerPort' | 'loopSeconds'

/** the hand-drawn runs a press on the wall adds to */
type Tool = 'dataRuns' | 'powerRuns'

interface Props {
  pattern: TestPattern | null
  /** names of the show's projectors, offered while typing a projector's name */
  projectorNames: string[]
  onClose: () => void
  onSaved: () => void
  /** save the PNG; resolves to what to tell the user */
  onExport: (p: TestPattern) => Promise<string>
}

/** Edit one LED wall or projector test pattern, with a live preview. */
function TestPatternModal({
  pattern,
  projectorNames,
  onClose,
  onSaved,
  onExport
}: Props): React.JSX.Element {
  // one state, so quick drags never add a tile to an outdated run
  const [{ d, active }, setState] = useState<{ d: TestPatternInput; active: number }>({
    d: pattern ?? NEW_PATTERN,
    active: 0
  })
  const [tool, setTool] = useState<Tool | null>(null)
  const [logos, setLogos] = useState<Logos>({ show: null, company: null })
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  /** how far the video is, 0–1; null when none is being made */
  const [progress, setProgress] = useState<number | null>(null)
  const savedId = useRef<number | null>(pattern?.id ?? null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const modal = useRef<ModalControl>(null)
  const wall = d.kind === 'wall'
  // an unnamed pattern still previews
  const problem = patternProblem({ ...d, name: d.name.trim() || 'Name' })

  useEffect(() => {
    void loadLogos().then(setLogos)
  }, [])
  useEffect(() => {
    if (!canvas.current || problem) return undefined
    // while drawing, nothing may cover the tiles
    const shown = tool
      ? {
          ...d,
          showName: false,
          showShowLogo: false,
          showCompanyLogo: false,
          showRoute: d.showRoute || tool === 'dataRuns',
          showPower: d.showPower || tool === 'powerRuns'
        }
      : d
    const view = canvas.current
    drawPreview(view, shown, logos, 1800, 1200)
    const ctx = view.getContext('2d')
    if (tool || !ctx || videoProblem(d)) return
    // the scan lines move in the preview at the video's speed
    const still = document.createElement('canvas')
    still.width = view.width
    still.height = view.height
    still.getContext('2d')?.drawImage(view, 0, 0)
    const { width, height } = patternSize(d)
    let raf = requestAnimationFrame(function step(now) {
      ctx.drawImage(still, 0, 0, width, height)
      drawScanLines(ctx, d, (now / 1000 / d.loopSeconds) % 1)
      raf = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(raf)
  }, [d, problem, tool, logos])

  const set = (patch: Partial<TestPatternInput>): void =>
    setState((s) => ({ ...s, d: { ...s.d, ...patch } }))

  function pickTool(next: Tool | null): void {
    setTool(next)
    if (!next) return
    if (next === 'dataRuns' && !d.dataByHand) modal.current?.markDirty()
    setState((s) => ({
      d: next === 'dataRuns' ? { ...s.d, dataByHand: true } : s.d,
      active: s.d[next].length
    }))
  }

  function edit(change: (drawing: Drawing) => Drawing): void {
    if (!tool) return
    modal.current?.markDirty()
    setState((s) => {
      const { runs, active } = change({ runs: s.d[tool], active: s.active })
      return { d: { ...s.d, [tool]: runs }, active }
    })
  }

  function tileAt(e: { clientX: number; clientY: number }): WallTile | null {
    const box = canvas.current?.getBoundingClientRect()
    if (!box) return null
    const col = Math.floor(((e.clientX - box.left) / box.width) * d.cols)
    const row = Math.floor(((e.clientY - box.top) / box.height) * d.rows)
    return col >= 0 && row >= 0 && col < d.cols && row < d.rows ? { col, row } : null
  }

  function onPointerDown(e: React.PointerEvent): void {
    const tile = tileAt(e)
    if (!tool || e.button !== 0 || !tile) return
    canvas.current?.setPointerCapture(e.pointerId)
    edit((drawing) => addTile(drawing, tile, true))
  }

  function onPointerMove(e: React.PointerEvent): void {
    if (!tool || !(e.buttons & 1)) return
    // every point the pointer passed, so a quick drag skips no tiles
    const passed = e.nativeEvent.getCoalescedEvents()
    const tiles = (passed.length ? passed : [e.nativeEvent]).map(tileAt)
    edit((drawing) => tiles.reduce((acc, t) => (t ? addTile(acc, t, false) : acc), drawing))
  }

  async function persist(): Promise<TestPattern | null> {
    const bad = patternProblem(d)
    setError(bad ?? '')
    if (bad) return null
    const saved = await window.api.testPatterns.save(savedId.current, d)
    savedId.current = saved.id // "Save & export" keeps the window open; the next save updates this one
    modal.current?.markClean()
    onSaved()
    return saved
  }

  async function save(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    if (await persist()) onClose()
  }

  // Saves first so the image matches what's stored.
  async function exportPng(): Promise<void> {
    const saved = await persist()
    if (saved) setNote(await onExport(saved))
  }

  async function exportVideo(): Promise<void> {
    const bad = patternProblem(d) ?? videoProblem(d)
    setError(bad ?? '')
    if (bad) return
    setNote('')
    setProgress(0)
    try {
      const saved = await persist()
      if (!saved) return
      const { data, codec } = await renderTestVideo(saved, logos, setProgress)
      const { width, height } = patternSize(saved)
      const name = `${fileSafe(saved.name)}_${width}x${height}_scan.mp4`
      const n = await window.api.wallpapers.save([{ name, data }])
      if (n > 0) setNote(`Saved ${name} (${codec}, 60 fps) to the chosen folder.`)
    } catch (e) {
      setError(`Couldn’t make the video: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setProgress(null)
    }
  }

  async function remove(): Promise<void> {
    if (!pattern || !window.confirm(`Delete the test pattern "${pattern.name}"?`)) return
    await window.api.testPatterns.remove(pattern.id)
    onSaved()
    onClose()
  }

  const number = (key: NumberKey, label: string, hint?: string): React.JSX.Element => (
    <Field label={label} hint={hint}>
      <input
        type="number"
        min={1}
        value={d[key] || ''}
        onChange={(e) => set({ [key]: Number(e.target.value) })}
      />
    </Field>
  )
  const check = (
    key:
      | 'snake'
      | 'showRoute'
      | 'showPower'
      | 'showTileLabels'
      | 'showName'
      | 'showShowLogo'
      | 'showCompanyLogo'
      | 'scanHorizontal'
      | 'scanVertical',
    label: string
  ): React.JSX.Element => (
    <label className="checkbox-field">
      <input type="checkbox" checked={d[key]} onChange={(e) => set({ [key]: e.target.checked })} />
      {label}
    </label>
  )

  const { width, height } = patternSize(d)
  const data = wall && !problem ? dataRoute(d) : []
  const power = wall && !problem ? powerRoute(d) : []
  const longest = Math.max(0, ...data.map((run) => run.length))
  const without = (runs: WallTile[][]): number => d.cols * d.rows - runs.flat().length
  const runWord = tool === 'powerRuns' ? 'power' : 'data'
  const footer = (
    <>
      {pattern && (
        <button className="btn btn-danger" onClick={remove}>
          Delete
        </button>
      )}
      <span className="footer-spacer" />
      <button className="btn" onClick={onClose}>
        Cancel
      </button>
      <button className="btn" onClick={exportVideo} disabled={progress != null}>
        {progress == null ? 'Save & export video…' : `Making video… ${Math.round(progress * 100)}%`}
      </button>
      <button className="btn" onClick={exportPng} disabled={progress != null}>
        Save &amp; export PNG…
      </button>
      <button className="btn btn-primary" type="submit" form="pattern-form">
        Save
      </button>
    </>
  )

  return (
    <Modal
      title={pattern ? 'Edit test pattern' : 'New test pattern'}
      onClose={onClose}
      footer={footer}
      controlRef={modal}
      tall
    >
      <div className="pattern-editor">
        <form id="pattern-form" className="form-grid" onSubmit={save}>
          {error && <div className="banner banner-error span-2">{error}</div>}
          {note && (
            <div className="banner banner-info span-2" role="status">
              {note}
            </div>
          )}
          <Field label="For">
            <select
              value={d.kind}
              onChange={(e) => set({ kind: e.target.value as TestPatternInput['kind'] })}
            >
              <option value="wall">LED wall</option>
              <option value="projector">Projector</option>
            </select>
          </Field>
          <Field label={wall ? 'Wall name' : 'Projector name'}>
            <input
              value={d.name}
              list={wall ? undefined : 'pattern-projectors'}
              onChange={(e) => set({ name: e.target.value })}
            />
          </Field>
          <datalist id="pattern-projectors">
            {projectorNames.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
          {wall ? (
            <>
              {number('cols', 'Tiles across')}
              {number('rows', 'Tiles down')}
              {number('tileWidth', 'Tile width (px)', 'From the tile’s spec sheet')}
              {number('tileHeight', 'Tile height (px)')}
              <Field label="Data route" className="span-2">
                <select
                  value={d.dataByHand ? 'hand' : 'auto'}
                  onChange={(e) => {
                    if (e.target.value === 'hand') return pickTool('dataRuns')
                    set({ dataByHand: false })
                    if (tool === 'dataRuns') setTool(null)
                  }}
                >
                  <option value="auto">Worked out from the settings below</option>
                  <option value="hand">Drawn by hand</option>
                </select>
              </Field>
              {!d.dataByHand && (
                <>
                  <Field label="Data starts at" hint="Looking at the front of the wall">
                    <select
                      value={d.start}
                      onChange={(e) => set({ start: e.target.value as TestPatternInput['start'] })}
                    >
                      <option value="bottom-left">Bottom left</option>
                      <option value="bottom-right">Bottom right</option>
                      <option value="top-left">Top left</option>
                      <option value="top-right">Top right</option>
                    </select>
                  </Field>
                  <Field label="Cable runs along">
                    <select
                      value={d.direction}
                      onChange={(e) =>
                        set({ direction: e.target.value as TestPatternInput['direction'] })
                      }
                    >
                      <option value="columns">Columns (up and down)</option>
                      <option value="rows">Rows (side to side)</option>
                    </select>
                  </Field>
                  {number('tilesPerPort', 'Tiles per port')}
                  {check('snake', 'Snake back and forth')}
                </>
              )}
            </>
          ) : (
            <>
              {number('width', 'Width (px)', 'The resolution you send to the projector')}
              {number('height', 'Height (px)')}
            </>
          )}
          <div className="span-2 pattern-layers">
            {check('showName', 'Name')}
            {wall && check('showTileLabels', 'Tile numbers')}
            {wall && check('showRoute', 'Data runs')}
            {wall && check('showPower', 'Power runs')}
            {check('showShowLogo', 'Show logo')}
            {check('showCompanyLogo', 'Company logo')}
          </div>
          <div className="span-2 pattern-layers">
            {check('scanHorizontal', 'Horizontal scan line')}
            {check('scanVertical', 'Vertical scan line')}
          </div>
          {(d.scanHorizontal || d.scanVertical) &&
            number('loopSeconds', 'Video length (seconds)', 'One full pass, then it loops')}
          {(!logos.show || !logos.company) && (
            <p className="muted span-2">
              No{' '}
              {[!logos.show && 'show logo', !logos.company && 'company logo']
                .filter(Boolean)
                .join(' or ')}{' '}
              yet. Add it in Settings.
            </p>
          )}
        </form>
        <div>
          {problem ? (
            <p className="muted">{problem}</p>
          ) : (
            <>
              {wall && (
                <div className="pattern-tools">
                  <button
                    type="button"
                    className="btn btn-small"
                    aria-pressed={tool === 'dataRuns'}
                    onClick={() => pickTool(tool === 'dataRuns' ? null : 'dataRuns')}
                  >
                    Draw data runs
                  </button>
                  <button
                    type="button"
                    className="btn btn-small"
                    aria-pressed={tool === 'powerRuns'}
                    onClick={() => pickTool(tool === 'powerRuns' ? null : 'powerRuns')}
                  >
                    Draw power runs
                  </button>
                  {tool && (
                    <>
                      <span className="footer-spacer" />
                      <button
                        type="button"
                        className="btn btn-small"
                        disabled={active >= d[tool].length}
                        onClick={() => edit((s) => ({ ...s, active: s.runs.length }))}
                      >
                        New run
                      </button>
                      <button
                        type="button"
                        className="btn btn-small"
                        disabled={!d[tool].length}
                        onClick={() => edit(undoTile)}
                      >
                        Undo tile
                      </button>
                      <button
                        type="button"
                        className="btn btn-small btn-danger"
                        disabled={!d[tool].length}
                        onClick={() => {
                          if (window.confirm(`Clear every ${runWord} run on this wall?`))
                            edit(() => ({ runs: [], active: 0 }))
                        }}
                      >
                        Clear
                      </button>
                    </>
                  )}
                </div>
              )}
              {tool && (
                <p className="muted" role="status">
                  {active < d[tool].length
                    ? `Drawing ${runWord} run ${active + 1}.`
                    : `The next tile starts ${runWord} run ${d[tool].length + 1}.`}{' '}
                  Click or drag across the tiles in cable order, seen from the front. Click a
                  run&rsquo;s last tile to carry on with it.
                </p>
              )}
              <canvas
                ref={canvas}
                className={`pattern-preview${tool ? ' is-drawing' : ''}`}
                aria-label="Test pattern preview"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
              />
              <p className="muted">
                {width} × {height} px
                {wall &&
                  ` · ${data.length} data run(s), the longest ${longest} tiles (${(longest * d.tileWidth * d.tileHeight).toLocaleString()} px; check it against your processor’s limit)`}
                {power.length > 0 && ` · ${power.length} power run(s)`}
              </p>
              {d.dataByHand && without(data) > 0 && (
                <p className="muted">{without(data)} tile(s) have no data run yet.</p>
              )}
              {power.length > 0 && without(power) > 0 && (
                <p className="muted">{without(power)} tile(s) have no power run yet.</p>
              )}
            </>
          )}
        </div>
      </div>
    </Modal>
  )
}

export default TestPatternModal
