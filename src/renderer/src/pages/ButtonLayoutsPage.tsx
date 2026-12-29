import { useCallback, useEffect, useState } from 'react'
import type { ButtonLayout, ImageFile } from '../../../shared/types'
import { usedKeys } from '../../../shared/button-layout'
import ButtonLayoutModal from '../components/ButtonLayoutModal'
import CompanionConnectionsModal from '../components/CompanionConnectionsModal'
import PageHeader from '../components/PageHeader'
import { companionFiles } from '../lib/buttonArt'

/** Program › Button layouts: pages of Stream Deck buttons for Bitfocus Companion. */
function ButtonLayoutsPage(): React.JSX.Element {
  const [layouts, setLayouts] = useState<ButtonLayout[]>([])
  const [edit, setEdit] = useState<ButtonLayout | 'new' | null>(null)
  const [connections, setConnections] = useState(false)
  const [note, setNote] = useState('')

  const load = useCallback((): void => {
    window.api.buttonLayouts.list().then(setLayouts)
  }, [])
  useEffect(load, [load])

  async function saveFiles(make: () => Promise<ImageFile[]>): Promise<string> {
    try {
      const files = await make()
      if (!files.length) return 'There are no buttons on this page to export yet.'
      const n = await window.api.wallpapers.save(files)
      return n < 0 ? '' : `Saved ${n} file${n === 1 ? '' : 's'} to the chosen folder.`
    } catch (e) {
      return `Couldn’t export: ${e instanceof Error ? e.message : String(e)}`
    }
  }

  return (
    <div className="page">
      <PageHeader
        title="Button layouts"
        count={layouts.length}
        description="Design Stream Deck pages here, then import them into Bitfocus Companion 4.0 or newer. Bitfocus Buttons can’t import pages, so export pictures for it instead."
        overflow={[
          {
            label: 'Send devices to Companion…',
            title:
              'Create Companion connections from this show’s devices, with their IPs filled in',
            onClick: () => setConnections(true)
          }
        ]}
        secondary={
          <button
            className="btn"
            disabled={!layouts.length}
            onClick={() => void saveFiles(() => companionFiles(layouts)).then(setNote)}
          >
            Export all for Companion…
          </button>
        }
        primary={{ label: '+ Add page', onClick: () => setEdit('new') }}
      />
      {note && (
        <p className="muted section-gap" role="status">
          {note}
        </p>
      )}
      <table className="table">
        <thead>
          <tr>
            <th>Page</th>
            <th>Grid</th>
            <th>Buttons</th>
          </tr>
        </thead>
        <tbody>
          {layouts.length === 0 && (
            <tr>
              <td colSpan={3} className="empty-cell">
                No pages yet. Add one for each page of your Stream Deck.
              </td>
            </tr>
          )}
          {layouts.map((l) => (
            <tr
              key={l.id}
              className="clickable"
              tabIndex={0}
              onClick={() => setEdit(l)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') setEdit(l)
              }}
            >
              <td>{l.name}</td>
              <td className="mono">
                {l.cols} × {l.rows}
              </td>
              <td className="mono">{usedKeys(l).length}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {connections && <CompanionConnectionsModal onClose={() => setConnections(false)} />}
      {edit && (
        <ButtonLayoutModal
          layout={edit === 'new' ? null : edit}
          onClose={() => setEdit(null)}
          onSaved={load}
          onExport={saveFiles}
        />
      )}
    </div>
  )
}

export default ButtonLayoutsPage
