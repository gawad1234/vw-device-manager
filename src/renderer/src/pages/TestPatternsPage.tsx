import { useCallback, useEffect, useState } from 'react'
import type { Device, TestPattern } from '../../../shared/types'
import { dataRoute, patternSize, powerRoute } from '../../../shared/test-pattern'
import PageHeader from '../components/PageHeader'
import TestPatternModal from '../components/TestPatternModal'
import { fileSafe } from '../lib/wallpaper'
import { loadLogos, renderTestPattern } from '../lib/testPattern'

/** Program › Test patterns: PNGs for LED walls (tiles, planned cable route, name) and projectors. */
function TestPatternsPage({ devices }: { devices: Device[] }): React.JSX.Element {
  const [patterns, setPatterns] = useState<TestPattern[]>([])
  const [edit, setEdit] = useState<TestPattern | 'new' | null>(null)
  const [note, setNote] = useState('')

  const load = useCallback((): void => {
    window.api.testPatterns.list().then(setPatterns)
  }, [])
  useEffect(load, [load])

  async function exportPngs(list: TestPattern[]): Promise<string> {
    try {
      const logos = await loadLogos()
      const used = new Set<string>()
      const files = list.map((p) => {
        const { width, height } = patternSize(p)
        const base = `${fileSafe(p.name)}_${width}x${height}`
        let name = base
        for (let n = 2; used.has(name.toLowerCase()); n++) name = `${base}_${n}`
        used.add(name.toLowerCase())
        return { name: `${name}.png`, data: renderTestPattern(p, logos) }
      })
      const n = await window.api.wallpapers.save(files)
      return n < 0 ? '' : `Saved ${n} test pattern${n === 1 ? '' : 's'} to the chosen folder.`
    } catch (e) {
      return `Couldn’t export: ${e instanceof Error ? e.message : String(e)}`
    }
  }

  return (
    <div className="page">
      <PageHeader
        title="Test patterns"
        count={patterns.length}
        description="Images and scan-line videos at the exact pixel size of an LED wall or projector, to play from your media server. Walls show every tile’s border, the wall’s name and the planned data and power runs, seen from the front."
        secondary={
          <button
            className="btn"
            disabled={!patterns.length}
            onClick={() => void exportPngs(patterns).then(setNote)}
          >
            Export all PNGs…
          </button>
        }
        primary={{ label: '+ Add pattern', onClick: () => setEdit('new') }}
      />
      {note && (
        <p className="muted section-gap" role="status">
          {note}
        </p>
      )}
      <table className="table">
        <thead>
          <tr>
            <th>Name</th>
            <th>For</th>
            <th>Pixels</th>
            <th>Tiles</th>
            <th>Data runs</th>
            <th>Power runs</th>
          </tr>
        </thead>
        <tbody>
          {patterns.length === 0 && (
            <tr>
              <td colSpan={6} className="empty-cell">
                No test patterns yet. Add one for each LED wall or projector.
              </td>
            </tr>
          )}
          {patterns.map((p) => {
            const { width, height } = patternSize(p)
            const wall = p.kind === 'wall'
            return (
              <tr key={p.id} className="clickable" tabIndex={0} onClick={() => setEdit(p)}>
                <td>{p.name}</td>
                <td>{wall ? 'LED wall' : 'Projector'}</td>
                <td className="mono">
                  {width} × {height}
                </td>
                <td className="mono">{wall ? `${p.cols} × ${p.rows}` : ''}</td>
                <td className="mono">{wall ? dataRoute(p).length : ''}</td>
                <td className="mono">{wall ? powerRoute(p).length : ''}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {edit && (
        <TestPatternModal
          pattern={edit === 'new' ? null : edit}
          projectorNames={devices.filter((d) => d.projector).map((d) => d.name)}
          onClose={() => setEdit(null)}
          onSaved={load}
          onExport={(p) => exportPngs([p])}
        />
      )}
    </div>
  )
}

export default TestPatternsPage
