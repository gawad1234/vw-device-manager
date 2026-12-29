import { useEffect, useMemo, useState } from 'react'
import type { Device } from '../../../shared/types'
import {
  COMPANION_MODULES,
  connectionLabels,
  planSend,
  suggestModule,
  type CompanionConnection
} from '../../../shared/companion-connections'
import { mainRoute } from '../../../shared/ip-utils'
import Field from './Field'
import Modal from './Modal'

const message = (e: unknown): string => (e instanceof Error ? e.message : String(e))

/** Creates Bitfocus Companion connections from the show's devices, IPs filled in. */
function CompanionConnectionsModal({ onClose }: { onClose: () => void }): React.JSX.Element {
  const [address, setAddress] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [hasKey, setHasKey] = useState(false)
  const [devices, setDevices] = useState<Device[]>([])
  /** what Companion has now; null = not checked yet */
  const [existing, setExisting] = useState<CompanionConnection[] | null>(null)
  const [modules, setModules] = useState<Record<number, string>>({})
  const [ticks, setTicks] = useState<Record<number, boolean>>({})
  const [results, setResults] = useState<Record<number, string>>({})
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    window.api.companion.getSettings().then((s) => {
      setAddress(s.address)
      setHasKey(s.hasKey)
    })
    window.api.devices.list().then(setDevices, (e) => setError(message(e)))
  }, [])

  const rows = useMemo(() => {
    const withIp = devices
      .map((d) => ({ d, ip: mainRoute(d, []).ip }))
      .filter((r) => r.ip)
      .sort((a, b) => a.d.name.localeCompare(b.d.name))
    const labels = connectionLabels(withIp.map((r) => r.d.name))
    return withIp.map(({ d, ip }, i) => {
      const label = labels[i]
      const found = existing?.find((c) => c.label === label)?.moduleId
      const moduleId =
        modules[d.id] ?? (COMPANION_MODULES.some((m) => m.id === found) ? found! : suggestModule(d))
      const plan = planSend(existing ?? [], label, moduleId, ip)
      const module = COMPANION_MODULES.find((m) => m.id === moduleId)
      return { d, ip, label, module, plan, ticked: plan.can && (ticks[d.id] ?? plan.suggested) }
    })
  }, [devices, existing, modules, ticks])
  const chosen = rows.filter((r) => r.ticked)

  async function check(e?: React.FormEvent): Promise<void> {
    e?.preventDefault()
    if (busy) return
    setBusy('Checking…')
    setError('')
    setResults({})
    try {
      setExisting(await window.api.companion.check(address, apiKey))
      setHasKey(true)
      setApiKey('')
    } catch (err) {
      setExisting(null)
      setError(message(err))
    } finally {
      setBusy('')
    }
  }

  async function send(): Promise<void> {
    setBusy('Sending…')
    setError('')
    const done: Record<number, string> = {}
    await Promise.all(
      chosen.map(async ({ d, ip, label, module, plan }) => {
        try {
          await window.api.companion.send({
            id: plan.id,
            label,
            moduleId: module!.id,
            field: module!.field,
            ip
          })
          done[d.id] = `Sent. ${module!.todo ?? ''}`
        } catch (err) {
          done[d.id] = `Not finished: ${message(err)}`
        }
        setResults({ ...done })
      })
    )
    setTicks({})
    try {
      setExisting(await window.api.companion.check(address, ''))
    } catch (err) {
      setExisting(null)
      setError(message(err))
    }
    setBusy('')
  }

  return (
    <Modal
      title="Send devices to Companion"
      onClose={onClose}
      trackChanges={false}
      tall
      footer={
        <>
          <span className="footer-spacer" />
          <button type="button" className="btn" onClick={onClose}>
            Close
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!!busy || !existing || !chosen.length}
            onClick={() => void send()}
          >
            {busy || `Send ${chosen.length} device${chosen.length === 1 ? '' : 's'}`}
          </button>
        </>
      }
    >
      <form className="form-grid" onSubmit={(e) => void check(e)}>
        <p className="muted span-2">
          Creates a connection in Companion for each ticked device, with its IP filled in. Needs
          Companion 5.1 or newer. In Companion, open Settings › Protocols › REST API, turn it on and
          add a key with the connections and write permissions.
        </p>
        {error && (
          <div className="banner banner-error span-2" role="alert">
            {error}
          </div>
        )}
        <Field label="Companion address">
          <input
            className="mono"
            value={address}
            placeholder="192.168.1.20:8000"
            onChange={(e) => {
              setAddress(e.target.value)
              setExisting(null)
            }}
          />
        </Field>
        <Field label="API key" hint="Kept on this computer only">
          <input
            type="password"
            autoComplete="off"
            value={apiKey}
            placeholder={hasKey ? 'Saved. Paste a new one to replace it' : ''}
            onChange={(e) => {
              setApiKey(e.target.value)
              setExisting(null)
            }}
          />
        </Field>
        <div className="span-2">
          <button type="submit" className="btn" disabled={!!busy}>
            Check Companion
          </button>
        </div>
      </form>
      <table className="table section-gap">
        <thead>
          <tr>
            <th>Send</th>
            <th>Device</th>
            <th>IP</th>
            <th>Companion module</th>
            <th>In Companion</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={5} className="empty-cell">
                No devices with an IP address yet.
              </td>
            </tr>
          )}
          {rows.map(({ d, ip, module, plan, ticked }) => (
            <tr key={d.id}>
              <td>
                <input
                  type="checkbox"
                  aria-label={`Send ${d.name}`}
                  checked={!!existing && ticked}
                  disabled={!!busy || !existing || !plan.can}
                  onChange={(e) => setTicks({ ...ticks, [d.id]: e.target.checked })}
                />
              </td>
              <td>{d.name}</td>
              <td className="mono">{ip}</td>
              <td>
                <select
                  aria-label={`Companion module for ${d.name}`}
                  value={module?.id ?? ''}
                  disabled={!!busy}
                  onChange={(e) => setModules({ ...modules, [d.id]: e.target.value })}
                >
                  <option value="">None</option>
                  {COMPANION_MODULES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </td>
              <td>{results[d.id] ?? (existing || !module ? plan.text : 'Not checked yet')}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length < devices.length && (
        <p className="muted section-gap">
          {devices.length - rows.length === 1
            ? '1 device without an IP address isn’t listed.'
            : `${devices.length - rows.length} devices without an IP address aren’t listed.`}
        </p>
      )}
    </Modal>
  )
}

export default CompanionConnectionsModal
