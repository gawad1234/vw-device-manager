import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer, type IncomingMessage } from 'node:http'
import type { AddressInfo } from 'node:net'
import { check, getSettings, send } from '../src/main/companion.ts'

test('a new connection gets its IP once its module is running; the key stays in the main process', async () => {
  const seen: string[] = []
  let notRunning = 1
  let on = false
  const server = createServer(async (req: IncomingMessage, res) => {
    let body = ''
    for await (const c of req) body += c
    seen.push(`${req.method} ${req.url} ${req.headers.authorization} ${body}`)
    const reply = (status: number, json: unknown): void => {
      res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(json))
    }
    if (!on) return reply(403, { error: { code: 'API_DISABLED', message: 'REST API is disabled' } })
    if (req.method === 'GET') return reply(200, { data: [] })
    if (req.method === 'POST') return reply(201, { data: { id: 'abc' } })
    if (notRunning-- > 0)
      return reply(409, { error: { code: 'conflict', message: 'Connection is not running' } })
    reply(200, { data: { id: 'abc' } })
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  try {
    const address = `127.0.0.1:${(server.address() as AddressInfo).port}`
    await assert.rejects(check(address, 'secret'), /REST API isn’t on/)
    on = true
    assert.deepEqual(await check(address, ''), [])
    assert.deepEqual(getSettings(), { address, hasKey: true })
    seen.length = 0
    const item = { label: 'PJ', moduleId: 'panasonic-projector', field: 'host', ip: '10.0.0.2' }
    await send({ ...item, id: null })
    const patch = 'PATCH /api/v2/connections/v1/abc Bearer secret {"config":{"host":"10.0.0.2"}}'
    assert.deepEqual(seen, [
      'POST /api/v2/connections/v1/ Bearer secret {"moduleId":"panasonic-projector","label":"PJ"}',
      patch,
      patch
    ])
    notRunning = 1
    await assert.rejects(send({ ...item, id: 'abc' }), /isn’t running yet/)
  } finally {
    server.close()
  }
})
