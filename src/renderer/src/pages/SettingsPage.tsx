import { useEffect, useState } from 'react'
import type { CableType, SwitchConfigSettings, SwitchMonitoring } from '../../../shared/types'
import UpdatesPanel from '../components/UpdatesPanel'
import ServerPanel from '../components/ServerPanel'
import KitModal from '../components/KitModal'
import TableStylePanel from '../components/TableStylePanel'
import ChecklistPanel from '../components/ChecklistPanel'
import HeaderPanel from '../components/HeaderPanel'
import LibraryPanel from '../components/LibraryPanel'
import PageHeader from '../components/PageHeader'

/** Settings is long: one section at a time, picked from the bar at the top. */
const SECTIONS = [
  ['general', 'General'],
  ['branding', 'Branding'],
  ['paperwork', 'Paperwork'],
  ['checklist', 'Checklist'],
  ['lists', 'Lists & kits'],
  ['switches', 'Switches']
] as const
type Section = (typeof SECTIONS)[number][0]

interface Props {
  cableTypes: CableType[]
  categories: string[]
  onChanged: () => void
}

/** Read an image File, downscale it to `maxW` px wide, return a PNG data URL —
 *  keeps the logo small enough to store inside the project file. */
function downscaleImage(file: File, maxW: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = reject
    reader.onload = () => {
      const img = new Image()
      img.onerror = reject
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width)
        const w = Math.max(1, Math.round(img.width * scale))
        const h = Math.max(1, Math.round(img.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        if (!ctx) return reject(new Error('no canvas context'))
        ctx.drawImage(img, 0, 0, w, h)
        resolve(canvas.toDataURL('image/png'))
      }
      img.src = reader.result as string
    }
    reader.readAsDataURL(file)
  })
}

function SettingsPage({ cableTypes, categories, onChanged }: Props): React.JSX.Element {
  const [section, setSection] = useState<Section>('general')
  const [signals, setSignals] = useState<string[]>([])
  const [signalInput, setSignalInput] = useState('')
  const [typeName, setTypeName] = useState('')
  const [typeNotes, setTypeNotes] = useState('')
  const [typeError, setTypeError] = useState<string | null>(null)
  const [categoryInput, setCategoryInput] = useState('')
  const [managingKits, setManagingKits] = useState(false)
  const [logo, setLogo] = useState<string | null>(null)
  const [showName, setShowName] = useState('')
  const [companyLogo, setCompanyLogo] = useState<string | null>(null)
  const [companyName, setCompanyName] = useState('')
  const [swCfg, setSwCfg] = useState<SwitchConfigSettings | null>(null)

  useEffect(() => {
    window.api.networkSignals.list().then(setSignals)
    window.api.showLogo.get().then(setLogo)
    window.api.showName.get().then((n) => setShowName(n ?? ''))
    window.api.companyLogo.get().then(setCompanyLogo)
    window.api.companyName.get().then((n) => setCompanyName(n ?? ''))
    window.api.switchConfig.get().then(setSwCfg)
  }, [])

  function patchSw(patch: Partial<SwitchConfigSettings>): void {
    setSwCfg((prev) => (prev ? { ...prev, ...patch } : prev))
  }
  async function flushSw(): Promise<void> {
    if (swCfg) await window.api.switchConfig.set(swCfg)
  }
  function patchMon(patch: Partial<SwitchMonitoring>): void {
    setSwCfg((prev) => (prev ? { ...prev, monitoring: { ...prev.monitoring, ...patch } } : prev))
  }
  /** For checkboxes, which have no blur to save on. */
  function saveMon(patch: Partial<SwitchMonitoring>): void {
    if (!swCfg) return
    const next = { ...swCfg, monitoring: { ...swCfg.monitoring, ...patch } }
    setSwCfg(next)
    void window.api.switchConfig.set(next)
  }

  async function saveShowName(): Promise<void> {
    await window.api.showName.set(showName.trim() || null)
  }

  async function onLogoFile(e: React.ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = e.target.files?.[0]
    e.target.value = '' // let the same file be re-picked later
    if (!file) return
    const dataUrl = await downscaleImage(file, 500)
    await window.api.showLogo.set(dataUrl)
    setLogo(dataUrl)
  }

  async function removeLogo(): Promise<void> {
    await window.api.showLogo.set(null)
    setLogo(null)
  }

  async function saveCompanyName(): Promise<void> {
    await window.api.companyName.set(companyName.trim() || null)
  }

  async function onCompanyLogoFile(e: React.ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const dataUrl = await downscaleImage(file, 500)
    await window.api.companyLogo.set(dataUrl)
    setCompanyLogo(dataUrl)
  }

  async function removeCompanyLogo(): Promise<void> {
    await window.api.companyLogo.set(null)
    setCompanyLogo(null)
  }

  async function addSignal(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    if (!signalInput.trim()) return
    setSignals(await window.api.networkSignals.add(signalInput))
    setSignalInput('')
  }

  async function removeSignal(signal: string): Promise<void> {
    setSignals(await window.api.networkSignals.remove(signal))
  }

  async function addCableType(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    if (!typeName.trim()) return
    try {
      await window.api.cableTypes.add({ name: typeName.trim(), notes: typeNotes.trim() || null })
      setTypeName('')
      setTypeNotes('')
      setTypeError(null)
      onChanged()
    } catch {
      setTypeError(`A cable type named "${typeName.trim()}" already exists.`)
    }
  }

  async function removeCableType(t: CableType): Promise<void> {
    if (
      !window.confirm(
        `Remove cable type "${t.name}"? Cables already tagged with it keep the label.`
      )
    )
      return
    await window.api.cableTypes.remove(t.name)
    onChanged()
  }

  async function addCategory(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    if (!categoryInput.trim()) return
    await window.api.deviceCategories.add(categoryInput.trim())
    setCategoryInput('')
    onChanged()
  }

  async function removeCategory(name: string): Promise<void> {
    if (!window.confirm(`Remove category "${name}"? Devices in it become uncategorized.`)) return
    await window.api.deviceCategories.remove(name)
    onChanged()
  }

  return (
    <div className="page settings-page">
      <PageHeader
        title="Settings"
        filters={
          <nav className="subtabs settings-tabs" aria-label="Settings sections">
            {SECTIONS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`tab ${section === key ? 'active' : ''}`}
                aria-current={section === key ? 'page' : undefined}
                onClick={(e) => {
                  setSection(key)
                  // a new section starts at its top, not wherever the last one was scrolled to
                  e.currentTarget.closest('main')?.scrollTo({ top: 0 })
                }}
              >
                {label}
              </button>
            ))}
          </nav>
        }
      />

      {section === 'general' && (
        <>
      <UpdatesPanel />

      <ServerPanel />

      <LibraryPanel />
        </>
      )}

      {section === 'branding' && (
        <>
      <div className="panel">
        <h3>Show branding</h3>
        <p className="muted">
          Stamped onto this project&rsquo;s generated paperwork (pull sheets, schedules, IP
          schedule, labels). Stored inside this project file, so each show has its own.
        </p>
        <label className="show-name-field">
          Show name
          <input
            value={showName}
            onChange={(e) => setShowName(e.target.value)}
            onBlur={saveShowName}
            placeholder="e.g. Summer Tour — Chicago"
          />
        </label>
        <div className="logo-row">
          {logo && (
            <div className="logo-preview">
              <img src={logo} alt="Show logo" />
            </div>
          )}
          <div className="signal-add">
            <label className="btn btn-small btn-primary file-btn">
              {logo ? 'Replace…' : 'Choose image…'}
              <input type="file" accept="image/png,image/jpeg" hidden onChange={onLogoFile} />
            </label>
            {logo && (
              <button className="btn btn-small btn-danger" onClick={removeLogo}>
                Remove
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="panel">
        <h3>Company branding</h3>
        <p className="muted">
          Your company&rsquo;s name and logo, stamped on <em>every</em> project&rsquo;s paperwork as
          the letterhead (above the show name). Shared across all projects and machines.
        </p>
        <label className="show-name-field">
          Company name
          <input
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            onBlur={saveCompanyName}
            placeholder="e.g. Acme AV Productions"
          />
        </label>
        <div className="logo-row">
          {companyLogo && (
            <div className="logo-preview">
              <img src={companyLogo} alt="Company logo" />
            </div>
          )}
          <div className="signal-add">
            <label className="btn btn-small btn-primary file-btn">
              {companyLogo ? 'Replace…' : 'Choose image…'}
              <input
                type="file"
                accept="image/png,image/jpeg"
                hidden
                onChange={onCompanyLogoFile}
              />
            </label>
            {companyLogo && (
              <button className="btn btn-small btn-danger" onClick={removeCompanyLogo}>
                Remove
              </button>
            )}
          </div>
        </div>
      </div>
        </>
      )}

      {section === 'paperwork' && (
        <>
      <HeaderPanel />
      <TableStylePanel />
        </>
      )}
      {section === 'checklist' && (
        <>
      <ChecklistPanel />
        </>
      )}

      {section === 'lists' && (
        <>
      <div className="panel">
        <h3>Network signal types</h3>
        <p className="muted">
          When linking, a ConnectCAD jack becomes a port if its <em>signal</em> matches one of
          these. Copper (RJ45), SFP/SFP+, and QSFP jacks usually all report as “LAN”, so the
          physical form factor doesn’t matter — match on the signal. Add any other signals your
          devices use (e.g. Dante, AES67). Matching is case-insensitive.
        </p>

        <form onSubmit={addSignal} className="signal-add">
          <input
            value={signalInput}
            onChange={(e) => setSignalInput(e.target.value)}
            placeholder="e.g. LAN, Dante, AES67"
          />
          <button className="btn btn-primary" type="submit">
            Add
          </button>
        </form>

        <ul className="signal-list">
          {signals.length === 0 && (
            <li className="muted">None — no jacks will be discovered as ports.</li>
          )}
          {signals.map((s) => (
            <li key={s}>
              <code>{s}</code>
              <button className="btn btn-small btn-danger" onClick={() => removeSignal(s)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="panel">
        <h3>Cable types</h3>
        <p className="muted">
          The catalog of cable types you can assign to cables in the Cables tab (e.g. Cat6, Fiber
          SM, XLR, Coax). Names are case-insensitive and must be unique.
        </p>

        <form onSubmit={addCableType} className="signal-add">
          <input
            value={typeName}
            onChange={(e) => setTypeName(e.target.value)}
            placeholder="e.g. Cat6"
          />
          <input
            value={typeNotes}
            onChange={(e) => setTypeNotes(e.target.value)}
            placeholder="Notes (optional)"
          />
          <button className="btn btn-primary" type="submit">
            Add
          </button>
        </form>
        {typeError && <div className="banner banner-error">{typeError}</div>}

        <ul className="signal-list">
          {cableTypes.length === 0 && <li className="muted">No cable types yet.</li>}
          {cableTypes.map((t) => (
            <li key={t.name}>
              <span>
                <code>{t.name}</code>
                {t.notes && <span className="muted"> — {t.notes}</span>}
              </span>
              <button className="btn btn-small btn-danger" onClick={() => removeCableType(t)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="panel">
        <h3>Device categories</h3>
        <p className="muted">
          Groupings you can assign to devices (e.g. Cameras, Displays, Network, Servers). The
          Devices tab groups and filters by these, and they section the Device list export. Shared
          across all projects; case-insensitive and unique.
        </p>

        <form onSubmit={addCategory} className="signal-add">
          <input
            value={categoryInput}
            onChange={(e) => setCategoryInput(e.target.value)}
            placeholder="e.g. Cameras"
          />
          <button className="btn btn-primary" type="submit">
            Add
          </button>
        </form>

        <ul className="signal-list">
          {categories.length === 0 && <li className="muted">No categories yet.</li>}
          {categories.map((c) => (
            <li key={c}>
              <code>{c}</code>
              <button className="btn btn-small btn-danger" onClick={() => removeCategory(c)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      </div>
        </>
      )}

      {section === 'switches' && swCfg && (
        <div className="panel">
          <h3>Switch config generator</h3>
          <p className="muted">
            The base NETGEAR M4350 config + admin login used to generate each switch&rsquo;s full,
            uploadable config (shown on the Show Server device page with Download/Copy). Shared
            across all projects.{' '}
            <strong>The admin password is written into the generated config in plaintext</strong> so
            the upload is turn-key. It stays on this computer, so enter it on each one.
          </p>
          <div className="form-grid">
            <label>
              Admin username
              <input
                value={swCfg.adminUser}
                placeholder="admin"
                onChange={(e) => patchSw({ adminUser: e.target.value })}
                onBlur={flushSw}
              />
            </label>
            <label>
              Admin password
              <input
                value={swCfg.adminPassword}
                placeholder="(set a password)"
                onChange={(e) => patchSw({ adminPassword: e.target.value })}
                onBlur={flushSw}
              />
            </label>
          </div>
          <h4>Monitoring</h4>
          <p className="muted">
            Points each switch at the Status Monitor PC: SNMP for health and ports, syslog for logs.
            Logging servers are saved with this show. The community stays on this computer and must
            match the monitoring PC&rsquo;s. Crew copies of a config leave it out.
          </p>
          <div className="form-grid">
            <label>
              Logging server IPs
              <input
                value={swCfg.monitoring.logServers}
                placeholder="10.0.10.50"
                onChange={(e) => patchMon({ logServers: e.target.value })}
                onBlur={flushSw}
              />
            </label>
            <label>
              Syslog port
              <input
                type="number"
                value={swCfg.monitoring.syslogPort}
                onChange={(e) => patchMon({ syslogPort: Number(e.target.value) })}
                onBlur={flushSw}
              />
            </label>
            <label>
              SNMP community
              <input
                value={swCfg.monitoring.snmpCommunity}
                placeholder="(read-only community)"
                onChange={(e) => patchMon({ snmpCommunity: e.target.value })}
                onBlur={flushSw}
              />
            </label>
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={swCfg.monitoring.m4300Snmp}
                onChange={(e) => saveMon({ m4300Snmp: e.target.checked })}
              />
              M4300 SNMP commands for every switch (a switch whose model says M4300 gets them anyway)
            </label>
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={swCfg.monitoring.poeAlerts}
                onChange={(e) => saveMon({ poeAlerts: e.target.checked })}
              />
              PoE alerts (PoE switches only)
            </label>
          </div>
          <label className="switch-tpl">
            Base config template
            <textarea
              value={swCfg.baseTemplate}
              rows={14}
              spellCheck={false}
              onChange={(e) => patchSw({ baseTemplate: e.target.value })}
              onBlur={flushSw}
            />
          </label>
          <p className="muted">
            Tokens the generator fills: <code>{'{{VLANS}}'}</code> <code>{'{{USERS}}'}</code>{' '}
            <code>{'{{LAGS}}'}</code> <code>{'{{SYSNAME}}'}</code> <code>{'{{INTERFACES}}'}</code>{' '}
            <code>{'{{MGMT}}'}</code> <code>{'{{MONITORING}}'}</code>. Everything else is kept
            as-is. Per-VLAN multicast and L3/SVI routing aren&rsquo;t generated yet — keep those in
            the template if you need them.
          </p>
        </div>
      )}

      {section === 'lists' && (
        <>
      <div className="panel">
        <h3>Auto-add kits</h3>
        <p className="muted">
          Define “when I add <em>X</em>, also add these” rules for shop orders — e.g. adding an{' '}
          <code>MDLX</code> automatically adds a USB-C-to-USB-A cable and a USB power brick. Matched
          (case-insensitive) against an order item’s name or model; companions scale with the item’s
          quantity. Saved with this project.
        </p>
        <button className="btn btn-primary" onClick={() => setManagingKits(true)}>
          Manage kits…
        </button>
      </div>
        </>
      )}

      {managingKits && (
        <KitModal
          categories={categories}
          onClose={() => setManagingKits(false)}
          onChanged={onChanged}
        />
      )}
    </div>
  )
}

export default SettingsPage
