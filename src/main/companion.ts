import { normalizeAddress } from '../shared/remote-scope'
import type { CompanionConnection, CompanionSend } from '../shared/companion-connections'
import { readSettings, writeSettings } from './settings'

// Bitfocus Companion's REST API (Companion 5.1+, off until enabled in its settings).
const API = '/api/v2/connections/v1/'
/** a new connection answers "not running" until Companion has installed and started its module */
const START_WAIT_MS = 45_000

export function getSettings(): { address: string; hasKey: boolean } {
  const s = readSettings()
  return { address: s.companionAddress ?? '', hasKey: !!s.companionApiKey }
}

async function call<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const s = readSettings()
  const base = normalizeAddress(s.companionAddress ?? '', 8000)
  if (!base) throw new Error('Type Companion’s address, e.g. 192.168.1.20:8000.')
  if (!s.companionApiKey) throw new Error('Paste an API key from Companion.')
  let res: Response
  try {
    res = await fetch(base + API + path, {
      method: init.method ?? 'GET',
      headers: { authorization: `Bearer ${s.companionApiKey}`, 'content-type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      redirect: 'error',
      signal: AbortSignal.timeout(10_000)
    })
  } catch {
    throw new Error(
      `Companion isn’t answering at ${base}. Check the address and that it’s running.`
    )
  }
  const json = (await res.json().catch(() => null)) as {
    data?: T
    error?: { code?: string; message?: string; details?: unknown }
  } | null
  if (res.ok && json?.data !== undefined) return json.data
  // switched off is a 403 too; an older Companion has no such page
  if (!json?.error || json.error.code === 'API_DISABLED')
    throw new Error(
      'Companion’s REST API isn’t on. It needs Companion 5.1 or newer: Settings › Protocols › REST API.'
    )
  if (res.status === 401) throw new Error('Companion didn’t accept the API key.')
  if (res.status === 403)
    throw new Error('The API key needs the “connections” and “write” permissions in Companion.')
  const details = json.error.details ? ` (${Object.values(json.error.details).join('; ')})` : ''
  // Companion says this both for a module it can't download and for one that doesn't exist
  const hint = /^Unknown module id/.test(json.error.message ?? '')
    ? '. Companion needs internet to install a module the first time.'
    : ''
  throw Object.assign(new Error((json.error.message ?? `Error ${res.status}`) + details + hint), {
    status: res.status
  })
}

/** Save where Companion is (a blank key keeps the saved one) and list its connections. */
export async function check(address: string, key: string): Promise<CompanionConnection[]> {
  const s = readSettings()
  writeSettings({
    ...s,
    companionAddress: address.trim(),
    companionApiKey: key.trim() || s.companionApiKey
  })
  return call<CompanionConnection[]>('?include_config=true')
}

/** Create the connection if it's new, then fill in its IP. */
export async function send(item: CompanionSend): Promise<void> {
  const created = !item.id
  const id =
    item.id ??
    (
      await call<{ id: string }>('', {
        method: 'POST',
        body: { moduleId: item.moduleId, label: item.label }
      })
    ).id
  const until = Date.now() + (created ? START_WAIT_MS : 0)
  for (;;) {
    try {
      await call(encodeURIComponent(id), {
        method: 'PATCH',
        body: { config: { [item.field]: item.ip } }
      })
      return
    } catch (e) {
      if ((e as { status?: number }).status !== 409) throw e
      if (Date.now() >= until)
        throw new Error(
          'The connection is in Companion but its module isn’t running yet, so the IP isn’t set. Check again in a minute, then send it again.'
        )
      await new Promise((r) => setTimeout(r, 1000))
    }
  }
}
