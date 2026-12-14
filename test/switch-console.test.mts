import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SwitchConsole, consoleCommands, configChecks } from '../src/shared/switch-console.ts'

/** A tiny FASTPATH console: echoes, logs in admin/pw, tracks modes, rejects "bogus". */
function fakeSwitch(opts: { password?: string; morePage?: boolean } = {}) {
  let state: 'user' | 'pass' | 'exec' | 'priv' | 'config' = 'user'
  let user = ''
  let line = ''
  const typed: string[] = []
  const name = '(M4350-24X4V) '
  let con: SwitchConsole
  const out = (t: string): void => void setTimeout(() => con.feed(t), 1)
  const prompt = (): string =>
    state === 'user'
      ? 'User:'
      : state === 'pass'
        ? 'Password:'
        : state === 'exec'
          ? name + '>'
          : state === 'config'
            ? name + '(Config)#'
            : name + '#'
  con = new SwitchConsole(async (text) => {
    if (text === ' ') return void out('\rrow2\r\n' + prompt()) // --More-- answer, not typed
    for (const ch of text) {
      if (ch !== '\r') {
        line += ch
        continue
      }
      const cmd = line
      line = ''
      typed.push(cmd)
      let reply = ''
      if (state === 'user') {
        if (cmd) {
          user = cmd
          state = 'pass'
        }
      } else if (state === 'pass')
        state = user === 'admin' && cmd === (opts.password ?? '') ? 'exec' : 'user'
      else if (cmd === 'enable' && state === 'exec') state = 'priv'
      else if (cmd === 'configure') state = 'config'
      else if (cmd === 'exit' && state === 'config') state = 'priv'
      else if (cmd === 'bogus') reply = "% Invalid input detected at '^' marker.\r\n"
      else if (cmd === 'show long' && opts.morePage) {
        out(`\r\nrow1\r\n--More-- or (q)uit`)
        return
      } else if (cmd === 'write memory') {
        out(
          `${cmd}\r\n\r\nThis operation may take a few minutes.\r\nAre you sure you want to save? (y/n) `
        )
        return
      } else if (cmd === 'y') reply = '\r\nConfiguration Saved!\r\n'
      out(`${state === 'pass' || state === 'user' ? '' : cmd}\r\n${reply}${prompt()}`)
    }
  }, 500)
  return { con, typed, mode: () => state }
}

test('commands and checks come out of a config', () => {
  const cfg =
    '! CHECK: VLAN 5 skipped\n!Current Configuration:\n!\nvlan database\n\n  vlan 10  \nexit\n'
  assert.deepEqual(consoleCommands(cfg), ['vlan database', 'vlan 10', 'exit'])
  assert.deepEqual(configChecks(cfg), ['VLAN 5 skipped'])
})

test('logs in, types the config, saves', async () => {
  const sw = fakeSwitch({ password: 'pw' })
  await sw.con.login('admin', 'pw')
  assert.equal(sw.mode(), 'priv')
  const done: number[] = []
  const errors = await sw.con.run(['configure', 'hostname "A>"', 'exit'], {
    onLine: (n) => done.push(n)
  })
  assert.deepEqual(errors, [])
  assert.deepEqual(done, [1, 2, 3])
  await sw.con.save()
  assert.deepEqual(sw.typed.slice(-2), ['write memory', 'y'])
})

test('a wrong password is reported, not retried forever', async () => {
  const sw = fakeSwitch({ password: 'pw' })
  await assert.rejects(sw.con.login('admin', 'nope'), /refused that login/)
})

test('stops at the first rejected line unless told to keep going', async () => {
  let sw = fakeSwitch()
  await sw.con.login('admin', '')
  let errors = await sw.con.run(['configure', 'bogus', 'exit'])
  assert.equal(errors.length, 1)
  assert.equal(errors[0].line, 2)
  assert.equal(sw.mode(), 'config') // never typed the exit
  sw = fakeSwitch()
  await sw.con.login('admin', '')
  errors = await sw.con.run(['configure', 'bogus', 'exit'], { keepGoing: true })
  assert.equal(errors.length, 1)
  assert.equal(sw.mode(), 'priv')
})

test('pages past --More--', async () => {
  const sw = fakeSwitch({ morePage: true })
  await sw.con.login('admin', '')
  assert.deepEqual(await sw.con.run(['show long']), [])
})

test('times out when the switch is silent', async () => {
  const con = new SwitchConsole(async () => {}, 100)
  await assert.rejects(con.login('admin', ''), /stopped answering/)
})
