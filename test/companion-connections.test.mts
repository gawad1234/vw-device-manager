import { test } from 'node:test'
import assert from 'node:assert/strict'
import { connectionLabels, planSend, suggestModule } from '../src/shared/companion-connections.ts'

const dev = (name: string, deviceType = ''): Parameters<typeof suggestModule>[0] => ({
  name,
  deviceType,
  projector: null
})

test('modules are suggested from the name and type, never for unsupported gear', () => {
  assert.equal(suggestModule(dev('PJ-L', 'PT-RQ35K')), 'panasonic-projector')
  assert.equal(suggestModule(dev('RZ12K')), 'panasonic-projector')
  assert.equal(
    suggestModule({ ...dev('PJ'), projector: { model: 'x', values: {} } }),
    'panasonic-projector'
  )
  assert.equal(suggestModule(dev('Encoder', 'HELO')), 'aja-helo')
  assert.equal(suggestModule(dev('SW1', 'M4350-12X12F')), 'netgear-avline')
  assert.equal(suggestModule(dev('Server A', 'EX3+')), 'disguise-osc')
  assert.equal(suggestModule(dev('Wall', 'VX1000')), 'novastar-controller')
  for (const t of ['MCTRL R5', 'MD-HX', 'Mac Mini M4', 'PR460X'])
    assert.equal(suggestModule(dev('A', t)), '', t)
})

test('labels follow Companion’s rules and stay unique', () => {
  assert.deepEqual(connectionLabels(['PJ L', 'PJ.L', 'page', 'SW-1']), [
    'PJ_L',
    'PJ_L_2',
    'page_1',
    'SW-1'
  ])
})

test('nothing in Companion is replaced without a tick', () => {
  const c = (config: Record<string, unknown>, enabled = true): Parameters<typeof planSend>[0] => [
    { id: 'x', label: 'A', moduleId: 'aja-helo', enabled, config }
  ]
  assert.deepEqual(planSend([], 'A', 'aja-helo', '10.0.0.2'), {
    can: true,
    suggested: true,
    id: null,
    text: 'New'
  })
  assert.equal(planSend(c({ host: '10.0.0.2' }), 'A', 'aja-helo', '10.0.0.2').can, false)
  assert.equal(planSend(c({ host: '10.0.0.9' }), 'A', 'aja-helo', '10.0.0.2').suggested, false)
  assert.equal(planSend(c({}), 'A', 'aja-helo', '10.0.0.2').suggested, true)
  assert.equal(planSend(c({}, false), 'A', 'aja-helo', '10.0.0.2').can, false)
  assert.equal(planSend(c({}), 'A', 'etc-eos', '10.0.0.2').can, false)
  assert.equal(planSend([], 'A', '', '10.0.0.2').can, false)
})
