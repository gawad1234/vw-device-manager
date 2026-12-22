import { useEffect, useRef, useState } from 'react'
import type { TestPattern, TestPatternInput } from '../../../shared/types'
import { NEW_PATTERN, patternProblem, patternSize, wallRoute } from '../../../shared/test-pattern'
import { drawPreview } from '../lib/testPattern'
import Field from './Field'
import Modal, { type ModalControl } from './Modal'

type NumberKey = 'width' | 'height' | 'cols' | 'rows' | 'tileWidth' | 'tileHeight' | 'tilesPerPort'

interface Props {
  pattern: TestPattern | null
  /** names of the show's projectors, offered while typing a projector's name */
  projectorNames: string[]
  onClose: () => void
  onSaved: () => void
  onExport: (p: TestPattern) => Promise<void>
}

/** Edit one LED wall or projector test pattern, with a live preview. */
function TestPatternModal({
  pattern,
  projectorNames,
  onClose,
  onSaved,
  onExport
}: Props): React.JSX.Element {
  const [d, setD] = useState<TestPatternInput>(pattern ?? NEW_PATTERN)
  const [error, setError] = useState('')
  const savedId = useRef<number | null>(pattern?.id ?? null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const modal = useRef<ModalControl>(null)
  const wall = d.kind === 'wall'
  // an unnamed pattern still previews
  const problem = patternProblem({ ...d, name: d.name.trim() || 'Name' })

  useEffect(() => {
    if (canvas.current && !problem) drawPreview(canvas.current, d, 1400, 800)
  }, [d, problem])

  const set = (patch: Partial<TestPatternInput>): void => setD({ ...d, ...patch })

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
    if (saved) await onExport(saved)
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
    key: 'snake' | 'showRoute' | 'showTileLabels' | 'showName',
    label: string
  ): React.JSX.Element => (
    <label className="checkbox-field">
      <input type="checkbox" checked={d[key]} onChange={(e) => set({ [key]: e.target.checked })} />
      {label}
    </label>
  )

  const { width, height } = patternSize(d)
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
      <button className="btn" onClick={exportPng}>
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
      wide
    >
      <form id="pattern-form" className="form-grid" onSubmit={save}>
        {error && <div className="banner banner-error span-2">{error}</div>}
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
            {number(
              'tilesPerPort',
              'Tiles per port',
              problem
                ? undefined
                : `${(d.tilesPerPort * d.tileWidth * d.tileHeight).toLocaleString()} px on a full port. Check it against your processor’s limit.`
            )}
            {check('snake', 'Snake back and forth')}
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
          {wall && check('showRoute', 'Cable route')}
        </div>
      </form>
      {problem ? (
        <p className="muted">{problem}</p>
      ) : (
        <>
          <canvas ref={canvas} className="pattern-preview" aria-label="Test pattern preview" />
          <p className="muted">
            {width} × {height} px
            {wall && ` · ${wallRoute(d).length} port(s)`}
          </p>
        </>
      )}
    </Modal>
  )
}

export default TestPatternModal
