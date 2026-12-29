import { useCallback, useEffect, useRef, useState } from 'react'
import type { Device, DeviceInput, DeviceWarning, RowSaver, Subnet } from '../../../shared/types'
import Modal, { ModalDismiss, type ModalControl } from './Modal'
import Field, { withFix } from './Field'
import PortsSection from './PortsSection'
import DeviceConnections from './DeviceConnections'
import CategoryInput from './CategoryInput'
import SwitchConsoleModal from './SwitchConsoleModal'

const EMPTY_FORM: DeviceInput = {
  name: '',
  deviceType: null,
  macAddress: null,
  location: null,
  notes: null,
  category: null,
  isSwitch: false,
  managementIp: null,
  oobIp: null
}

function toForm(d: Device): DeviceInput {
  return {
    name: d.name,
    deviceType: d.deviceType,
    macAddress: d.macAddress,
    location: d.location,
    notes: d.notes,
    category: d.category,
    isSwitch: d.isSwitch,
    managementIp: d.managementIp,
    oobIp: d.oobIp
  }
}

interface Props {
  /** the device being edited, or null to create a new one */
  device: Device | null
  subnets: Subnet[]
  /** shared device-category names for the Category dropdown */
  categories: string[]
  onClose: () => void
  onChanged: () => void
  /** after a create, hand the new id back so the parent re-opens it in edit mode */
  onCreated: (id: number) => void
}

function DeviceModal({
  device,
  subnets,
  categories,
  onClose,
  onChanged,
  onCreated
}: Props): React.JSX.Element {
  const [form, setForm] = useState<DeviceInput>(device ? toForm(device) : EMPTY_FORM)
  /** errors that aren't about one field (save failed, a port didn't save) */
  const [error, setError] = useState<string | null>(null)
  const [nameError, setNameError] = useState<string | null>(null)
  /** a switch-IP conflict from the main process, shown under the field it names */
  const [ipError, setIpError] = useState<{ field: 'mgmt' | 'oob'; message: string } | null>(null)
  const modal = useRef<ModalControl>(null)
  const [usb, setUsb] = useState(false)
  const [warnings, setWarnings] = useState<DeviceWarning[]>([])
  const [saving, setSaving] = useState(false)
  const [tab, setTab] = useState<'details' | 'ports' | 'connections'>('details')

  // Port rows register their save here so "Save changes" flushes them too.
  const saversRef = useRef(new Set<RowSaver>())
  const registerSaver = useCallback((fn: RowSaver) => {
    saversRef.current.add(fn)
    return () => {
      saversRef.current.delete(fn)
    }
  }, [])

  // The device as this window loaded it.
  const opened = useRef(device)

  // Re-seed the form only when a different device is opened — NOT on every
  // ports refresh (which re-renders with the same id and would wipe edits).
  useEffect(() => {
    setForm(device ? toForm(device) : EMPTY_FORM)
    opened.current = device
    setError(null)
    setNameError(null)
    setIpError(null)
    setWarnings([])
  }, [device?.id])

  async function save(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    setError(null)
    setIpError(null)
    if (!form.name.trim()) {
      setNameError('Give the device a name, e.g. STAGE-CAM-01.')
      setTab('details')
      return
    }
    setNameError(null)
    setSaving(true)
    try {
      // Type and location belong to the drawing and a sync may have moved them
      // while this was open: keep the current values unless edited here.
      const input = device
        ? {
            ...form,
            deviceType:
              form.deviceType === opened.current?.deviceType ? device.deviceType : form.deviceType,
            location: form.location === opened.current?.location ? device.location : form.location
          }
        : form
      const result = device
        ? await window.api.devices.update(device.id, input)
        : await window.api.devices.create(input)
      if (result.error) {
        // Switch-IP conflicts name their field: show them there.
        const msg = withFix(result.error)
        if (/^Management IP and Out-of-band IP/.test(result.error))
          setIpError({ field: 'oob', message: msg })
        else if (/^Management IP/.test(result.error)) setIpError({ field: 'mgmt', message: msg })
        else if (/^Out-of-band IP/.test(result.error)) setIpError({ field: 'oob', message: msg })
        else setError(`Couldn’t save the device: ${result.error}`)
        setWarnings([])
        setTab('details')
        return
      }
      // Flush the ports sub-section so "Save changes" saves everything, not just
      // the device fields. Keep the first port error (if any) to surface it.
      let childError: string | undefined
      for (const saver of saversRef.current) {
        const r = await saver()
        if (!r.ok && !childError) childError = r.error
      }
      // The failing port shows its own error in its row; point there.
      if (childError) {
        modal.current?.markClean('') // the device's own fields did save
        setError(
          'The device saved, but a port didn’t — fix the port marked on the Ports tab, then save again.'
        )
        setTab('ports')
      } else {
        setError(null)
        modal.current?.markClean()
      }
      setWarnings(result.warnings)
      onChanged()
      if (!device && result.device) {
        // New device: reopen in edit mode so ports can be added.
        onCreated(result.device.id)
      } else if (device && !childError && result.warnings.length === 0) {
        // Editing an existing device saved cleanly — close the window. (If a port
        // failed or there are advisory warnings, stay open so they're seen.)
        onClose()
      }
    } catch (e) {
      setError(`Couldn’t save the device: ${(e as Error).message}`)
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(): Promise<void> {
    if (!device) return
    if (!window.confirm(`Delete device "${device.name}" and its ports?`)) return
    await window.api.devices.remove(device.id)
    onChanged()
    onClose()
  }

  const title = (
    <>
      {device ? device.name : 'New device'}
      {device?.isSwitch && <span className="badge">switch</span>}
      {device?.projector && <span className="badge">projector</span>}
    </>
  )

  const footer = (
    <>
      {device && (
        <button type="button" className="btn btn-danger" onClick={handleDelete}>
          Delete…
        </button>
      )}
      {device?.isSwitch && (
        <button
          type="button"
          className="btn"
          disabled={saving}
          title="Type this switch's generated config into it through its USB console"
          onClick={() => {
            // The config is built from the saved device, not this form.
            // type/location belong to the drawing and may change under an untouched form
            const mine = (f: DeviceInput): string =>
              JSON.stringify({ ...f, deviceType: null, location: null })
            if (mine(form) !== mine(toForm(device))) {
              setError('Save the device first: the switch is programmed from its saved details.')
            } else setUsb(true)
          }}
        >
          Program over USB…
        </button>
      )}
      <span className="footer-spacer" />
      <ModalDismiss />
      <button className="btn btn-primary" type="submit" form="device-form" disabled={saving}>
        {saving ? 'Saving…' : device ? 'Save device' : 'Create device'}
      </button>
    </>
  )

  return (
    <Modal title={title} onClose={onClose} footer={footer} controlRef={modal}>
      {error && <div className="banner banner-error">{error}</div>}
      {warnings.map((w, i) => (
        <div className="banner banner-warning" key={i}>
          {w.message}
        </div>
      ))}
      {device && (
        <nav className="subtabs">
          {(
            [
              ['details', 'Details'],
              ['ports', `Ports (${device.ports.length})`],
              ['connections', 'Connections']
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`tab ${tab === key ? 'active' : ''}`}
              onClick={() => setTab(key)}
            >
              {label}
            </button>
          ))}
        </nav>
      )}
      {/* Inactive tabs stay mounted (just hidden) so unsaved port edits survive a
          tab switch and "Save changes" still flushes them. */}
      {/* min height: the window keeps its size when switching tabs */}
      <div style={{ minHeight: device ? 420 : undefined }}>
        <form id="device-form" className="form-grid" onSubmit={save} hidden={tab !== 'details'}>
          <Field label="Name" error={nameError}>
            <input
              value={form.name}
              onChange={(e) => {
                setForm({ ...form, name: e.target.value })
                if (nameError) setNameError(null)
              }}
              placeholder="STAGE-CAM-01"
              autoFocus
            />
          </Field>
          <label>
            Type
            <input
              value={form.deviceType ?? ''}
              readOnly
              placeholder="— from Vectorworks —"
              title="Synced from the drawing (Model field) — edit it in Vectorworks."
            />
            <small className="muted">Synced from Vectorworks (Model)</small>
          </label>
          <label>
            MAC address
            <input
              value={form.macAddress ?? ''}
              onChange={(e) => setForm({ ...form, macAddress: e.target.value || null })}
              placeholder="00:1A:2B:3C:4D:5E"
            />
          </label>
          <label>
            Location
            <input
              value={form.location ?? ''}
              readOnly
              placeholder="— from Vectorworks —"
              title="Synced from the drawing (Room / Rack / Rack U / Slot) — edit it in Vectorworks."
            />
            <small className="muted">Synced from Vectorworks (Room / Rack / Rack U / Slot)</small>
          </label>
          <label>
            Category
            <CategoryInput
              value={form.category}
              categories={categories}
              onChange={(v) => setForm({ ...form, category: v })}
            />
            <small className="muted">Type to filter; a new name creates a group.</small>
          </label>
          <label className="checkbox-field span-2">
            <input
              type="checkbox"
              checked={form.isSwitch}
              onChange={(e) => setForm({ ...form, isSwitch: e.target.checked })}
            />
            This is a network switch
            <small className="muted">
              Switches use a management + OOB IP instead of a per-port IP; their ports are
              VLAN-only.
            </small>
          </label>
          {form.isSwitch && (
            <>
              <Field
                label="Management IP"
                error={ipError?.field === 'mgmt' ? ipError.message : null}
              >
                <input
                  className="mono"
                  value={form.managementIp ?? ''}
                  onChange={(e) => {
                    setForm({ ...form, managementIp: e.target.value || null })
                    if (ipError) setIpError(null)
                  }}
                  placeholder="10.0.10.2"
                />
              </Field>
              <Field
                label="Out-of-band (OOB) IP"
                error={ipError?.field === 'oob' ? ipError.message : null}
              >
                <input
                  className="mono"
                  value={form.oobIp ?? ''}
                  onChange={(e) => {
                    setForm({ ...form, oobIp: e.target.value || null })
                    if (ipError) setIpError(null)
                  }}
                  placeholder="192.168.100.2"
                />
              </Field>
            </>
          )}
          <label className="span-2">
            Notes
            <textarea
              value={form.notes ?? ''}
              onChange={(e) => setForm({ ...form, notes: e.target.value || null })}
              rows={2}
            />
          </label>
        </form>

        {device ? (
          <>
            <div hidden={tab !== 'ports'}>
              <PortsSection
                device={device}
                subnets={subnets}
                onChanged={onChanged}
                registerSaver={registerSaver}
              />
            </div>
            <div hidden={tab !== 'connections'}>
              <DeviceConnections deviceName={device.name} />
            </div>
          </>
        ) : (
          <p className="muted modal-section">Create the device first, then add its ports here.</p>
        )}
      </div>
      {usb && device && (
        <SwitchConsoleModal deviceId={device.id} name={device.name} onClose={() => setUsb(false)} />
      )}
    </Modal>
  )
}

export default DeviceModal
