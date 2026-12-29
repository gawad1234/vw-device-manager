import { dbAll, dbGet, dbRun, lastInsertRowId, withTx } from './db'
import { isValidIpv4, ipInCidr, parseCidr } from '../shared/ip-utils'
import { NEW_PATTERN } from '../shared/test-pattern'
import type {
  Song,
  TimecodeSettings,
  Bundle,
  BundleInput,
  Cable,
  CableInput,
  CableOrderItem,
  Device,
  DeviceInput,
  DeviceWarning,
  HostConfig,
  HostConfigInput,
  LabelElement,
  LabelField,
  LabelTemplate,
  LabelTemplateInput,
  Circuit,
  CircuitStatusInput,
  CircuitImportResult,
  OrderColumn,
  OrderExportFormat,
  OrderExportFormatInput,
  OrderKit,
  KitAddon,
  ButtonLayout,
  ButtonLayoutInput,
  TestPattern,
  TestPatternInput,
  WallpaperConfig,
  ProjectorConfig,
  CrewAssignment,
  CrewAssignmentInput,
  ScheduleMeta,
  Fixture,
  FixtureInput,
  LightingSettings,
  Truck,
  TruckInput,
  TruckTrip,
  TruckTripInput,
  OrderItem,
  PackCase,
  PackCaseInput,
  CaseField,
  Port,
  PortInput,
  SaveDeviceResult,
  SavePortResult,
  ShopOrder,
  ShopOrderInput,
  Subnet,
  SubnetInput,
  VlanEntry
} from '../shared/types'
import { DENSITY_FONT_SIZE } from '../shared/types'

type Row = Record<string, unknown>
/** Bind values accepted for a positional `?` parameter (matches db.ts). */
type SqlValue = string | number | bigint | null | Uint8Array

function mapSubnet(row: Row): Subnet {
  return {
    id: row.id as number,
    name: row.name as string,
    cidr: row.cidr as string,
    vlan: (row.vlan as string | null) ?? null,
    gateway: (row.gateway as string | null) ?? null,
    notes: (row.notes as string | null) ?? null,
    createdAt: row.created_at as string
  }
}

function mapPort(row: Row, taggedSubnetIds: number[]): Port {
  return {
    id: row.id as number,
    deviceId: row.device_id as number,
    label: row.label as string,
    ipAddress: (row.ip_address as string | null) ?? null,
    untaggedSubnetId: (row.untagged_subnet_id as number | null) ?? null,
    taggedSubnetIds,
    vwSocketKey: (row.vw_socket_key as string | null) ?? null,
    isPrimary: Boolean(row.is_primary),
    isUnused: Boolean(row.is_unused),
    lagGroup: (row.lag_group as string | null) ?? null
  }
}

function mapDevice(row: Row, ports: Port[]): Device {
  return {
    id: row.id as number,
    name: row.name as string,
    deviceType: (row.device_type as string | null) ?? null,
    macAddress: (row.mac_address as string | null) ?? null,
    location: (row.location as string | null) ?? null,
    notes: (row.notes as string | null) ?? null,
    category: (row.category as string | null) ?? null,
    isSwitch: Boolean(row.is_switch),
    managementIp: (row.management_ip as string | null) ?? null,
    oobIp: (row.oob_ip as string | null) ?? null,
    wallpaper: parseWallpaper(row.wallpaper_json as string | null),
    projector: parseJson<ProjectorConfig>(row.projector_json as string | null),
    software: parseJson<number[]>(row.software_json as string | null),
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    ports
  }
}

function parseJson<T>(json: string | null): T | null {
  if (!json) return null
  try {
    return JSON.parse(json) as T
  } catch {
    return null
  }
}

const parseWallpaper = parseJson<WallpaperConfig>

export function setDeviceProjector(id: number, config: ProjectorConfig | null): void {
  dbRun(`UPDATE devices SET projector_json = ?, updated_at = datetime('now') WHERE id = ?`, [
    config ? JSON.stringify(config) : null,
    id
  ])
}

export function setDeviceSoftware(id: number, packageIds: number[] | null): void {
  dbRun(`UPDATE devices SET software_json = ?, updated_at = datetime('now') WHERE id = ?`, [
    packageIds ? JSON.stringify(packageIds) : null,
    id
  ])
}

export function setDeviceWallpaper(id: number, config: WallpaperConfig | null): void {
  dbRun(`UPDATE devices SET wallpaper_json = ?, updated_at = datetime('now') WHERE id = ?`, [
    config ? JSON.stringify(config) : null,
    id
  ])
}

function queryAll(sql: string, params: SqlValue[] = []): Row[] {
  return dbAll(sql, params) as Row[]
}

function queryOne(sql: string, params: SqlValue[] = []): Row | null {
  return (dbGet(sql, params) as Row | undefined) ?? null
}

// ---- Subnets ----------------------------------------------------------

export function listSubnets(): Subnet[] {
  return queryAll('SELECT * FROM subnets ORDER BY name COLLATE NOCASE').map(mapSubnet)
}

function getSubnetById(id: number): Subnet | null {
  const row = queryOne('SELECT * FROM subnets WHERE id = ?', [id])
  return row ? mapSubnet(row) : null
}

/** Refuse what can't work on a switch: a malformed range or an impossible VLAN. */
function checkSubnet(input: SubnetInput): void {
  if (input.cidr && !parseCidr(input.cidr)) {
    throw new Error(`"${input.cidr}" isn't a valid range. Use a form like 10.0.10.0/24.`)
  }
  const vlan = (input.vlan ?? '').trim()
  if (vlan && !(/^\d+$/.test(vlan) && Number(vlan) >= 1 && Number(vlan) <= 4093)) {
    throw new Error(`VLAN "${vlan}" must be a number from 1 to 4093.`)
  }
}

export function createSubnet(input: SubnetInput): Subnet {
  checkSubnet(input)
  dbRun(
    `INSERT INTO subnets (name, cidr, vlan, gateway, notes) VALUES (?, ?, ?, ?, ?)`,
    [input.name, input.cidr, input.vlan, input.gateway, input.notes]
  )
  const id = lastInsertRowId()
  return getSubnetById(id) as Subnet
}

export function updateSubnet(id: number, input: SubnetInput): Subnet {
  checkSubnet(input)
  dbRun(
    `UPDATE subnets SET name = ?, cidr = ?, vlan = ?, gateway = ?, notes = ? WHERE id = ?`,
    [input.name, input.cidr, input.vlan, input.gateway, input.notes, id]
  )
  return getSubnetById(id) as Subnet
}

export function deleteSubnet(id: number): void {
  withTx(() => {
    // A deleted subnet is dereferenced everywhere it was used (untagged +
    // tagged), so ports don't point at a phantom network.
    dbRun('UPDATE ports SET untagged_subnet_id = NULL WHERE untagged_subnet_id = ?', [id])
    dbRun('DELETE FROM port_tagged_vlans WHERE subnet_id = ?', [id])
    dbRun('DELETE FROM subnets WHERE id = ?', [id])
  })
}

// ---- Ports --------------------------------------------------------------

function taggedForPort(portId: number): number[] {
  return queryAll('SELECT subnet_id FROM port_tagged_vlans WHERE port_id = ? ORDER BY subnet_id', [
    portId
  ]).map((t) => t.subnet_id as number)
}

function portsForDevice(deviceId: number): Port[] {
  return queryAll('SELECT * FROM ports WHERE device_id = ? ORDER BY id', [deviceId]).map((r) =>
    mapPort(r, taggedForPort(r.id as number))
  )
}

function getPortById(id: number): Port | null {
  const row = queryOne('SELECT * FROM ports WHERE id = ?', [id])
  return row ? mapPort(row, taggedForPort(id)) : null
}

/**
 * Find any OTHER place this IP is already used, for conflict detection. An IP
 * is an IP: this spans both port IPs and the device-level switch IPs
 * (management / out-of-band), so nothing can be double-assigned anywhere.
 *
 * `exclude` skips the slot being saved: `portId` skips that one port row;
 * `deviceId` skips BOTH of a device's own mgmt/OOB rows (they get rewritten
 * together, and a mgmt-vs-OOB clash within one save is checked separately).
 */
function findIpUse(
  ip: string,
  exclude?: { portId?: number; deviceId?: number }
): { label: string; deviceName: string } | null {
  const rows = queryAll(
    `SELECT 'port' AS kind, p.id AS ref_id, p.label AS label, d.name AS device_name, d.id AS owner_id
       FROM ports p JOIN devices d ON d.id = p.device_id
      WHERE p.ip_address = ?
     UNION ALL
     SELECT 'device', id, 'Management IP', name, id FROM devices WHERE management_ip = ?
     UNION ALL
     SELECT 'device', id, 'Out-of-band IP', name, id FROM devices WHERE oob_ip = ?`,
    [ip, ip, ip]
  )
  const hit = rows.find((r) =>
    r.kind === 'port' && (r.ref_id as number) === exclude?.portId
      ? false
      : (r.owner_id as number) !== exclude?.deviceId
  )
  return hit ? { label: hit.label as string, deviceName: hit.device_name as string } : null
}

function buildPortWarnings(input: PortInput): DeviceWarning[] {
  const warnings: DeviceWarning[] = []
  if (!input.ipAddress) return warnings

  if (!isValidIpv4(input.ipAddress)) {
    warnings.push({
      type: 'invalid-ip',
      message: `"${input.ipAddress}" is not a valid IPv4 address.`
    })
    return warnings
  }

  if (input.untaggedSubnetId != null) {
    const subnet = getSubnetById(input.untaggedSubnetId)
    if (subnet && ipInCidr(input.ipAddress, subnet.cidr) === false) {
      warnings.push({
        type: 'ip-outside-subnet',
        message: `${input.ipAddress} is outside ${subnet.name}'s range (${subnet.cidr}).`
      })
    }
  }
  return warnings
}

export function createPort(deviceId: number, input: PortInput): SavePortResult {
  if (input.ipAddress) {
    const conflict = findIpUse(input.ipAddress)
    if (conflict) {
      return {
        port: null,
        warnings: [],
        error: `IP ${input.ipAddress} is already on "${conflict.deviceName}" (${conflict.label}).`
      }
    }
  }

  const warnings = buildPortWarnings(input)
  dbRun(
    `INSERT INTO ports (device_id, label, ip_address, untagged_subnet_id) VALUES (?, ?, ?, ?)`,
    [deviceId, input.label, input.ipAddress, input.untaggedSubnetId]
  )
  const id = lastInsertRowId()
  return { port: getPortById(id), warnings }
}

export function updatePort(id: number, input: PortInput): SavePortResult {
  if (input.ipAddress) {
    const conflict = findIpUse(input.ipAddress, { portId: id })
    if (conflict) {
      return {
        port: null,
        warnings: [],
        error: `IP ${input.ipAddress} is already on "${conflict.deviceName}" (${conflict.label}).`
      }
    }
  }

  const warnings = buildPortWarnings(input)
  dbRun(
    `UPDATE ports SET label = ?, ip_address = ?, untagged_subnet_id = ?, updated_at = datetime('now')
     WHERE id = ?`,
    [input.label, input.ipAddress, input.untaggedSubnetId, id]
  )
  // The native VLAN can't also be tagged on the same port.
  if (input.untaggedSubnetId != null) {
    dbRun('DELETE FROM port_tagged_vlans WHERE port_id = ? AND subnet_id = ?', [
      id,
      input.untaggedSubnetId
    ])
  }
  return { port: getPortById(id), warnings }
}

export function deletePort(id: number): void {
  withTx(() => {
    dbRun('DELETE FROM port_tagged_vlans WHERE port_id = ?', [id])
    dbRun('DELETE FROM ports WHERE id = ?', [id])
  })
}

/** Mark this port as its device's "main" access route (or clear it). At most one
 *  port per device is primary, so the others are cleared first. Used by the
 *  Device list export to pick the device's main IP + VLAN. */
export function setPrimaryPort(portId: number, isPrimary: boolean): void {
  withTx(() => {
    const row = queryOne('SELECT device_id FROM ports WHERE id = ?', [portId])
    if (!row) return
    dbRun('UPDATE ports SET is_primary = 0 WHERE device_id = ?', [row.device_id as number])
    if (isPrimary) dbRun('UPDATE ports SET is_primary = 1, is_unused = 0 WHERE id = ?', [portId])
  })
}

/** Flag a jack as not used for the network (hidden from schedules/labels/sync),
 *  or restore it. Marking a port unused also clears its "main" flag. */
export function setPortUnused(portId: number, isUnused: boolean): void {
  if (isUnused) dbRun('UPDATE ports SET is_unused = 1, is_primary = 0 WHERE id = ?', [portId])
  else dbRun('UPDATE ports SET is_unused = 0 WHERE id = ?', [portId])
}

/** Set (or clear, with null) the free-text LAG name grouping switch ports into one link. */
export function setPortLag(portId: number, lagGroup: string | null): void {
  dbRun('UPDATE ports SET lag_group = ? WHERE id = ?', [lagGroup?.trim() || null, portId])
}

/** Replace the port's tagged-VLAN set with exactly the given subnet ids. */
export function setPortTaggedVlans(portId: number, subnetIds: number[]): void {
  withTx(() => {
    dbRun('DELETE FROM port_tagged_vlans WHERE port_id = ?', [portId])
    for (const subnetId of subnetIds) {
      dbRun('INSERT OR IGNORE INTO port_tagged_vlans (port_id, subnet_id) VALUES (?, ?)', [
        portId,
        subnetId
      ])
    }
  })
}

// ---- Devices ------------------------------------------------------------

export function listDevices(): Device[] {
  return queryAll('SELECT * FROM devices ORDER BY name COLLATE NOCASE').map((r) =>
    mapDevice(r, portsForDevice(r.id as number))
  )
}

export function getDeviceById(id: number): Device | null {
  const row = queryOne('SELECT * FROM devices WHERE id = ?', [id])
  return row ? mapDevice(row, portsForDevice(id)) : null
}

/** The two switch IPs, normalized: only kept when the device is a switch, and
 *  trimmed to null when blank — so toggling switch off clears them. */
function switchIps(input: DeviceInput): { mgmt: string | null; oob: string | null } {
  if (!input.isSwitch) return { mgmt: null, oob: null }
  return {
    mgmt: input.managementIp?.trim() || null,
    oob: input.oobIp?.trim() || null
  }
}

/** Validate a switch's management/OOB IPs. A duplicate (or the two being equal)
 *  is a hard error; an unparseable IP is a non-blocking warning — same
 *  conventions ports use. `excludeDeviceId` skips the device's own rows. */
function checkSwitchIps(
  mgmt: string | null,
  oob: string | null,
  excludeDeviceId: number
): { error?: string; warnings: DeviceWarning[] } {
  const warnings: DeviceWarning[] = []
  if (mgmt && oob && mgmt === oob) {
    return { warnings, error: `Management IP and Out-of-band IP can't both be ${mgmt}.` }
  }
  const slots: Array<[string | null, string]> = [
    [mgmt, 'Management IP'],
    [oob, 'Out-of-band IP']
  ]
  for (const [ip, human] of slots) {
    if (!ip) continue
    const conflict = findIpUse(ip, { deviceId: excludeDeviceId })
    if (conflict) {
      return {
        warnings,
        error: `${human} ${ip} is already on "${conflict.deviceName}" (${conflict.label}).`
      }
    }
    if (!isValidIpv4(ip)) {
      warnings.push({ type: 'invalid-ip', message: `${human} "${ip}" is not a valid IPv4 address.` })
    }
  }
  return { warnings }
}

export function createDevice(input: DeviceInput): SaveDeviceResult {
  const { mgmt, oob } = switchIps(input)
  const check = checkSwitchIps(mgmt, oob, -1) // no id yet — nothing to exclude
  if (check.error) return { device: null, warnings: [], error: check.error }

  dbRun(
    `INSERT INTO devices (name, device_type, mac_address, location, notes, category, is_switch, management_ip, oob_ip)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.name,
      input.deviceType,
      input.macAddress,
      input.location,
      input.notes,
      input.category?.trim() || null,
      input.isSwitch ? 1 : 0,
      mgmt,
      oob
    ]
  )
  const id = lastInsertRowId()
  return { device: getDeviceById(id), warnings: check.warnings }
}

export function updateDevice(id: number, input: DeviceInput): SaveDeviceResult {
  const { mgmt, oob } = switchIps(input)
  const check = checkSwitchIps(mgmt, oob, id)
  if (check.error) return { device: null, warnings: [], error: check.error }

  dbRun(
    `UPDATE devices
     SET name = ?, device_type = ?, mac_address = ?, location = ?, notes = ?, category = ?,
         is_switch = ?, management_ip = ?, oob_ip = ?,
         updated_at = datetime('now')
     WHERE id = ?`,
    [
      input.name,
      input.deviceType,
      input.macAddress,
      input.location,
      input.notes,
      input.category?.trim() || null,
      input.isSwitch ? 1 : 0,
      mgmt,
      oob,
      id
    ]
  )
  return { device: getDeviceById(id), warnings: check.warnings }
}

/** Deleting a device clears its cable links, so first copy its name onto those
 *  cable ends as plain text: paperwork keeps saying what the cable went to. */
function keepCableEndNames(deviceId: number): void {
  for (const end of ['source', 'dest']) {
    dbRun(
      `UPDATE cables SET ${end}_text = COALESCE(NULLIF(${end}_text, ''),
         (SELECT d.name || COALESCE(' · ' || p.label, '')
            FROM devices d LEFT JOIN ports p ON p.id = cables.${end}_port_id
           WHERE d.id = cables.${end}_device_id))
       WHERE ${end}_device_id = ?`,
      [deviceId]
    )
  }
}

export function deleteDevice(id: number): void {
  withTx(() => {
    keepCableEndNames(id)
    dbRun(
      'DELETE FROM port_tagged_vlans WHERE port_id IN (SELECT id FROM ports WHERE device_id = ?)',
      [id]
    )
    dbRun('DELETE FROM ports WHERE device_id = ?', [id])
    dbRun('DELETE FROM devices WHERE id = ?', [id])
  })
}

// Network signals + cable types are no longer per-project — they live in the
// shared library (see library.ts) and are wired to IPC directly there.

// ---- Cables -------------------------------------------------------------

function mapCable(row: Row): Cable {
  return {
    id: row.id as number,
    bundleId: row.bundle_id as number,
    name: row.name as string,
    cableType: (row.cable_type as string | null) ?? null,
    source: {
      deviceId: (row.source_device_id as number | null) ?? null,
      portId: (row.source_port_id as number | null) ?? null,
      text: (row.source_text as string | null) ?? null
    },
    destination: {
      deviceId: (row.dest_device_id as number | null) ?? null,
      portId: (row.dest_port_id as number | null) ?? null,
      text: (row.dest_text as string | null) ?? null
    },
    pulled: Boolean(row.pulled),
    labeled: Boolean(row.labeled),
    notes: (row.notes as string | null) ?? null
  }
}

function cablesForBundle(bundleId: number): Cable[] {
  return queryAll('SELECT * FROM cables WHERE bundle_id = ? ORDER BY id', [bundleId]).map(mapCable)
}

function getCableById(id: number): Cable | null {
  const row = queryOne('SELECT * FROM cables WHERE id = ?', [id])
  return row ? mapCable(row) : null
}

/** Flatten a CableInput into the positional column values shared by insert/update. */
function cableColumnValues(input: CableInput): SqlValue[] {
  return [
    input.name,
    input.cableType,
    input.source.deviceId,
    input.source.portId,
    input.source.text,
    input.destination.deviceId,
    input.destination.portId,
    input.destination.text,
    input.pulled ? 1 : 0,
    input.labeled ? 1 : 0,
    input.notes
  ]
}

export function createCable(bundleId: number, input: CableInput): Cable {
  dbRun(
    `INSERT INTO cables
       (bundle_id, name, cable_type,
        source_device_id, source_port_id, source_text,
        dest_device_id, dest_port_id, dest_text, pulled, labeled, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [bundleId, ...cableColumnValues(input)]
  )
  const id = lastInsertRowId()
  return getCableById(id) as Cable
}

export function updateCable(id: number, input: CableInput): Cable {
  dbRun(
    `UPDATE cables SET
       name = ?, cable_type = ?,
       source_device_id = ?, source_port_id = ?, source_text = ?,
       dest_device_id = ?, dest_port_id = ?, dest_text = ?,
       pulled = ?, labeled = ?, notes = ?,
       updated_at = datetime('now')
     WHERE id = ?`,
    [...cableColumnValues(input), id]
  )
  return getCableById(id) as Cable
}

export function deleteCable(id: number): void {
  dbRun('DELETE FROM cables WHERE id = ?', [id])}

// ---- Bundles ------------------------------------------------------------

function mapBundle(row: Row, cables: Cable[]): Bundle {
  return {
    id: row.id as number,
    name: row.name as string,
    color: (row.color as string | null) ?? null,
    fromLocation: (row.from_location as string | null) ?? null,
    toLocation: (row.to_location as string | null) ?? null,
    length: (row.length as string | null) ?? null,
    notes: (row.notes as string | null) ?? null,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    cables
  }
}

export function listBundles(): Bundle[] {
  return queryAll('SELECT * FROM bundles ORDER BY name COLLATE NOCASE').map((r) =>
    mapBundle(r, cablesForBundle(r.id as number))
  )
}

function getBundleById(id: number): Bundle | null {
  const row = queryOne('SELECT * FROM bundles WHERE id = ?', [id])
  return row ? mapBundle(row, cablesForBundle(id)) : null
}

export function createBundle(input: BundleInput): Bundle {
  dbRun(
    `INSERT INTO bundles (name, color, from_location, to_location, length, notes)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [input.name, input.color, input.fromLocation, input.toLocation, input.length, input.notes]
  )
  const id = lastInsertRowId()
  return getBundleById(id) as Bundle
}

export function updateBundle(id: number, input: BundleInput): Bundle {
  dbRun(
    `UPDATE bundles
       SET name = ?, color = ?, from_location = ?, to_location = ?, length = ?, notes = ?,
           updated_at = datetime('now')
     WHERE id = ?`,
    [input.name, input.color, input.fromLocation, input.toLocation, input.length, input.notes, id]
  )
  return getBundleById(id) as Bundle
}

export function deleteBundle(id: number): void {
  withTx(() => {
    dbRun('DELETE FROM cables WHERE bundle_id = ?', [id])
    dbRun('DELETE FROM bundles WHERE id = ?', [id])
  })
}

/** Copy a bundle and all its cables into a new "(copy)" bundle. The copy's
 *  cables start with a fresh checklist (pulled/labeled reset). Returns the new
 *  bundle, or null if the source is gone. */
export function duplicateBundle(id: number): Bundle | null {
  return withTx(() => {
    const src = getBundleById(id)
    if (!src) return null
    dbRun(
      `INSERT INTO bundles (name, color, from_location, to_location, length, notes)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [`${src.name} (copy)`, src.color, src.fromLocation, src.toLocation, src.length, src.notes]
    )
    const newId = lastInsertRowId()
    for (const c of src.cables) {
      createCable(newId, {
        name: c.name,
        cableType: c.cableType,
        source: c.source,
        destination: c.destination,
        pulled: false,
        labeled: false,
        notes: c.notes
      })
    }
    return getBundleById(newId)
  })
}

// ---- Project meta (per-show settings, e.g. logo) ------------------------

// ---- Host VLAN configs --------------------------------------------------

function mapHostConfig(row: Row): HostConfig {
  let vlans: VlanEntry[] = []
  try {
    vlans = JSON.parse((row.vlans_json as string) || '[]') as VlanEntry[]
  } catch {
    vlans = []
  }
  return {
    id: row.id as number,
    name: row.name as string,
    switchName: (row.switch_name as string) || 'VLAN-Trunk',
    vlans,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string
  }
}

export function listHostConfigs(): HostConfig[] {
  return queryAll('SELECT * FROM host_configs ORDER BY name COLLATE NOCASE').map(mapHostConfig)
}

export function getHostConfigById(id: number): HostConfig | null {
  const row = queryOne('SELECT * FROM host_configs WHERE id = ?', [id])
  return row ? mapHostConfig(row) : null
}

export function createHostConfig(input: HostConfigInput): HostConfig {
  dbRun('INSERT INTO host_configs (name, switch_name, vlans_json) VALUES (?, ?, ?)', [
    input.name,
    input.switchName,
    JSON.stringify(input.vlans)
  ])
  return getHostConfigById(lastInsertRowId()) as HostConfig
}

export function updateHostConfig(id: number, input: HostConfigInput): HostConfig {
  dbRun(
    `UPDATE host_configs SET name = ?, switch_name = ?, vlans_json = ?, updated_at = datetime('now')
     WHERE id = ?`,
    [input.name, input.switchName, JSON.stringify(input.vlans), id]
  )
  return getHostConfigById(id) as HostConfig
}

export function deleteHostConfig(id: number): void {
  dbRun('DELETE FROM host_configs WHERE id = ?', [id])
}

// ---- Shop orders --------------------------------------------------------

function mapShopOrder(row: Row): ShopOrder {
  let items: OrderItem[] = []
  let cables: CableOrderItem[] = []
  try {
    items = JSON.parse((row.items_json as string) || '[]') as OrderItem[]
  } catch {
    items = []
  }
  try {
    cables = JSON.parse((row.cables_json as string) || '[]') as CableOrderItem[]
  } catch {
    cables = []
  }
  return {
    id: row.id as number,
    name: row.name as string,
    vendor: (row.vendor as string | null) ?? null,
    orderDate: (row.order_date as string | null) ?? null,
    notes: (row.notes as string | null) ?? null,
    items,
    cables,
    lastExportAt: (row.last_export_at as string | null) ?? null,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string
  }
}

export function listShopOrders(): ShopOrder[] {
  return queryAll('SELECT * FROM shop_orders ORDER BY created_at DESC').map(mapShopOrder)
}

export function getShopOrderById(id: number): ShopOrder | null {
  const row = queryOne('SELECT * FROM shop_orders WHERE id = ?', [id])
  return row ? mapShopOrder(row) : null
}

export function createShopOrder(input: ShopOrderInput): ShopOrder {
  dbRun(
    'INSERT INTO shop_orders (name, vendor, order_date, notes, items_json, cables_json) VALUES (?, ?, ?, ?, ?, ?)',
    [
      input.name,
      input.vendor,
      input.orderDate,
      input.notes,
      JSON.stringify(input.items),
      JSON.stringify(input.cables ?? [])
    ]
  )
  return getShopOrderById(lastInsertRowId()) as ShopOrder
}

export function updateShopOrder(id: number, input: ShopOrderInput): ShopOrder {
  dbRun(
    `UPDATE shop_orders SET name = ?, vendor = ?, order_date = ?, notes = ?, items_json = ?,
       cables_json = ?, updated_at = datetime('now')
     WHERE id = ?`,
    [
      input.name,
      input.vendor,
      input.orderDate,
      input.notes,
      JSON.stringify(input.items),
      JSON.stringify(input.cables ?? []),
      id
    ]
  )
  return getShopOrderById(id) as ShopOrder
}

export function deleteShopOrder(id: number): void {
  dbRun('DELETE FROM shop_orders WHERE id = ?', [id])
}

function parseItems(json: unknown): OrderItem[] | null {
  if (json == null) return null
  try {
    return JSON.parse(json as string) as OrderItem[]
  } catch {
    return null
  }
}

const revision = (items: OrderItem[]): string =>
  JSON.stringify(items.map((i) => [i.name, i.modelNumber, i.quantity, i.received]))

/** What `items` should be compared to: the last export, or if these are the very
 *  lines already exported (the same order sent as PDF, then Excel) the one before. */
export function getOrderBaseline(
  id: number,
  items: OrderItem[]
): { items: OrderItem[]; at: string | null } | null {
  const row = queryOne(
    'SELECT last_export_json, last_export_at, prev_export_json, prev_export_at FROM shop_orders WHERE id = ?',
    [id]
  )
  const last = parseItems(row?.last_export_json)
  if (!row || !last) return null
  if (revision(last) !== revision(items)) {
    return { items: last, at: (row.last_export_at as string | null) ?? null }
  }
  const prev = parseItems(row.prev_export_json)
  return prev ? { items: prev, at: (row.prev_export_at as string | null) ?? null } : null
}

/** Record an export. A changed order moves the baseline along one; re-exporting the
 *  same lines leaves it, so every format of one revision shows the same changes. */
export function markOrderExported(id: number, items: OrderItem[]): void {
  const row = queryOne('SELECT last_export_json FROM shop_orders WHERE id = ?', [id])
  const last = parseItems(row?.last_export_json)
  if (last && revision(last) === revision(items)) return
  dbRun(
    `UPDATE shop_orders SET prev_export_json = last_export_json, prev_export_at = last_export_at,
       last_export_json = ?, last_export_at = datetime('now') WHERE id = ?`,
    [JSON.stringify(items), id]
  )
}

// ---- Case label templates -----------------------------------------------

function mapLabelTemplate(row: Row): LabelTemplate {
  let fields: LabelField[] = []
  let elements: LabelElement[] = []
  try {
    fields = JSON.parse((row.fields_json as string) || '[]') as LabelField[]
  } catch {
    fields = []
  }
  try {
    elements = JSON.parse((row.elements_json as string) || '[]') as LabelElement[]
  } catch {
    elements = []
  }
  return {
    id: row.id as number,
    name: row.name as string,
    title: (row.title as string | null) ?? '',
    color: (row.color as string | null) ?? null,
    showName: Boolean(row.show_name),
    fields,
    elements,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string
  }
}

export function listLabelTemplates(): LabelTemplate[] {
  return queryAll('SELECT * FROM label_templates ORDER BY name COLLATE NOCASE').map(mapLabelTemplate)
}

export function getLabelTemplateById(id: number): LabelTemplate | null {
  const row = queryOne('SELECT * FROM label_templates WHERE id = ?', [id])
  return row ? mapLabelTemplate(row) : null
}

export function createLabelTemplate(input: LabelTemplateInput): LabelTemplate {
  dbRun(
    'INSERT INTO label_templates (name, title, color, show_name, fields_json, elements_json) VALUES (?, ?, ?, ?, ?, ?)',
    [
      input.name,
      input.title,
      input.color,
      input.showName ? 1 : 0,
      JSON.stringify(input.fields),
      JSON.stringify(input.elements ?? [])
    ]
  )
  return getLabelTemplateById(lastInsertRowId()) as LabelTemplate
}

export function updateLabelTemplate(id: number, input: LabelTemplateInput): LabelTemplate {
  dbRun(
    `UPDATE label_templates SET name = ?, title = ?, color = ?, show_name = ?, fields_json = ?,
       elements_json = ?, updated_at = datetime('now')
     WHERE id = ?`,
    [
      input.name,
      input.title,
      input.color,
      input.showName ? 1 : 0,
      JSON.stringify(input.fields),
      JSON.stringify(input.elements ?? []),
      id
    ]
  )
  return getLabelTemplateById(id) as LabelTemplate
}

export function deleteLabelTemplate(id: number): void {
  dbRun('DELETE FROM label_templates WHERE id = ?', [id])
}

function mapCase(row: Row): PackCase {
  let fields: CaseField[] = []
  try {
    fields = JSON.parse((row.fields_json as string) || '[]') as CaseField[]
  } catch {
    fields = []
  }
  return {
    id: row.id as number,
    name: row.name as string,
    fields,
    contents: (row.contents as string | null) ?? '',
    notes: (row.notes as string | null) ?? null,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string
  }
}

export function listCases(): PackCase[] {
  return queryAll('SELECT * FROM cases ORDER BY name COLLATE NOCASE').map(mapCase)
}

export function getCaseById(id: number): PackCase | null {
  const row = queryOne('SELECT * FROM cases WHERE id = ?', [id])
  return row ? mapCase(row) : null
}

export function listCasesByIds(ids: number[]): PackCase[] {
  if (ids.length === 0) return []
  const placeholders = ids.map(() => '?').join(', ')
  const rows = queryAll(`SELECT * FROM cases WHERE id IN (${placeholders})`, ids).map(mapCase)
  // preserve the caller's order
  const byId = new Map(rows.map((c) => [c.id, c]))
  return ids.map((id) => byId.get(id)).filter((c): c is PackCase => c != null)
}

export function createCase(input: PackCaseInput): PackCase {
  dbRun('INSERT INTO cases (name, fields_json, contents, notes) VALUES (?, ?, ?, ?)', [
    input.name,
    JSON.stringify(input.fields),
    input.contents,
    input.notes
  ])
  return getCaseById(lastInsertRowId()) as PackCase
}

export function updateCase(id: number, input: PackCaseInput): PackCase {
  dbRun(
    `UPDATE cases SET name = ?, fields_json = ?, contents = ?, notes = ?, updated_at = datetime('now')
     WHERE id = ?`,
    [input.name, JSON.stringify(input.fields), input.contents, input.notes, id]
  )
  return getCaseById(id) as PackCase
}

export function deleteCase(id: number): void {
  dbRun('DELETE FROM cases WHERE id = ?', [id])
}

function mapOrderExportFormat(row: Row): OrderExportFormat {
  let columns: OrderColumn[] = []
  try {
    columns = JSON.parse((row.columns_json as string) || '[]') as OrderColumn[]
  } catch {
    columns = []
  }
  return {
    id: row.id as number,
    name: row.name as string,
    columns,
    groupByCategory: Boolean(row.group_by_category),
    sort: (row.sort as OrderExportFormat['sort']) ?? 'category',
    orientation: (row.orientation as OrderExportFormat['orientation']) ?? 'portrait',
    fontSize:
      typeof row.font_size === 'number'
        ? row.font_size
        : (DENSITY_FONT_SIZE[row.density as keyof typeof DENSITY_FONT_SIZE] ?? 12),
    layout: row.layout === 'equipmentList' ? 'equipmentList' : 'standard',
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string
  }
}

/** The nearest old density step, kept so older app versions still read the format. */
const densityFor = (px: number): string => (px <= 11 ? 'compact' : px >= 13 ? 'large' : 'normal')

export function listOrderExportFormats(): OrderExportFormat[] {
  return queryAll('SELECT * FROM order_export_formats ORDER BY name COLLATE NOCASE').map(
    mapOrderExportFormat
  )
}

export function getOrderExportFormatById(id: number): OrderExportFormat | null {
  const row = queryOne('SELECT * FROM order_export_formats WHERE id = ?', [id])
  return row ? mapOrderExportFormat(row) : null
}

export function createOrderExportFormat(input: OrderExportFormatInput): OrderExportFormat {
  dbRun(
    `INSERT INTO order_export_formats (name, columns_json, group_by_category, sort, orientation, density, font_size, layout)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.name,
      JSON.stringify(input.columns),
      input.groupByCategory ? 1 : 0,
      input.sort,
      input.orientation,
      densityFor(input.fontSize),
      input.fontSize,
      input.layout
    ]
  )
  return getOrderExportFormatById(lastInsertRowId()) as OrderExportFormat
}

export function updateOrderExportFormat(
  id: number,
  input: OrderExportFormatInput
): OrderExportFormat {
  dbRun(
    `UPDATE order_export_formats SET name = ?, columns_json = ?, group_by_category = ?, sort = ?,
       orientation = ?, density = ?, font_size = ?, layout = ?, updated_at = datetime('now')
     WHERE id = ?`,
    [
      input.name,
      JSON.stringify(input.columns),
      input.groupByCategory ? 1 : 0,
      input.sort,
      input.orientation,
      densityFor(input.fontSize),
      input.fontSize,
      input.layout,
      id
    ]
  )
  return getOrderExportFormatById(id) as OrderExportFormat
}

export function deleteOrderExportFormat(id: number): void {
  dbRun('DELETE FROM order_export_formats WHERE id = ?', [id])
}

function mapOrderKit(row: Row): OrderKit {
  let addons: KitAddon[] = []
  try {
    addons = JSON.parse((row.addons_json as string) || '[]') as KitAddon[]
  } catch {
    addons = []
  }
  return {
    id: row.id as number,
    trigger: row.trigger as string,
    addons,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string
  }
}

/** Kits are now stored in the shared library. Pull any that were saved in this
 *  project's DB (older versions) and delete them, so switchTo() can move them
 *  into the library once. */
export function listProjectOrderKits(): OrderKit[] {
  return queryAll('SELECT * FROM order_kits ORDER BY id').map(mapOrderKit)
}

export function clearProjectOrderKits(): void {
  dbRun('DELETE FROM order_kits')
}

export function getProjectMeta(key: string): string | null {
  const row = queryOne('SELECT value FROM project_meta WHERE key = ?', [key])
  return row ? ((row.value as string | null) ?? null) : null
}

export function setProjectMeta(key: string, value: string | null): void {
  if (value == null) {
    dbRun('DELETE FROM project_meta WHERE key = ?', [key])
  } else {
    dbRun(
      'INSERT INTO project_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      [key, value]
    )
  }
}

// ---- Patching (circuits) --------------------------------------------------

/** All report fields of a circuit (no status / id / timestamps) — the shape the
 *  importer passes to mergeCircuits. */
export type CircuitImport = Omit<
  Circuit,
  'id' | 'srcPatched' | 'dstPatched' | 'tested' | 'notes' | 'createdAt' | 'updatedAt'
>

/** Stable physical-connection identity, used to merge on re-import. */
export function circuitKey(c: Pick<CircuitImport, 'srcName' | 'srcSocket' | 'dstName' | 'dstSocket'>): string {
  const n = (s: string): string => (s || '').trim().toLowerCase()
  return `${n(c.srcName)}|${n(c.srcSocket)}>${n(c.dstName)}|${n(c.dstSocket)}`
}

function mapCircuit(row: Row): Circuit {
  return {
    id: row.id as number,
    cableNumber: (row.cable_number as string) ?? '',
    signal: (row.signal as string) ?? '',
    estLength: (row.est_length as string) ?? '',
    srcName: (row.src_name as string) ?? '',
    srcSocket: (row.src_socket as string) ?? '',
    srcConnector: (row.src_connector as string) ?? '',
    srcRack: (row.src_rack as string) ?? '',
    srcRackU: (row.src_rack_u as string) ?? '',
    srcSlot: (row.src_slot as string) ?? '',
    dstName: (row.dst_name as string) ?? '',
    dstSocket: (row.dst_socket as string) ?? '',
    dstConnector: (row.dst_connector as string) ?? '',
    dstRack: (row.dst_rack as string) ?? '',
    dstRackU: (row.dst_rack_u as string) ?? '',
    dstSlot: (row.dst_slot as string) ?? '',
    srcPatched: Boolean(row.src_patched),
    dstPatched: Boolean(row.dst_patched),
    tested: Boolean(row.tested),
    notes: (row.notes as string | null) ?? null,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string
  }
}

export function listCircuits(): Circuit[] {
  return queryAll(
    `SELECT * FROM circuits
     ORDER BY src_rack COLLATE NOCASE, CAST(src_rack_u AS INTEGER), src_name COLLATE NOCASE, cable_number COLLATE NOCASE`
  ).map(mapCircuit)
}

export function getCircuitById(id: number): Circuit | null {
  const row = queryOne('SELECT * FROM circuits WHERE id = ?', [id])
  return row ? mapCircuit(row) : null
}

export function setCircuitStatus(id: number, changes: Partial<CircuitStatusInput>): Circuit {
  // Backstop invariant: a circuit can't be "tested" unless BOTH ends are
  // patched. (So un-patching either end always clears tested.) The inverse —
  // turning tested ON marking both ends patched — is applied by the caller that
  // flips tested, so an un-patch here is never silently re-patched.
  const current = getCircuitById(id)
  if (!current) throw new Error(`Circuit ${id} not found.`)
  const input = { ...current, ...changes }
  const { srcPatched, dstPatched } = input
  const tested = input.tested && srcPatched && dstPatched
  dbRun(
    `UPDATE circuits SET src_patched = ?, dst_patched = ?, tested = ?, notes = ?, updated_at = datetime('now')
     WHERE id = ?`,
    [srcPatched ? 1 : 0, dstPatched ? 1 : 0, tested ? 1 : 0, input.notes, id]
  )
  return getCircuitById(id) as Circuit
}

export function clearCircuits(): void {
  dbRun('DELETE FROM circuits')
}

/** Upsert the imported circuits by connection identity, preserving patched/
 *  tested/notes on ones that persist, and removing circuits no longer present
 *  in the report (the drawing is authoritative for which circuits exist). */
/** addOnly: add circuits that aren't there yet and touch nothing else — for a
 *  source that isn't the drawing (a ShowSandbox plan), so it can't overwrite or
 *  remove ConnectCAD's circuits or their patch status. */
export function mergeCircuits(
  rows: CircuitImport[],
  opts: { addOnly?: boolean } = {}
): CircuitImportResult {
  return withTx(() => {
    let added = 0
    let updated = 0
    const keys: string[] = []
    for (const r of rows) {
      const key = circuitKey(r)
      keys.push(key)
      const existing = queryOne('SELECT id FROM circuits WHERE conn_key = ?', [key])
      const vals = [
        r.cableNumber, r.signal, r.estLength,
        r.srcName, r.srcSocket, r.srcConnector, r.srcRack, r.srcRackU, r.srcSlot,
        r.dstName, r.dstSocket, r.dstConnector, r.dstRack, r.dstRackU, r.dstSlot
      ]
      if (existing && opts.addOnly) continue
      if (existing) {
        dbRun(
          `UPDATE circuits SET cable_number=?, signal=?, est_length=?,
             src_name=?, src_socket=?, src_connector=?, src_rack=?, src_rack_u=?, src_slot=?,
             dst_name=?, dst_socket=?, dst_connector=?, dst_rack=?, dst_rack_u=?, dst_slot=?,
             updated_at=datetime('now')
           WHERE conn_key=?`,
          [...vals, key]
        )
        updated++
      } else {
        dbRun(
          `INSERT INTO circuits (conn_key, cable_number, signal, est_length,
             src_name, src_socket, src_connector, src_rack, src_rack_u, src_slot,
             dst_name, dst_socket, dst_connector, dst_rack, dst_rack_u, dst_slot)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          [key, ...vals]
        )
        added++
      }
    }
    // Remove circuits no longer in the report. An empty parse almost always means
    // the wrong file was picked, not an emptied drawing — so DON'T wipe on zero
    // rows (that would destroy the crew's patch status). Deliberate wiping is the
    // Clear button (clearCircuits).
    let removed = 0
    if (keys.length && !opts.addOnly) {
      const ph = keys.map(() => '?').join(',')
      const stale = queryOne(`SELECT count(*) AS n FROM circuits WHERE conn_key NOT IN (${ph})`, keys)
      removed = (stale?.n as number) ?? 0
      dbRun(`DELETE FROM circuits WHERE conn_key NOT IN (${ph})`, keys)
    }
    const totalRow = queryOne('SELECT count(*) AS n FROM circuits')
    return { added, updated, removed, total: (totalRow?.n as number) ?? 0 }
  })
}

// ---- Crew + trucking schedule (per show) ---------------------------------
// Rows are {id, data_json}; these three helpers serve all three tables.

type JsonTable =
  | 'crew_assignments'
  | 'trucks'
  | 'truck_trips'
  | 'fixtures'
  | 'songs'
  | 'test_patterns'
  | 'button_layouts'

function listJsonRows<T>(table: JsonTable): T[] {
  return queryAll(`SELECT id, data_json FROM ${table} ORDER BY id`).map(
    (r) => ({ ...JSON.parse(r.data_json as string), id: r.id as number }) as T
  )
}

function saveJsonRow<T extends { id: number }>(
  table: JsonTable,
  id: number | null,
  input: Omit<T, 'id'>
): T {
  const json = JSON.stringify({ ...input, id: undefined })
  if (id == null) {
    dbRun(`INSERT INTO ${table} (data_json) VALUES (?)`, [json])
    id = lastInsertRowId()
  } else dbRun(`UPDATE ${table} SET data_json = ? WHERE id = ?`, [json, id])
  return { ...input, id } as T
}

function deleteJsonRow(table: JsonTable, id: number): void {
  dbRun(`DELETE FROM ${table} WHERE id = ?`, [id])
}

export const listCrewAssignments = (): CrewAssignment[] => listJsonRows('crew_assignments')
export const saveCrewAssignment = (id: number | null, input: CrewAssignmentInput): CrewAssignment =>
  saveJsonRow<CrewAssignment>('crew_assignments', id, input)
export const deleteCrewAssignment = (id: number): void => deleteJsonRow('crew_assignments', id)

export const listTrucks = (): Truck[] => listJsonRows('trucks')
export const saveTruck = (id: number | null, input: TruckInput): Truck =>
  saveJsonRow<Truck>('trucks', id, input)
export const deleteTruck = (id: number): void => deleteJsonRow('trucks', id)

// Trips saved before the address/contact fields existed get blanks for them.
const TRIP_FIELD_DEFAULTS = {
  originAddress: '',
  destinationAddress: '',
  contactName: '',
  contactPhone: ''
}
export const listTruckTrips = (): TruckTrip[] =>
  listJsonRows<TruckTrip>('truck_trips').map((t) => ({ ...TRIP_FIELD_DEFAULTS, ...t }))
export const saveTruckTrip = (id: number | null, input: TruckTripInput): TruckTrip =>
  saveJsonRow<TruckTrip>('truck_trips', id, input)
export const deleteTruckTrip = (id: number): void => deleteJsonRow('truck_trips', id)

/** The show's schedule window + phase per date (project meta). */
export function getScheduleMeta(): ScheduleMeta {
  const empty: ScheduleMeta = { start: '', end: '', phases: {} }
  return { ...empty, ...parseJson<ScheduleMeta>(getProjectMeta('schedule')) }
}

export function setScheduleMeta(meta: ScheduleMeta): void {
  setProjectMeta('schedule', JSON.stringify(meta))
}

// ---- Lighting (per show) -------------------------------------------------

export const listFixtures = (): Fixture[] => listJsonRows('fixtures')
export const saveFixture = (id: number | null, input: FixtureInput): Fixture =>
  saveJsonRow<Fixture>('fixtures', id, input)
export const deleteFixture = (id: number): void => deleteJsonRow('fixtures', id)

export function getLightingSettings(): LightingSettings {
  const empty: LightingSettings = { exchangePath: '', syncOn: false, universes: {} }
  return { ...empty, ...parseJson<LightingSettings>(getProjectMeta('lighting')) }
}

export function setLightingSettings(settings: LightingSettings): void {
  setProjectMeta('lighting', JSON.stringify(settings))
}

// ---- Test patterns (per show) --------------------------------------------

// Patterns saved before a field existed get its default.
export const listTestPatterns = (): TestPattern[] =>
  listJsonRows<TestPattern>('test_patterns').map((p) => ({ ...NEW_PATTERN, ...p }))
export const saveTestPattern = (id: number | null, input: TestPatternInput): TestPattern =>
  saveJsonRow<TestPattern>('test_patterns', id, input)
export const deleteTestPattern = (id: number): void => deleteJsonRow('test_patterns', id)

// ---- Button layouts (per show) -------------------------------------------

export const listButtonLayouts = (): ButtonLayout[] => listJsonRows<ButtonLayout>('button_layouts')
export const saveButtonLayout = (id: number | null, input: ButtonLayoutInput): ButtonLayout =>
  saveJsonRow<ButtonLayout>('button_layouts', id, input)
export const deleteButtonLayout = (id: number): void => deleteJsonRow('button_layouts', id)

// ---- Timecode songs (per show) -------------------------------------------

export const listSongs = (): Song[] =>
  listJsonRows<Song>('songs').sort((a, b) => a.order - b.order)
export const saveSong = (id: number | null, input: Omit<Song, 'id'>): Song =>
  saveJsonRow<Song>('songs', id, input)
export const deleteSong = (id: number): void => deleteJsonRow('songs', id)

export function getTimecodeSettings(): TimecodeSettings {
  const empty: TimecodeSettings = { host: '', fps: 30 }
  return { ...empty, ...parseJson<TimecodeSettings>(getProjectMeta('timecode')) }
}

export function setTimecodeSettings(settings: TimecodeSettings): void {
  setProjectMeta('timecode', JSON.stringify(settings))
}
