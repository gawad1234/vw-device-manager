import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { getIconFolder, readIcon } from '../src/main/icon-folder.ts'
import { readSettings, writeSettings } from '../src/main/settings.ts'

test('the icon folder lists pictures only, and nothing outside it can be read', async () => {
  const root = mkdtempSync(join(tmpdir(), 'icons-'))
  const folder = join(root, 'icons')
  try {
    mkdirSync(join(folder, 'KVM'), { recursive: true })
    for (const f of ['b 10.PNG', 'b 2.png', 'KVM/Mac.svg', 'notes.txt', '._b 2.png'])
      writeFileSync(join(folder, f), 'x')
    writeFileSync(join(root, 'secret.png'), 'x')
    writeSettings({ ...readSettings(), iconFolder: folder })
    assert.deepEqual(getIconFolder(), { folder, files: ['b 2.png', 'b 10.PNG', 'KVM/Mac.svg'] })
    assert.equal(await readIcon('KVM/Mac.svg'), 'data:image/svg+xml;base64,eA==')
    await assert.rejects(readIcon('../secret.png'), /isn’t in your icon folder/)
    await assert.rejects(readIcon('notes.txt'), /isn’t in your icon folder/)
    writeSettings({ ...readSettings(), iconFolder: join(root, 'gone') })
    assert.match(getIconFolder().error ?? '', /can’t be opened/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
