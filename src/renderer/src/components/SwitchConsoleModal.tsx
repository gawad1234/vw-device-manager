import { useEffect, useRef, useState } from 'react'
import Modal from './Modal'
import {
  SwitchConsole,
  configChecks,
  consoleCommands,
  passwordProblem
} from '../../../shared/switch-console'

// Web Serial (built into Electron's Chromium, so no native module). TS's DOM lib
// doesn't type it yet: just the parts used here.
interface SerialPortLike {
  open(o: { baudRate: number }): Promise<void>
  close(): Promise<void>
  readable: ReadableStream<Uint8Array> | null
  writable: WritableStream<Uint8Array> | null
}
const serial = (navigator as unknown as { serial?: { requestPort(): Promise<SerialPortLike> } })
  .serial

interface Props {
  deviceId: number
  name: string
  onClose: () => void
}

/** Program a switch through its USB console: log in, type the generated config, save. */
function SwitchConsoleModal({ deviceId, name, onClose }: Props): React.JSX.Element {
  const [config, setConfig] = useState<string | null>(null)
  const [user, setUser] = useState('admin')
  const [password, setPassword] = useState('')
  // a factory-reset M4350 forces a new admin password on first login: default to the house one
  const [newPassword, setNewPassword] = useState('')
  const [houseProblem, setHouseProblem] = useState<string | null>(null)
  const [keepGoing, setKeepGoing] = useState(false)
  const [save, setSave] = useState(true)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(0)
  const [log, setLog] = useState('')
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null)
  const stop = useRef(false)
  const logEl = useRef<HTMLPreElement>(null)

  useEffect(() => {
    window.api.switchConfig
      .get()
      .then((c) => {
        setNewPassword((typed) => typed || c.adminPassword)
        setHouseProblem(c.adminPassword ? passwordProblem(c.adminPassword) : null)
      })
      .catch(() => {}) // the field just starts empty
  }, [])
  useEffect(() => {
    window.api.switchConfig
      .generate(deviceId)
      .then(setConfig)
      .catch((e) => setResult({ ok: false, text: (e as Error).message }))
  }, [deviceId])
  useEffect(() => {
    logEl.current?.scrollTo(0, logEl.current.scrollHeight)
  }, [log])

  const commands = config ? consoleCommands(config) : []
  const checks = config ? configChecks(config) : []
  // The config sets the login in encrypted form, which the switch can't check: refuse a weak one here.
  const weakLogin = houseProblem
    ? `The admin password in Settings › Switches is too weak, and the switch would take it anyway in encrypted form. ${houseProblem} Change it there first.`
    : null

  async function program(): Promise<void> {
    if (!serial) return setResult({ ok: false, text: 'This computer has no serial support.' })
    let port: SerialPortLike
    setBusy(true) // also while the picker is up: one picker at a time
    try {
      port = await serial.requestPort()
    } catch (e) {
      // NotFoundError = the picker was cancelled or found no ports (main already said so)
      if ((e as Error).name !== 'NotFoundError')
        setResult({ ok: false, text: (e as Error).message })
      setBusy(false)
      return
    }
    setResult(null)
    setDone(0)
    setLog('')
    stop.current = false
    let readError = ''
    let reader: ReadableStreamDefaultReader<Uint8Array> | null = null
    let writer: WritableStreamDefaultWriter<Uint8Array> | null = null
    try {
      await port.open({ baudRate: 115200 }) // NETGEAR M4250/M4300/M4350 console
      reader = port.readable!.getReader()
      writer = port.writable!.getWriter()
      const w = writer
      const enc = new TextEncoder()
      const con = new SwitchConsole((t) => w.write(enc.encode(t)))
      const dec = new TextDecoder()
      const r = reader
      void (async () => {
        try {
          for (;;) {
            const { value, done } = await r.read()
            if (done) {
              readError = readError || 'The serial port closed.'
              break
            }
            const text = dec.decode(value, { stream: true })
            con.feed(text)
            setLog((l) => (l + text).slice(-20000))
          }
        } catch (e) {
          // cable pulled or port lost: the console then times out, and this says why
          readError = `Lost the serial port: ${(e as Error).message}`
        }
      })()

      await con.login(user, password, newPassword)
      const errors = await con.run(commands, {
        keepGoing,
        onLine: setDone,
        stopped: () => stop.current
      })
      const errText = errors.map((e) => `Line ${e.line}: ${e.command}\n  ${e.reply}`).join('\n')
      if (errors.length && !keepGoing) {
        setResult({
          ok: false,
          text: `The switch rejected a line, so the app stopped. Nothing was saved.\n${errText}`
        })
        return
      }
      if (stop.current) throw new Error('Stopped before saving. Nothing was saved.')
      if (save) await con.save()
      setResult({
        ok: errors.length === 0,
        text:
          (errors.length
            ? `${errors.length} line(s) were rejected:\n${errText}\n`
            : 'Every line went in. ') +
          (save ? 'Saved to the startup-config.' : 'Not saved: the switch loses it on restart.')
      })
    } catch (e) {
      setResult({ ok: false, text: readError || (e as Error).message })
    } finally {
      // each step on its own: after a cable pull any of them can throw
      await reader?.cancel().catch(() => {})
      for (const step of [() => reader?.releaseLock(), () => writer?.releaseLock()]) {
        try {
          step()
        } catch {
          // already released
        }
      }
      await port.close().catch(() => {})
      setBusy(false)
    }
  }

  const footer = (
    <>
      <span className="footer-spacer" />
      {busy ? (
        <button className="btn" type="button" onClick={() => (stop.current = true)}>
          Stop
        </button>
      ) : (
        <button className="btn" type="button" onClick={onClose}>
          Close
        </button>
      )}
      <button
        className="btn btn-primary"
        type="button"
        onClick={program}
        disabled={busy || !config || !!weakLogin}
      >
        {busy ? `Line ${done} of ${commands.length}…` : 'Connect and program…'}
      </button>
    </>
  )

  return (
    <Modal
      title={`Program ${name} over USB`}
      onClose={busy ? () => {} : onClose}
      footer={footer}
      trackChanges={false}
    >
      <p className="muted" style={{ marginTop: 0 }}>
        Plug the switch&rsquo;s USB console into this computer, then pick its port. The app logs in,
        types this switch&rsquo;s config ({commands.length} lines) and saves it. Typing it{' '}
        <strong>adds to</strong> what&rsquo;s on the switch, so factory-reset a used switch first.
        M4300 and M4350 consoles need NETGEAR&rsquo;s Silicon Labs CP210x USB console driver on this computer.
      </p>
      {weakLogin && <div className="banner banner-error">{weakLogin}</div>}
      {checks.map((c, i) => (
        <div className="banner banner-warning" key={i}>
          {c}
        </div>
      ))}
      <div className="form-grid">
        <label>
          Switch user now
          <input value={user} onChange={(e) => setUser(e.target.value)} disabled={busy} />
        </label>
        <label>
          Its password now
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="blank on a reset switch"
            disabled={busy}
          />
        </label>
        <label className="span-2">
          New password, if the switch asks for one
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="8 or more characters"
            disabled={busy}
          />
          <small className="muted">
            A factory-reset M4350 makes you change the admin password the first time you log in.
            This starts as the admin password from Settings › Switches.
            {newPassword && passwordProblem(newPassword) && (
              <strong> {passwordProblem(newPassword)}</strong>
            )}
          </small>
        </label>
        <label className="checkbox-field span-2">
          <input
            type="checkbox"
            checked={keepGoing}
            onChange={(e) => setKeepGoing(e.target.checked)}
            disabled={busy}
          />{' '}
          Keep going past lines the switch rejects (and list them at the end)
        </label>
        <label className="checkbox-field span-2">
          <input
            type="checkbox"
            checked={save}
            onChange={(e) => setSave(e.target.checked)}
            disabled={busy}
          />{' '}
          Save to the startup-config when done
        </label>
      </div>
      {result && (
        <div
          className={`banner ${result.ok ? 'banner-info' : 'banner-error'}`}
          style={{ whiteSpace: 'pre-wrap' }}
        >
          {result.text}
        </div>
      )}
      {log && (
        <pre
          ref={logEl}
          className="mono"
          style={{ maxHeight: 220, overflow: 'auto', fontSize: 12 }}
        >
          {log}
        </pre>
      )}
    </Modal>
  )
}

export default SwitchConsoleModal
