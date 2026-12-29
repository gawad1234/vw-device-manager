/** How each IPC channel behaves when this computer has joined a show on another
 *  computer (the host). Pure data so the host's allow-list and the tests share it. */
export type ChannelScope = 'read' | 'write' | 'local' | 'host-only'

/** Data reads: the host answers them for joined computers. */
const READ = new Set([
  'subnets:list',
  'devices:list',
  'stickers:sheets',
  'stickers:designs',
  'crew:directory',
  'crew:assignments',
  'crew:getSchedule',
  'trucking:trucks',
  'trucking:trips',
  'software:list',
  'signals:list',
  'bundles:list',
  'cableTypes:list',
  'deviceCategories:list',
  'showLogo:get',
  'showName:get',
  'companyLogo:get',
  'companyName:get',
  'tableStyle:get',
  'paperworkHeader:get',
  'checklistSteps:get',
  'switchConfig:get',
  'configs:list',
  'orders:list',
  'labels:list',
  'orderFormats:list',
  'orderKits:list',
  'cases:list',
  'circuits:list',
  'fixtures:list',
  'lighting:get',
  'fixtureTypes:list',
  'paperwork:list',
  'paperwork:records',
  'songs:list',
  'testPatterns:list',
  'buttonLayouts:list',
  'timecode:getSettings'
])

/** Need this machine's files, dialogs or printer but read the open project's data:
 *  refused while joined until they run on the host (step 2). */
const HOST_ONLY = new Set([
  'export:run',
  'stickers:print',
  'stickers:printTest',
  'labels:print',
  'labels:printCases',
  'projector:saveCommands',
  'configs:generate',
  'switchConfig:generate', // has the admin password; the USB cable is on this computer anyway
  'configs:exportJson',
  'software:pickInstaller',
  'software:buildKit',
  'circuits:import',
  'showsandbox:import',
  'paperwork:export',
  'wallpapers:save',
  'songs:pick',
  'songs:audio' // the audio files sit beside the host's .vwdm
])

/** Always this machine: where its library lives, app updates, this machine's Show Server, project switching,
 *  the Vectorworks lighting sync (it runs on the computer that has the show open), saving the
 *  bundled VLAN Manager scripts. */
const LOCAL_GROUPS = [
  'updates:',
  'server:',
  'project:',
  'lightingSync:',
  'vlanManager:',
  'library:',
  'show:', // Show › Status pings from this computer's network
  'eos:', // this computer's link to the Eos lighting console
  'sacn:', // Program › sACN listens on this computer's network
  'iconFolder:', // this computer's folder of button pictures
  'companion:' // this computer's link to Bitfocus Companion
]

/** Anything not listed is a write — refused while joined, so a new channel is safe by default. */
export function channelScope(channel: string): ChannelScope {
  if (READ.has(channel)) return 'read'
  if (HOST_ONLY.has(channel)) return 'host-only'
  if (LOCAL_GROUPS.some((g) => channel.startsWith(g))) return 'local'
  return 'write'
}

/** May a joined computer call this channel on the host? */
export function remoteReadable(channel: string): boolean {
  return channelScope(channel) === 'read'
}

/** "192.168.1.20:8787", "http://host.local:8787/" → "http://host.local:8787"; no port → the default one (the Show Server's 8787). */
export function normalizeAddress(address: string, port = 8787): string | null {
  const a = address
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '')
  if (!/^[A-Za-z0-9.-]+(:\d{1,5})?$/.test(a)) return null
  return 'http://' + (a.includes(':') ? a : `${a}:${port}`)
}

/** What a read says while the host can't be reached — the header banner already says so. */
export const HOST_UNREACHABLE = 'The host computer isn’t answering. Retrying…'
