import type { Device } from './types'

/** A Bitfocus Companion module this app can create a connection for. */
export interface CompanionModule {
  /** Companion's module id */
  id: string
  label: string
  /** the module's config field that holds the device's address */
  field: string
  /** suggests the module from the device's name and type */
  match?: RegExp
  /** what is left to fill in inside Companion */
  todo?: string
}

const LOGIN = 'Add the login in Companion.'

/** Ids and field names were read from each module's source (github.com/bitfocus/companion-module-*), 2026-12.
 *  First match wins. */
export const COMPANION_MODULES: CompanionModule[] = [
  {
    id: 'panasonic-projector',
    label: 'Panasonic projector',
    field: 'host',
    match: /\b(pt-?)?r[qz] ?\d{2,3}k?\b/i,
    todo: 'Check the projector login in Companion.'
  },
  {
    id: 'aja-helo',
    label: 'AJA HELO',
    field: 'host',
    match: /\bhelo\b/i,
    todo: 'For a HELO Plus, pick the model in Companion.'
  },
  { id: 'aja-kumo', label: 'AJA KUMO router', field: 'ip', match: /\bkumo\b/i },
  {
    id: 'netgear-avline',
    label: 'NETGEAR AV Line switch',
    field: 'host',
    match: /\bm4(25|30|35|50)0\b/i,
    todo: LOGIN
  },
  {
    id: 'adder-xdip',
    label: 'Adder XDIP receiver',
    field: 'ipAddress',
    match: /\bxdip\b/i,
    todo: 'Add the access password in Companion.'
  },
  { id: 'etc-eos', label: 'ETC Eos console', field: 'host', match: /\beos\b/i },
  {
    id: 'disguise-osc',
    label: 'Disguise (OSC)',
    field: 'host',
    match: /\bdisguise\b|\b[eg]x ?[1-3]c?\b/i,
    todo: 'Match the OSC ports to the Disguise project.'
  },
  { id: 'bmd-videohub', label: 'Blackmagic Videohub', field: 'host', match: /\bvideo ?hub\b/i },
  { id: 'bmd-atem', label: 'Blackmagic ATEM', field: 'host', match: /\batem\b/i },
  {
    id: 'lightware-lw3',
    label: 'Lightware (LW3)',
    field: 'host',
    match: /\blightware\b|\bhdmi20-optc\b/i
  },
  { id: 'lightware-lw2', label: 'Lightware (LW2, older)', field: 'host' },
  {
    id: 'novastar-controller',
    label: 'NovaStar processor',
    field: 'host',
    // not MCTRL R5: the module doesn't list it
    match: /\bnova(star|pro)\b|\bmctrl ?(4k|[356][036]0)\b|\bvx(4s|6s|16s|600|1000)\b/i,
    todo: 'Pick the model in Companion.'
  },
  {
    id: 'figure53-qlab-advance',
    label: 'QLab',
    field: 'host',
    match: /\bqlab\b/i,
    todo: 'Add the OSC passcode in Companion if QLab has one.'
  },
  { id: 'apc-ups', label: 'APC UPS', field: 'host', match: /\bsmt\d+|\bsmart[- ]?ups\b/i },
  { id: 'apc-rackpdu', label: 'APC rack PDU', field: 'host' },
  { id: 'generic-pjlink', label: 'PJLink projector (any brand)', field: 'host' }
]

/** A connection as Companion lists it. */
export interface CompanionConnection {
  id: string
  label: string
  moduleId: string
  enabled: boolean
  config?: Record<string, unknown>
}

/** What sending one device needs. `id` null = create it. */
export interface CompanionSend {
  id: string | null
  label: string
  moduleId: string
  field: string
  ip: string
}

export function suggestModule(d: Pick<Device, 'name' | 'deviceType' | 'projector'>): string {
  if (d.projector) return 'panasonic-projector'
  const text = `${d.name} ${d.deviceType ?? ''}`
  return COMPANION_MODULES.find((m) => m.match?.test(text))?.id ?? ''
}

const RESERVED = ['internal', 'this', 'local', 'companion', 'image', 'custom', 'expression', 'page']

/** Companion labels hold only letters, digits, _ and -, must be unique, and a few words are reserved. */
export function connectionLabels(names: string[]): string[] {
  const used = new Set<string>()
  return names.map((name) => {
    const safe = name.trim().replace(/[^\w-]/g, '_') || 'device'
    const base = RESERVED.includes(safe.toLowerCase()) ? `${safe}_1` : safe
    let label = base
    for (let i = 2; used.has(label); i++) label = `${base}_${i}`
    used.add(label)
    return label
  })
}

/** What sending would do, given what Companion has now. Connections are matched by label. */
export function planSend(
  existing: CompanionConnection[],
  label: string,
  moduleId: string,
  ip: string
): { can: boolean; suggested: boolean; id: string | null; text: string } {
  const field = COMPANION_MODULES.find((m) => m.id === moduleId)?.field
  const no = (text: string): ReturnType<typeof planSend> => ({
    can: false,
    suggested: false,
    id: null,
    text
  })
  if (!field) return no('Pick a module')
  const c = existing.find((x) => x.label === label)
  if (!c) return { can: true, suggested: true, id: null, text: 'New' }
  if (c.moduleId !== moduleId) return no(`Name already used by a ${c.moduleId} connection`)
  const now = String(c.config?.[field] ?? '')
  if (now === ip) return no('Already set up')
  if (!c.enabled) return no('Turned off in Companion')
  // an address someone typed in Companion is only replaced when they tick it
  return {
    can: true,
    suggested: !now,
    id: c.id,
    text: now ? `Changes the IP from ${now}` : 'Adds the IP'
  }
}
