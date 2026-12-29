import type { PaperworkSource, PaperworkTemplate } from './paperwork'
import type { TableStyle } from './table-style'
import type { PaperworkHeader } from './paperwork-header'
import type { ChecklistStep } from './checklist'
import type { Fps } from './timecode'
import type { CompanionConnection, CompanionSend } from './companion-connections'
export interface Subnet {
  id: number
  name: string
  cidr: string
  vlan: string | null
  gateway: string | null
  notes: string | null
  createdAt: string
}

export type SubnetInput = Omit<Subnet, 'id' | 'createdAt'>

/** One network jack on a device. IP lives here (per-port); MAC is device-level. */
export interface Port {
  id: number
  deviceId: number
  label: string
  ipAddress: string | null
  /** the port's untagged/native network */
  untaggedSubnetId: number | null
  /** tagged VLANs trunked on this port (subnet ids) */
  taggedSubnetIds: number[]
  /** ties this port to its ConnectCAD jack; null = added by hand in the app */
  vwSocketKey: string | null
  /** the device's designated "main" access route (at most one per device) —
   *  used as the device's main IP/VLAN in the Device list export */
  isPrimary: boolean
  /** a jack not used for the network — hidden from schedules/labels/VW sync */
  isUnused: boolean
  /** free-text LAG name; switch ports sharing it form one logical link (manual) */
  lagGroup: string | null
}

/** Editable port fields. deviceId is passed to create(); tagged VLANs are set
 *  via ports.setTaggedVlans. vwSocketKey is managed by the VW scripts. */
export interface PortInput {
  label: string
  ipAddress: string | null
  untaggedSubnetId: number | null
}

/** One display attached to a computer, for wallpaper generation. */
export interface WallpaperDisplay {
  width: number
  height: number
  /** this display gets a plain black wallpaper (no logos/name) */
  black: boolean
}

/** A computer's wallpaper setup: its accent color + its attached displays. */
export interface WallpaperConfig {
  /** background color (hex) for the branded displays */
  color: string
  displays: WallpaperDisplay[]
  /** one combined image spanning all displays (Windows) vs one PNG per display (Mac) */
  combined: boolean
}

export interface Device {
  id: number
  name: string
  deviceType: string | null
  macAddress: string | null
  location: string | null
  notes: string | null
  /** user-assigned grouping (from the shared category list); null = uncategorized */
  category: string | null
  /** Network switch? Switches have no per-port IP; they use the two IPs below
   *  and their ports are VLAN-only (untagged + optional tagged/trunk). */
  isSwitch: boolean
  /** device-level management IP (switches only) */
  managementIp: string | null
  /** device-level out-of-band (OOB) IP (switches only) */
  oobIp: string | null
  /** per-computer wallpaper setup (displays + color); null = not set */
  wallpaper: WallpaperConfig | null
  /** Panasonic projector settings; null = not a projector */
  projector: ProjectorConfig | null
  /** ids of the software-library installers this computer gets; null = no software setup */
  software: number[] | null
  createdAt: string
  updatedAt: string
  ports: Port[]
}

export type DeviceInput = Omit<
  Device,
  'id' | 'createdAt' | 'updatedAt' | 'ports' | 'wallpaper' | 'projector' | 'software'
>

/** A Panasonic projector's chosen settings (catalog in `projector-settings.ts`).
 *  `values` holds only the settings the user ticked to change, keyed by setting
 *  key; a choice's value is its exact command. */
export interface ProjectorConfig {
  model: string
  values: Record<string, string>
}

/** One Windows installer in the shared software library. */
export interface SoftwarePackage {
  id: number
  name: string
  /** absolute path to the .exe / .msi on the machine that builds kits */
  path: string
  /** silent-install switches (passed to the .exe, or to msiexec after /i for an .msi) */
  args: string
  notes: string
  createdAt: string
  updatedAt: string
}

export type SoftwarePackageInput = Omit<SoftwarePackage, 'id' | 'createdAt' | 'updatedAt'>

/** Result of building a computer's install kit. */
export interface BuildKitResult {
  /** the kit folder written, when it worked */
  path?: string
  count?: number
  error?: string
}

export interface DeviceWarning {
  type: 'ip-conflict' | 'ip-outside-subnet' | 'invalid-ip'
  message: string
}

export interface SaveDeviceResult {
  device: Device | null
  warnings: DeviceWarning[]
  /** set when the save was rejected outright (e.g. duplicate IP) */
  error?: string
}

export interface SavePortResult {
  port: Port | null
  warnings: DeviceWarning[]
  /** set when the save was rejected outright (e.g. duplicate IP) */
  error?: string
}

// ---- Cable bundle manager -------------------------------------------------

/** A cable-type catalog entry (Cat6, Fiber SM, XLR, …). Lives in the shared
 *  library (universal across projects), keyed by name. */
export interface CableType {
  name: string
  notes: string | null
}

export type CableTypeInput = CableType

/** One end of a cable: a linked device (optionally a specific port), or free
 *  text when the device isn't in the app. Prefer the link for display. */
export interface CableEndpoint {
  deviceId: number | null
  portId: number | null
  text: string | null
}

export interface Cable {
  id: number
  bundleId: number
  name: string
  /** cable type by name, from the shared library (null = untyped) */
  cableType: string | null
  source: CableEndpoint
  destination: CableEndpoint
  /** install check sheet */
  pulled: boolean
  labeled: boolean
  notes: string | null
}

/** Editable cable fields. bundleId is passed to create(). */
export type CableInput = Omit<Cable, 'id' | 'bundleId'>

/** A group of cables that physically travel together (conduit/tray/snake). */
export interface Bundle {
  id: number
  name: string
  /** hex color code for visual bundle coding (e.g. "#e0685f"); null = none */
  color: string | null
  fromLocation: string | null
  toLocation: string | null
  /** length of the run — shared by every cable in the bundle */
  length: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
  cables: Cable[]
}

export type BundleInput = Omit<Bundle, 'id' | 'createdAt' | 'updatedAt' | 'cables'>

/** An open-able project database. `name` is the file basename without extension. */
/** A Show Server heard on the LAN; `address` goes in the Join dialog's address box. */
export interface DiscoveredShow {
  address: string
  showName: string
  hostName: string
  port: number
}

export interface ProjectInfo {
  path: string
  name: string
  /** set while this computer views a show that another computer (the host) has open */
  remote?: { host: string; offline: boolean }
}

/** What to export and how. `bundleId` is required when `scope === 'bundle'`.
 *  `labelStyle` only applies when `doc === 'labels'`. */
export interface ExportOptions {
  scope: 'bundle' | 'all'
  bundleId?: number
  /** required for `order` / `receiving` docs */
  orderId?: number
  /** `loadsheet`: one trip's sheet; omitted = every trip, one page each */
  tripId?: number
  /** `patchsheet` / `checklist`: the devices to print, one page each (names as in Patching / Devices) */
  devices?: string[]
  doc:
    | 'pullsheet'
    | 'schedule'
    | 'labels'
    | 'ipschedule'
    | 'devicelist'
    | 'projectorsheet'
    | 'loadsheet'
    | 'patchsheet'
    | 'checklist'
    | 'order'
    | 'receiving'
  format: 'pdf' | 'xlsx' | 'csv'
  labelStyle?: 'cards' | 'flag'
  /** order/receiving: color new/changed rows vs. the last export + add a Change column */
  highlightChanges?: boolean
  /** order/receiving: which saved export-format template to apply (null = built-in default) */
  formatId?: number
}

// ---- Shop-order export format templates -----------------------------------

/** The columns a shop-order export can show, in a stable key set. */
export type OrderColumnKey =
  | 'category'
  | 'item'
  | 'manufacturer'
  | 'model'
  | 'requested'
  | 'previous'
  | 'received'
  | 'outstanding'
  | 'notes'

/** One column in an export-format template (array order = print order). */
export interface OrderColumn {
  key: OrderColumnKey
  show: boolean
  /** relative width weight for the PDF, and the character width in Excel */
  width: number
  /** custom header text; empty/missing = the column's own name */
  label?: string
}

/** A reusable "order type" format: which columns, how wide, grouping + layout. */
export interface OrderExportFormat {
  id: number
  name: string
  columns: OrderColumn[]
  /** PDF: a section per category; CSV/Excel: a leading Category column + sort */
  groupByCategory: boolean
  sort: 'category' | 'name' | 'outstanding'
  orientation: 'portrait' | 'landscape'
  /** PDF text size in px (Excel follows it); was a 3-step density before v2.11 */
  fontSize: number
  /** PDF look: the plain table, or the equipment-list look (black category bands,
   *  a heading per section, a red Outstanding pill, an end-of-list bar) */
  layout: 'standard' | 'equipmentList'
  createdAt: string
  updatedAt: string
}

export type OrderExportFormatInput = Omit<OrderExportFormat, 'id' | 'createdAt' | 'updatedAt'>

/** One companion line a kit adds. Equipment add-ons use name/manufacturer/model/
 *  category; cable add-ons use cableType/length. `perUnit` is how many to add per
 *  matched unit of the trigger item. */
export interface KitAddon {
  kind: 'equipment' | 'cable'
  name: string
  manufacturer: string | null
  modelNumber: string | null
  category: string | null
  cableType: string
  length: string
  perUnit: number
}

/** A reusable "when you add X, also add these" rule for shop orders. The trigger
 *  is matched (case-insensitive) against an order item's name OR model number. */
export interface OrderKit {
  id: number
  trigger: string
  addons: KitAddon[]
  createdAt: string
  updatedAt: string
}

export type OrderKitInput = Omit<OrderKit, 'id' | 'createdAt' | 'updatedAt'>

/** Shared switch-config generator settings: the house base-config template (with
 *  {{TOKENS}}) + the admin login baked into every generated config. */
export interface SwitchConfigSettings {
  baseTemplate: string
  adminUser: string
  /** kept on this computer, never in the shared library */
  adminPassword: string
  monitoring: SwitchMonitoring
}

/** What a switch needs to report to the Status Monitor stack. */
export interface SwitchMonitoring {
  /** syslog server IPs, comma or space separated; saved with the show, since the
   *  monitoring PC's address changes per show network */
  logServers: string
  syslogPort: number
  /** read-only SNMP community the monitoring PC polls with; kept on this computer */
  snmpCommunity: string
  /** M4300 firmware 12 refuses the one-line community command */
  m4300Snmp: boolean
  /** PoE traps and an 85% usage threshold: leave off on non-PoE switches */
  poeAlerts: boolean
}

/** Each order column's name, its short PDF header, whether it's a centered number,
 *  and its default width (shared by the export and the format editor). */
export const ORDER_COLUMN_META: Record<
  OrderColumnKey,
  { label: string; short: string; num: boolean; width: number }
> = {
  category: { label: 'Category', short: 'Category', num: false, width: 16 },
  item: { label: 'Item', short: 'Item', num: false, width: 28 },
  manufacturer: { label: 'Manufacturer', short: 'Manufacturer', num: false, width: 18 },
  model: { label: 'Model', short: 'Model', num: false, width: 18 },
  requested: { label: 'Requested', short: 'Req', num: true, width: 10 },
  previous: { label: 'Qty at last export', short: 'Old qty', num: true, width: 10 },
  received: { label: 'Received', short: 'Recv', num: true, width: 10 },
  outstanding: { label: 'Outstanding', short: 'Out', num: true, width: 10 },
  notes: { label: 'Notes', short: 'Notes', num: false, width: 24 }
}

/** Text sizes the old density setting stood for. */
export const DENSITY_FONT_SIZE = { compact: 10.5, normal: 12, large: 13.5 } as const

/** A fresh column set for a new format (sensible defaults, all common ones on). */
export function defaultOrderColumns(): OrderColumn[] {
  const on = new Set<OrderColumnKey>([
    'item',
    'manufacturer',
    'model',
    'requested',
    'received',
    'outstanding',
    'notes'
  ])
  return (Object.keys(ORDER_COLUMN_META) as OrderColumnKey[]).map((key) => ({
    key,
    show: on.has(key),
    width: ORDER_COLUMN_META[key].width
  }))
}

// ---- App updates ----------------------------------------------------------

/** Where the update flow currently is. Drives the Settings → Updates panel. */
export type UpdatePhase =
  'idle' | 'checking' | 'available' | 'not-available' | 'downloading' | 'downloaded' | 'error'

/** A release newer than the running app (from the GitHub Releases feed). */
export interface UpdateInfo {
  version: string
  /** the GitHub release body as HTML (the patch notes); null if none supplied */
  releaseNotes: string | null
  /** ISO date string, if the feed provided one */
  releaseDate: string | null
}

/** Full snapshot the renderer renders — pushed on every state change and
 *  returned by updates.getState()/check(). */
export interface UpdateStatus {
  phase: UpdatePhase
  /** the version the app is currently running */
  currentVersion: string
  /** the available/downloaded update when phase says there is one */
  info: UpdateInfo | null
  /** human-readable message when phase === 'error' */
  error: string | null
  /** download progress 0–100 (Windows self-install only) */
  percent: number | null
  /** true on Windows (can download + restart-to-install); false on unsigned
   *  macOS (we open the download page instead) */
  canSelfInstall: boolean
}

// ---- Show Server (LAN web server) -----------------------------------------

/** State of the embedded LAN web server, pushed on every change and returned by
 *  server.getState(). */
export interface ServerStatus {
  /** is the HTTP server currently listening */
  running: boolean
  /** persisted per-machine preference: auto-start on launch + stay on */
  enabled: boolean
  /** the TCP port it listens on */
  port: number
  /** reachable URLs — one per non-internal IPv4 LAN interface */
  urls: string[]
  /** how many distinct sessions are currently signed in */
  clientCount: number
  /** how many of those are other Device Manager computers that joined this show */
  appClients: number
  /** human-readable message when the server failed to start */
  error: string | null
}

/** The two show-level access PINs (blank crew PIN = crew area is open). */
export interface ServerPins {
  crew: string
  manager: string
}

/** Where this computer drops cable-label CSVs for VectorLabel, and whether it exists. */
export interface LabelFolderState {
  path: string
  found: boolean
}

// ---- Host VLAN config generator -------------------------------------------

/** One network on a host NIC config (mirrors the PowerShell $DefaultVlans entry). */
export interface VlanEntry {
  name: string
  vlanId: number
  /** false for the ONE untagged/native network; true for tagged VLANs */
  tagged: boolean
  /** use DHCP (the IP fields are ignored when true) */
  dhcp: boolean
  ipAddress: string | null
  prefixLength: number
  gateway: string | null
  dnsServers: string[]
}

/** A saved host configuration → a generated PowerShell VLAN-trunk script. */
export interface HostConfig {
  id: number
  name: string
  /** the Hyper-V external switch name (script default) */
  switchName: string
  vlans: VlanEntry[]
  createdAt: string
  updatedAt: string
}

export type HostConfigInput = Omit<HostConfig, 'id' | 'createdAt' | 'updatedAt'>

// ---- Patching (ConnectCAD circuit report) ---------------------------------

/** One cable/circuit from a Vectorworks ConnectCAD "Circuit Report": a run from
 *  a source device+socket to a destination device+socket. The geometry/identity
 *  fields come from the imported report; patched/tested/notes are tracked here
 *  (the drawing is the source of truth for which circuits exist). */
export interface Circuit {
  id: number
  /** the report's cable Number (e.g. U9002); may be blank for some circuits */
  cableNumber: string
  /** signal type: LAN, 3GV, HDMI, KVM NET, PWR, USB, OPT, … */
  signal: string
  /** estimated length as the report gives it ("---", "150", …) */
  estLength: string
  srcName: string
  srcSocket: string
  srcConnector: string
  srcRack: string
  srcRackU: string
  srcSlot: string
  dstName: string
  dstSocket: string
  dstConnector: string
  dstRack: string
  dstRackU: string
  dstSlot: string
  /** source end physically patched */
  srcPatched: boolean
  /** destination end physically patched */
  dstPatched: boolean
  /** signal confirmed / verified end-to-end (implies both ends patched) */
  tested: boolean
  notes: string | null
  createdAt: string
  updatedAt: string
}

/** The crew-editable status on a circuit. The repository enforces the rule that
 *  `tested` implies both ends patched, and that un-patching an end clears
 *  `tested` — so callers can send intent and trust the normalized result. */
export interface CircuitStatusInput {
  srcPatched: boolean
  dstPatched: boolean
  tested: boolean
  notes: string | null
}

/** Summary returned after importing a circuit report. */
/** What Import ShowSandbox show… did to the open project. */
export interface ShowSandboxImportResult {
  showName: string
  devicesAdded: number
  /** already in the project by name: only empty fields were filled */
  devicesMatched: number
  portsAdded: number
  subnetsAdded: number
  bundlesAdded: number
  cablesAdded: number
  /** a cable with that name was already in its bundle */
  cablesSkipped: number
  /** new rows on the Patching page */
  circuitsAdded: number
  /** already on the Patching page (e.g. from a ConnectCAD report): left exactly as they were */
  circuitsKept: number
  warnings: string[]
}

export interface CircuitImportResult {
  added: number
  updated: number
  removed: number
  total: number
}

// ---- Shop orders (equipment purchasing / receiving) -----------------------

/** One line on a shop order: a piece of equipment, how many were ordered, and
 *  how many have arrived. Outstanding = quantity - received. */
export interface OrderItem {
  name: string
  manufacturer: string | null
  modelNumber: string | null
  /** grouping, from the shared device-category list */
  category: string | null
  quantity: number
  received: number
  notes: string | null
}

/** A cable line on an order: a type at a specific length, with a quantity. */
export interface CableOrderItem {
  cableType: string
  length: string
  quantity: number
  received: number
  notes: string | null
}

export interface ShopOrder {
  id: number
  /** order name or number */
  name: string
  /** supplier / where it's coming from */
  vendor: string | null
  /** free-form order date */
  orderDate: string | null
  notes: string | null
  items: OrderItem[]
  /** cable lines (type · length · quantity), kept separate from equipment */
  cables: CableOrderItem[]
  /** when this order was last exported (for the change-highlight baseline) */
  lastExportAt: string | null
  createdAt: string
  updatedAt: string
}

export type ShopOrderInput = Omit<ShopOrder, 'id' | 'createdAt' | 'updatedAt' | 'lastExportAt'>

// ---- Case label templates (Uline S-19323, 8.5" x 5.5", 2-up) --------------

/** One user-defined field on a case label: a caption + its value. (legacy layout) */
export interface LabelField {
  label: string
  value: string
}

/** A freely-positioned element on the label canvas. Geometry is in INCHES on
 *  the 8.5" x 5.5" label (origin top-left). */
export interface LabelElement {
  id: string
  /** text/rect/line are freeform; showname/logo bind to the project's show name + logo */
  type: 'text' | 'rect' | 'line' | 'showname' | 'logo'
  x: number
  y: number
  w: number
  h: number
  /** text elements */
  text?: string
  fontSize?: number // points
  bold?: boolean
  align?: 'left' | 'center' | 'right'
  /** vertical alignment of text within its box (default 'top') */
  valign?: 'top' | 'middle' | 'bottom'
  /** wrap long lines inside the box (default true); false = single line, clipped */
  wrap?: boolean
  /** shrink text to fit the box when it's too big (never grows past fontSize) */
  autoSize?: boolean
  /** text color / line color / rect border color */
  color?: string | null
  /** rect fill (null = transparent). `BUNDLE_COLOR` = the cable's bundle color (stickers). */
  fill?: string | null
  /** rect border / line thickness, in points */
  borderWidth?: number
}

export interface LabelTemplate {
  id: number
  /** template name (not printed) */
  name: string
  /** the big line printed on the label (legacy fixed layout) */
  title: string
  /** hex color for the accent band; null = none (legacy fixed layout) */
  color: string | null
  /** print the project's show name along the top (legacy fixed layout) */
  showName: boolean
  /** legacy fixed-layout fields (used only when `elements` is empty) */
  fields: LabelField[]
  /** freeform layout — when non-empty, this is what prints */
  elements: LabelElement[]
  createdAt: string
  updatedAt: string
}

export type LabelTemplateInput = Omit<LabelTemplate, 'id' | 'createdAt' | 'updatedAt'>

// ---- Cable loom stickers ------------------------------------------------------

/** A label's box on the sheet, in inches from the page's top-left corner. */
export interface StickerRect {
  x: number
  y: number
  w: number
  h: number
}

/** A sticker sheet (e.g. OnlineLabels OL25): page size + every label's position. */
export interface StickerSheet {
  id: number
  name: string
  pageW: number
  pageH: number
  /** labels in print order (row by row, left to right) */
  labels: StickerRect[]
  /** rounded label corners (only affects the test-page outlines) */
  rounded: boolean
  /** printer calibration nudge, in inches (+x right, +y down) */
  offsetX: number
  offsetY: number
  /** the file it was imported from */
  source: string
}

export type StickerSheetInput = Omit<StickerSheet, 'id'>

/** A sticker layout for one sheet type. Elements are in inches on one label. */
export interface StickerDesign {
  id: number
  name: string
  sheetId: number
  elements: LabelElement[]
}

export type StickerDesignInput = Omit<StickerDesign, 'id'>

export interface PrintStickersOptions {
  designId: number
  bundleIds: number[]
  /** 0-based index of the first unused label on the sheet */
  startAt: number
  /** stickers per cable: 2 = one for each end */
  perCable: number
  markLabeled: boolean
}

// ---- Cases (what's packed in each case) -----------------------------------

/** A key/value detail on a case (e.g. Truck # = 12). */
export interface CaseField {
  label: string
  value: string
}

/** A physical case and what's packed in it. Prints to a label via a template:
 *  template text tokens {Case}, {Contents}, {Show}, or {FieldName} are filled in. */
export interface PackCase {
  id: number
  name: string
  fields: CaseField[]
  /** what's inside (free text, one item per line) */
  contents: string
  notes: string | null
  createdAt: string
  updatedAt: string
}

export type PackCaseInput = Omit<PackCase, 'id' | 'createdAt' | 'updatedAt'>

// ---- Crew + trucking schedule -----------------------------------------------

export type CrewRateType = 'day' | 'hourly'

/** How someone is paid. Hourly pay goes to `otMultiplier`× after `otAfterHours` a day. */
export interface CrewRates {
  rateType: CrewRateType
  dayRate: number
  hourlyRate: number
  otAfterHours: number
  otMultiplier: number
}

/** A person in the shared crew directory (library.json — never committed to git). */
export interface CrewMember extends CrewRates {
  id: number
  name: string
  role: string
  phone: string
  email: string
  notes: string
}

export type CrewMemberInput = Omit<CrewMember, 'id'>

/** One day on someone's show calendar. Times are "HH:MM"; an end before the call wraps past midnight. */
export interface CrewDay {
  status: 'work' | 'off'
  call: string
  end: string
}

/** A directory person booked on this show, with this show's rates and their days by "YYYY-MM-DD". */
export interface CrewAssignment extends CrewRates {
  id: number
  crewId: number
  role: string
  days: Record<string, CrewDay>
  notes: string
}

export type CrewAssignmentInput = Omit<CrewAssignment, 'id'>

/** The show's schedule window + a phase label (load-in, tech, show…) per date. */
export interface ScheduleMeta {
  start: string
  end: string
  phases: Record<string, string>
}

/** A generated file to save: a PNG data URL, or any other file's bytes. */
export interface ImageFile {
  name: string
  data: string | Uint8Array
}

/** A tile of an LED wall, counted from 0 at the top left, seen from the front. */
export interface WallTile {
  col: number
  row: number
}

/** A test pattern image for an LED wall or a projector (per show). */
export interface TestPattern {
  id: number
  name: string
  kind: 'wall' | 'projector'
  /** projector only: the signal resolution */
  width: number
  height: number
  /** wall only, from here to tilesPerPort: tile counts, pixels per tile and the planned data route */
  cols: number
  rows: number
  tileWidth: number
  tileHeight: number
  /** the first tile's corner, seen from the front */
  start: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
  direction: 'columns' | 'rows'
  snake: boolean
  tilesPerPort: number
  /** true: the data route is `dataRuns`, not worked out from start / direction / snake / tilesPerPort */
  dataByHand: boolean
  /** hand-drawn runs: the tiles of each run in cable order */
  dataRuns: WallTile[][]
  powerRuns: WallTile[][]
  showRoute: boolean
  showPower: boolean
  showTileLabels: boolean
  showName: boolean
  showShowLogo: boolean
  showCompanyLogo: boolean
  /** video only: a line moving top to bottom / left to right, once per loop of `loopSeconds` */
  scanHorizontal: boolean
  scanVertical: boolean
  loopSeconds: number
}

export type TestPatternInput = Omit<TestPattern, 'id'>

/** One key of a button layout. */
export interface ButtonKey {
  /** the page keys are Companion's own: it draws and runs them */
  kind: 'button' | 'pageup' | 'pagenum' | 'pagedown'
  text: string
  /** Companion's font size, for a 72 px key */
  size: number
  color: string
  background: string
  /** a Material Design icon's export name (`mdiProjector`), '' = none */
  icon: string
  iconColor: string
  /** own picture instead of an icon (PNG data URL) */
  image: string | null
  /** the picture covers the whole button, with the text on top of it */
  fill?: boolean
  /** color of a label strip across the bottom, behind the text; unset = none */
  strip?: string
}

/** The user's folder of button pictures: paths inside it, with `/`. */
export interface IconFolder {
  folder: string
  files: string[]
  error?: string
}

/** One page of buttons for a Stream Deck or other surface (per show). */
export interface ButtonLayout {
  id: number
  name: string
  cols: number
  rows: number
  /** used keys by "row/col", counted from 0 at the top left; ones outside the grid are kept but not shown */
  keys: Record<string, ButtonKey>
}

export type ButtonLayoutInput = Omit<ButtonLayout, 'id'>

export interface Truck {
  id: number
  name: string
  vendor: string
  size: string
  cost: number
  contact: string
  notes: string
}

export type TruckInput = Omit<Truck, 'id'>

export type TripKind = 'delivery' | 'load-in' | 'load-out' | 'return' | 'other'

/** A truck run: when, from → to, who's driving, its dock slot and which packed cases ride on it. */
export interface TruckTrip {
  id: number
  truckId: number | null
  kind: TripKind
  date: string
  /** depart → arrive, "HH:MM" */
  departTime: string
  arriveTime: string
  /** dock slot at the destination, "HH:MM" */
  dockStart: string
  dockEnd: string
  /** place names (e.g. "Shop", "Venue") + full street addresses */
  origin: string
  originAddress: string
  destination: string
  destinationAddress: string
  driver: string
  phone: string
  /** who the driver contacts on arrival */
  contactName: string
  contactPhone: string
  status: 'planned' | 'confirmed' | 'done'
  caseIds: number[]
  notes: string
}

export type TruckTripInput = Omit<TruckTrip, 'id'>

// ---- Lighting -----------------------------------------------------------------

/** A lighting fixture (one Vectorworks Lighting Device). The row id is the
 *  Lightwright_ID handed to Vectorworks through the exchange file. */
export interface Fixture {
  id: number
  /** Vectorworks' UID, e.g. "1006.1.1.0.1"; '' for none */
  vwUid: string
  position: string
  unit: string
  instType: string
  /** DMX mode — app-only, picks the footprint from Fixture types */
  mode: string
  purpose: string
  /** channels are text in Vectorworks; sorted numerically where they are numbers */
  channel: string
  universe: number | null
  address: number | null
  /** Vectorworks DMX system letter (A–F) */
  system: string
  color: string
  gobo1: string
  gobo2: string
  accessories: string
  wattage: string
  dimmer: string
  circuitName: string
  circuitNumber: string
  mark: string
  userFields: string[]
  notes: string
  /** everything Vectorworks last sent for this fixture (symbol, layer, X/Y/Z…), written back as-is apart from our edits */
  vw: Record<string, string>
}

export type FixtureInput = Omit<Fixture, 'id'>

/** A DMX mode of a fixture type and how many addresses it takes. */
export interface FixtureMode {
  name: string
  footprint: number
}

/** Shared across shows (library): matched to fixtures by instType. */
export interface FixtureType {
  name: string
  modes: FixtureMode[]
}

/** Per-show lighting settings (project meta "lighting"). */
export interface LightingSettings {
  /** the Vectorworks exchange .xml; '' = the one named after the open show */
  exchangePath: string
  syncOn: boolean
  /** universe number → the DMX/sACN node (a device) it comes out of */
  universes: Record<string, { deviceId: number | null; label: string }>
}

export interface LightingSyncStatus {
  path: string
  found: boolean
  syncOn: boolean
  /** ISO times of the last read from / write to Vectorworks */
  lastIn: string | null
  lastOut: string | null
  /** we wrote changes and Vectorworks hasn't picked them up yet */
  waitingForVw: boolean
  error: string | null
}

/** A sub-editor row's save, called by a modal's "Save changes" so it flushes
 *  every child row (ports/cables), not just the top-level fields. */
export type RowSaver = () => Promise<{ ok: boolean; error?: string }>

export interface SacnAdapter {
  /** e.g. en0, Ethernet 2 */
  name: string
  address: string
  netmask: string
}

/** Program › sACN: what this computer hears on the network (E1.31, port 5568). */
export interface SacnSnapshot {
  listening: boolean
  /** the adapter address listened on; '' = every adapter */
  adapter: string
  /** e.g. the port is taken by another app; '' when fine */
  error: string
  port: number
  /** each sending system, keyed by its sACN CID */
  sources: {
    cid: string
    name: string
    ip: string
    /** universes it's sending data on right now */
    sending: number[]
    /** universes its discovery packets list (may include ones not joined yet) */
    announced: number[]
  }[]
  universes: {
    universe: number
    /** highest priority first — the one a receiver follows */
    sources: {
      cid: string
      name: string
      ip: string
      priority: number
      rate: number
      preview: boolean
    }[]
    /** 512 levels (0–255) from the top source; null if it only sent non-level start codes */
    levels: number[] | null
  }[]
}

export interface VwDeviceManagerApi {
  subnets: {
    list: () => Promise<Subnet[]>
    create: (input: SubnetInput) => Promise<Subnet>
    update: (id: number, input: SubnetInput) => Promise<Subnet>
    remove: (id: number) => Promise<void>
  }
  devices: {
    list: () => Promise<Device[]>
    create: (input: DeviceInput) => Promise<SaveDeviceResult>
    update: (id: number, input: DeviceInput) => Promise<SaveDeviceResult>
    remove: (id: number) => Promise<void>
    /** save (or clear, with null) a computer's wallpaper setup */
    setWallpaper: (id: number, config: WallpaperConfig | null) => Promise<void>
    /** save (or clear, with null) a projector's settings */
    setProjector: (id: number, config: ProjectorConfig | null) => Promise<void>
    /** save (or clear, with null) which software-library installers a computer gets */
    setSoftware: (id: number, packageIds: number[] | null) => Promise<void>
  }
  /** Save a projector's MMCS command list CSV. Returns the path, or null if cancelled. */
  projector: {
    saveCommands: (deviceId: number) => Promise<string | null>
  }
  /** Cable loom stickers: sheet types + designs (shared library) and printing. */
  stickers: {
    sheets: () => Promise<StickerSheet[]>
    saveSheet: (id: number | null, input: StickerSheetInput) => Promise<StickerSheet>
    removeSheet: (id: number) => Promise<void>
    designs: () => Promise<StickerDesign[]>
    saveDesign: (id: number | null, input: StickerDesignInput) => Promise<StickerDesign>
    removeDesign: (id: number) => Promise<void>
    /** stickers for the given looms → PDF; returns the path, or null if cancelled */
    print: (opts: PrintStickersOptions) => Promise<string | null>
    /** the sheet's label outlines on plain paper, for checking printer alignment */
    printTest: (sheetId: number) => Promise<string | null>
  }
  /** Crew: the shared directory (library.json) + this show's bookings and schedule window. */
  crew: {
    directory: () => Promise<CrewMember[]>
    createMember: (input: CrewMemberInput) => Promise<CrewMember>
    updateMember: (id: number, input: CrewMemberInput) => Promise<CrewMember>
    removeMember: (id: number) => Promise<void>
    assignments: () => Promise<CrewAssignment[]>
    assign: (input: CrewAssignmentInput) => Promise<CrewAssignment>
    updateAssignment: (id: number, input: CrewAssignmentInput) => Promise<CrewAssignment>
    unassign: (id: number) => Promise<void>
    getSchedule: () => Promise<ScheduleMeta>
    setSchedule: (meta: ScheduleMeta) => Promise<void>
  }
  /** Trucking: trucks and the trips they run (per show). */
  trucking: {
    trucks: () => Promise<Truck[]>
    saveTruck: (id: number | null, input: TruckInput) => Promise<Truck>
    removeTruck: (id: number) => Promise<void>
    trips: () => Promise<TruckTrip[]>
    saveTrip: (id: number | null, input: TruckTripInput) => Promise<TruckTrip>
    removeTrip: (id: number) => Promise<void>
  }
  /** Stream Deck pages for Bitfocus Companion (per show). */
  buttonLayouts: {
    list: () => Promise<ButtonLayout[]>
    save: (id: number | null, input: ButtonLayoutInput) => Promise<ButtonLayout>
    remove: (id: number) => Promise<void>
  }
  /** LED wall and projector test patterns (per show). */
  testPatterns: {
    list: () => Promise<TestPattern[]>
    save: (id: number | null, input: TestPatternInput) => Promise<TestPattern>
    remove: (id: number) => Promise<void>
  }
  /** Lighting fixtures (per show). Which fixtures exist comes from the drawing. */
  fixtures: {
    list: () => Promise<Fixture[]>
    save: (id: number, input: FixtureInput) => Promise<Fixture>
  }
  /** Per-show lighting settings + the live Vectorworks sync (Lightwright exchange file). */
  lighting: {
    get: () => Promise<LightingSettings>
    setUniverse: (universe: number, deviceId: number | null, label: string) => Promise<void>
    syncStatus: () => Promise<LightingSyncStatus>
    setSync: (on: boolean) => Promise<LightingSyncStatus>
    /** pick a different exchange .xml */
    chooseFile: () => Promise<LightingSyncStatus>
    onSyncStatus: (cb: (status: LightingSyncStatus) => void) => () => void
  }
  /** Shared fixture types: DMX modes + footprints. Saving a type with no modes removes it. */
  fixtureTypes: {
    list: () => Promise<FixtureType[]>
    save: (type: FixtureType) => Promise<FixtureType[]>
  }
  /** Shared paperwork templates (every templated export's layout + your own) + export. */
  paperwork: {
    list: () => Promise<PaperworkTemplate[]>
    saveAll: (list: PaperworkTemplate[]) => Promise<PaperworkTemplate[]>
    /** the rows a source lists in the open show (for the preview) */
    records: (source: PaperworkSource) => Promise<object[]>
    /** saves a file the user picks and opens it; null = cancelled */
    export: (t: PaperworkTemplate, format: 'pdf' | 'xlsx' | 'csv') => Promise<string | null>
  }
  /** Shared library of Windows installers + per-computer install kits. */
  software: {
    list: () => Promise<SoftwarePackage[]>
    create: (input: SoftwarePackageInput) => Promise<SoftwarePackage>
    update: (id: number, input: SoftwarePackageInput) => Promise<SoftwarePackage>
    remove: (id: number) => Promise<void>
    /** native file picker for an .exe / .msi; null if cancelled */
    pickInstaller: () => Promise<string | null>
    /** write a computer's setup folder (installers + Install.ps1/.bat) to a folder the user picks */
    buildKit: (deviceId: number) => Promise<BuildKitResult | null>
  }
  /** Save generated images and videos to a folder the user picks. Returns how many
   *  were written, or -1 if they cancelled. */
  wallpapers: {
    save: (files: ImageFile[]) => Promise<number>
  }
  ports: {
    create: (deviceId: number, input: PortInput) => Promise<SavePortResult>
    update: (id: number, input: PortInput) => Promise<SavePortResult>
    remove: (id: number) => Promise<void>
    setTaggedVlans: (id: number, subnetIds: number[]) => Promise<void>
    /** mark this port the device's main access route (or clear it) */
    setPrimary: (id: number, isPrimary: boolean) => Promise<void>
    /** flag this jack as not used for the network (or restore it) */
    setUnused: (id: number, isUnused: boolean) => Promise<void>
    /** set/clear the LAG name grouping switch ports into one logical link */
    setLag: (id: number, lagGroup: string | null) => Promise<void>
  }
  /** ConnectCAD socket "signal" values the sync scripts treat as network ports. */
  networkSignals: {
    list: () => Promise<string[]>
    add: (signal: string) => Promise<string[]>
    remove: (signal: string) => Promise<string[]>
  }
  bundles: {
    list: () => Promise<Bundle[]>
    create: (input: BundleInput) => Promise<Bundle>
    update: (id: number, input: BundleInput) => Promise<Bundle>
    remove: (id: number) => Promise<void>
    /** copy a bundle + its cables into a new "(copy)" bundle */
    duplicate: (id: number) => Promise<Bundle | null>
  }
  cables: {
    create: (bundleId: number, input: CableInput) => Promise<Cable>
    update: (id: number, input: CableInput) => Promise<Cable>
    remove: (id: number) => Promise<void>
  }
  /** Shared cable-type library (universal across projects). */
  cableTypes: {
    list: () => Promise<CableType[]>
    add: (input: CableTypeInput) => Promise<CableType[]>
    remove: (name: string) => Promise<CableType[]>
  }
  /** Shared device-category list (universal across projects) for grouping devices. */
  deviceCategories: {
    list: () => Promise<string[]>
    add: (name: string) => Promise<string[]>
    remove: (name: string) => Promise<string[]>
  }
  /** Project files: one project (database) is active at a time; these switch it.
   *  A null result means the user cancelled the dialog. */
  projects: {
    current: () => Promise<ProjectInfo | null>
    recent: () => Promise<ProjectInfo[]>
    new: () => Promise<ProjectInfo | null>
    open: () => Promise<ProjectInfo | null>
    openRecent: (path: string) => Promise<ProjectInfo | null>
    saveCopyAs: () => Promise<ProjectInfo | null>
    reveal: () => Promise<void>
    /** join a show another computer has open (its Show Server address + Manager PIN) */
    join: (address: string, pin: string) => Promise<ProjectInfo | { error: string }>
    /** shows whose Show Server is announcing itself on the LAN (call repeatedly while looking) */
    discover: () => Promise<DiscoveredShow[]>
    stopDiscover: () => Promise<void>
    /** stop viewing the shared show; returns the local project again */
    leave: () => Promise<ProjectInfo | null>
  }
  /** Fires when another process (a Vectorworks script) writes to the open
   *  project file, so the UI can auto-refresh. Returns an unsubscribe fn. */
  onDataChanged: (cb: () => void) => () => void
  /** Export bundles/cables to a file; returns the saved path (or null if the
   *  user cancelled the save dialog). Opens the file after saving. */
  exports: {
    run: (opts: ExportOptions) => Promise<string | null>
  }
  /** Per-project (per-show) logo, a data URL stamped onto paperwork. */
  showLogo: {
    get: () => Promise<string | null>
    set: (dataUrl: string | null) => Promise<void>
  }
  /** Per-project (per-show) name, stamped onto paperwork headers/footers. */
  showName: {
    get: () => Promise<string | null>
    set: (name: string | null) => Promise<void>
  }
  /** Your company's letterhead (shared across all projects), stamped on paperwork. */
  companyLogo: {
    get: () => Promise<string | null>
    set: (dataUrl: string | null) => Promise<void>
  }
  library: {
    location(): Promise<LibraryLocation>
    chooseFolder(): Promise<LibraryLocation | null>
    useLocal(): Promise<LibraryLocation>
  }
  companyName: {
    get: () => Promise<string | null>
    set: (name: string | null) => Promise<void>
  }
  /** The header on every PDF, shared by every show. */
  paperworkHeader: {
    get: () => Promise<PaperworkHeader>
    set: (h: PaperworkHeader) => Promise<PaperworkHeader>
  }
  /** Provisioning checklist steps, shared by every show; set(null) restores the defaults. */
  checklistSteps: {
    get: () => Promise<ChecklistStep[]>
    set: (steps: ChecklistStep[] | null) => Promise<ChecklistStep[]>
  }
  /** How exported tables look (Excel + PDF), shared by every show. */
  tableStyle: {
    get: () => Promise<TableStyle>
    set: (style: TableStyle) => Promise<TableStyle>
  }
  /** Shared switch-config generator settings (base template + admin login). */
  switchConfig: {
    get: () => Promise<SwitchConfigSettings>
    set: (input: SwitchConfigSettings) => Promise<void>
    /** A switch's full config, admin login included (USB console programming). */
    generate: (deviceId: number) => Promise<string>
  }
  /** App auto-update, surfaced in Settings → Updates. `check` triggers a check
   *  and resolves with the resulting status; live changes also arrive via
   *  onUpdateStatus. `download` self-downloads on Windows / opens the Releases
   *  page on macOS; `install` restarts to apply (Windows only). autoCheck is a
   *  per-machine preference (checks on launch when true). */
  updates: {
    getState: () => Promise<UpdateStatus>
    check: () => Promise<UpdateStatus>
    download: () => Promise<void>
    install: () => Promise<void>
    getAutoCheck: () => Promise<boolean>
    setAutoCheck: (value: boolean) => Promise<boolean>
  }
  /** Fires whenever the update status changes. Returns an unsubscribe fn. */
  onUpdateStatus: (cb: (status: UpdateStatus) => void) => () => void
  /** The embedded LAN "Show Server" that crew reach from their own devices.
   *  enabled is a per-machine preference (which computer is the server); the
   *  crew/manager PINs are per-show (stored in the project). */
  server: {
    getState: () => Promise<ServerStatus>
    /** turn the server on/off (persists the preference + starts/stops now) */
    setEnabled: (value: boolean) => Promise<ServerStatus>
    /** change the port (persists + restarts if running) */
    setPort: (port: number) => Promise<ServerStatus>
    getPins: () => Promise<ServerPins>
    setPins: (pins: ServerPins) => Promise<void>
    /** a PNG data-URL QR of the primary connect URL (null when not running) */
    connectQr: () => Promise<string | null>
    getLabelFolder: () => Promise<LabelFolderState>
    chooseLabelFolder: () => Promise<LabelFolderState>
  }
  /** Fires whenever the server status changes. Returns an unsubscribe fn. */
  onServerStatus: (cb: (status: ServerStatus) => void) => () => void
  /** Saved host VLAN configs + generating their PowerShell scripts. */
  configs: {
    list: () => Promise<HostConfig[]>
    create: (input: HostConfigInput) => Promise<HostConfig>
    update: (id: number, input: HostConfigInput) => Promise<HostConfig>
    remove: (id: number) => Promise<void>
    /** generate the .ps1 for this config and save it (returns path, or null if cancelled) */
    generate: (id: number) => Promise<string | null>
    /** export the VLAN list as JSON for the host VlanManager tool (returns path, or null) */
    exportJson: (id: number) => Promise<string | null>
  }
  /** the standalone host VLAN Manager scripts (bundled in the app) */
  vlanManager: {
    /** write both scripts into "<picked folder>/VLAN Manager"; returns that folder, or null */
    save: () => Promise<string | null>
  }
  /** Show › Status: which IPv4 addresses answer a ping from this computer */
  show: {
    ping: (ips: string[]) => Promise<Record<string, boolean>>
  }
  /** Program › sACN: listen while polled (also joins `watch` universes); stops 10 s after the last poll */
  sacn: {
    scan: (watch: number[], adapter: string) => Promise<SacnSnapshot>
    adapters: () => Promise<SacnAdapter[]>
    stop: () => Promise<void>
  }
  /** Shop orders: equipment purchasing + receiving tracking. */
  orders: {
    list: () => Promise<ShopOrder[]>
    create: (input: ShopOrderInput) => Promise<ShopOrder>
    update: (id: number, input: ShopOrderInput) => Promise<ShopOrder>
    remove: (id: number) => Promise<void>
  }
  /** Reusable export-format templates for shop-order / receiving documents. */
  orderFormats: {
    list: () => Promise<OrderExportFormat[]>
    create: (input: OrderExportFormatInput) => Promise<OrderExportFormat>
    update: (id: number, input: OrderExportFormatInput) => Promise<OrderExportFormat>
    remove: (id: number) => Promise<void>
  }
  /** Auto-add kits: adding an item matching a kit's trigger pulls its companions. */
  orderKits: {
    list: () => Promise<OrderKit[]>
    create: (input: OrderKitInput) => Promise<OrderKit>
    update: (id: number, input: OrderKitInput) => Promise<OrderKit>
    remove: (id: number) => Promise<void>
  }
  /** Case label templates → printed 2-up on Uline S-19323 (8.5"x5.5") sheets. */
  labels: {
    list: () => Promise<LabelTemplate[]>
    create: (input: LabelTemplateInput) => Promise<LabelTemplate>
    update: (id: number, input: LabelTemplateInput) => Promise<LabelTemplate>
    remove: (id: number) => Promise<void>
    /** render `copies` of the label to a PDF and save it (returns path, or null) */
    print: (id: number, copies: number) => Promise<string | null>
    /** print one label per case (filling the template's {tokens}); caseIds empty = all */
    printCases: (templateId: number, caseIds: number[]) => Promise<string | null>
  }
  /** Cases manager: organize what's packed in each case. */
  cases: {
    list: () => Promise<PackCase[]>
    create: (input: PackCaseInput) => Promise<PackCase>
    update: (id: number, input: PackCaseInput) => Promise<PackCase>
    remove: (id: number) => Promise<void>
  }
  /** Patching: circuits imported from a ConnectCAD circuit report, with
   *  per-circuit patched/tested/notes tracking. */
  circuits: {
    list: () => Promise<Circuit[]>
    setStatus: (id: number, input: Partial<CircuitStatusInput>) => Promise<Circuit>
    /** open a file dialog, import a circuit-report CSV, merge, return a summary */
    import: () => Promise<CircuitImportResult | null>
    /** remove all circuits (start over) */
    clear: () => Promise<void>
  }
  showSandbox: {
    /** open a file dialog, read a ShowSandbox show (.json), merge it into the project */
    import: () => Promise<ShowSandboxImportResult | null>
  }
  /** Timecode songs (per show); audio files live in "<project> Audio/" beside the .vwdm. */
  songs: {
    list: () => Promise<Song[]>
    /** copy audio files into the project's audio folder and add a song for each */
    add: (paths: string[]) => Promise<Song[]>
    /** open a file dialog for audio files; [] if cancelled */
    pick: () => Promise<string[]>
    /** a dropped File's path on disk */
    pathFor: (file: File) => string
    update: (song: Song) => Promise<Song>
    remove: (id: number) => Promise<void>
    audio: (id: number) => Promise<ArrayBuffer>
  }
  /** The user's own button pictures, from a folder on this computer. */
  iconFolder: {
    files: () => Promise<IconFolder>
    /** pick another folder (cancel keeps the current one) */
    choose: () => Promise<IconFolder>
    /** one picture as a data URL */
    read: (file: string) => Promise<string>
  }
  /** Bitfocus Companion's connections (its REST API), from this computer. */
  companion: {
    /** the API key itself never leaves the main process */
    getSettings: () => Promise<{ address: string; hasKey: boolean }>
    /** saves the address and key (blank = keep the saved key), then lists Companion's connections */
    check: (address: string, key: string) => Promise<CompanionConnection[]>
    send: (item: CompanionSend) => Promise<void>
  }
  /** The ETC Eos console (OSC over TCP), from this computer. */
  eos: {
    connect: (host: string) => Promise<void>
    disconnect: () => Promise<void>
    status: () => Promise<EosStatus>
    cues: (list: number) => Promise<EosCue[]>
    fire: (list: number, cue: string) => Promise<void>
    createCue: (list: number, cue: string) => Promise<void>
    /** move a cue's timecode event (HH:MM:SS:FF) */
    setTimecode: (list: number, cue: string, tc: string) => Promise<void>
    setScene: (list: number, cue: string, scene: string) => Promise<void>
    setLabel: (list: number, cue: string, label: string) => Promise<void>
    onStatus: (cb: (status: EosStatus) => void) => () => void
    /** a cue list changed on the console */
    onCues: (cb: (list: number) => void) => () => void
  }
  timecode: {
    getSettings: () => Promise<TimecodeSettings>
    setSettings: (s: TimecodeSettings) => Promise<void>
  }
}

// ---- Timecode (songs + Eos console) ------------------------------------------

export interface SongMarker {
  cue: string
  label: string
  /** seconds into the song */
  t: number
  /** made here with "+ Create cue" (an empty cue on the console) */
  created?: boolean
  /** 'note': a marker for the operator, never fired or sent to the console. Its `cue` is a
   *  made-up unique id (`note-…`) so moving/undo by cue still finds exactly this one. */
  kind?: 'note'
}

export interface Song {
  id: number
  title: string
  /** file name inside "<project> Audio/" beside the .vwdm */
  file: string
  order: number
  cueList: number
  offsetFrames: number
  durationSec: number
  markers: SongMarker[]
}

/** Project meta `timecode`; the console port is fixed at 3032 for now. */
export interface TimecodeSettings {
  host: string
  fps: Fps
}

// Eos console shapes (used by src/main/eos.ts and the renderer).
export type EosState = 'offline' | 'connecting' | 'connected' | 'error'
export interface EosStatus {
  state: EosState
  host: string
  version?: string
  error?: string
}
export interface EosCue {
  list: number
  cue: string
  label: string
  timecode: string | null
  uid: string
  /** the cue's Scene name ('' = none) */
  scene: string
}

/** Where this computer keeps the shared library. */
export interface LibraryLocation {
  path: string
  shared: boolean
  /** the chosen folder couldn't be reached at launch, so the local copy is in use */
  missing: boolean
}
