import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  SwitchConsole,
  consoleCommands,
  configChecks,
  passwordProblem
} from '../src/shared/switch-console.ts'

/** A tiny FASTPATH console: echoes, logs in admin/pw, tracks modes, rejects "bogus". */
function fakeSwitch(
  opts: { password?: string; morePage?: boolean; forceChange?: boolean; relogin?: boolean } = {}
): {
  con: SwitchConsole
  typed: string[]
  mode: () => string
} {
  let state: 'user' | 'pass' | 'newpass' | 'confirm' | 'exec' | 'priv' | 'config' = 'user'
  let newPw = ''
  let current = opts.password ?? ''
  let user = ''
  let line = ''
  const typed: string[] = []
  const name = '(M4350-24X4V) '
  const out = (t: string): void => void setTimeout(() => con.feed(t), 1)
  const prompt = (): string =>
    state === 'newpass'
      ? "Change the default password for user 'admin'. Password requires 8 or more characters.\r\nNew password:"
      : state === 'confirm'
        ? 'Confirm password:'
        : state === 'user'
          ? 'User:'
          : state === 'pass'
            ? 'Password:'
            : state === 'exec'
              ? name + '>'
              : state === 'config'
                ? name + '(Config)#'
                : name + '#'
  const con = new SwitchConsole(async (text) => {
    if (text === ' ') return void out('\rrow2\r\n' + prompt()) // --More-- answer, not typed
    for (const ch of text) {
      if (ch !== '\r') {
        line += ch
        continue
      }
      const cmd = line
      line = ''
      typed.push(cmd)
      const hidden = ['pass', 'newpass', 'confirm'].includes(state)
      let reply = ''
      if (state === 'user') {
        if (cmd) {
          user = cmd
          state = 'pass'
        }
      } else if (state === 'pass')
        state =
          user === 'admin' && cmd === current
            ? opts.forceChange && current === (opts.password ?? '')
              ? 'newpass'
              : 'exec'
            : 'user'
      else if (state === 'newpass') {
        newPw = cmd
        state = 'confirm'
      } else if (state === 'confirm') {
        if (cmd !== newPw) state = 'newpass'
        else if (opts.relogin) {
          // M4300: "Log in again using the new password." then back to User:
          current = newPw
          state = 'user'
        } else state = 'exec'
      } else if (cmd === 'enable' && state === 'exec') state = 'priv'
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
      out(`${hidden ? '' : cmd}\r\n${reply}${prompt()}`)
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
  assert.equal(sw.mode(), 'priv') // backed out of config mode
  assert.deepEqual(sw.typed.slice(-2), ['bogus', 'exit']) // not the config's own exit
  // and a later login from a console left in config mode recovers
  sw.typed.length = 0
  await sw.con.run(['configure'])
  await sw.con.login('admin', '')
  assert.equal(sw.mode(), 'priv')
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

test('answers the forced password change on a reset switch', async () => {
  let sw = fakeSwitch({ forceChange: true })
  await assert.rejects(sw.con.login('admin', ''), /new admin password/)
  sw = fakeSwitch({ forceChange: true })
  await sw.con.login('admin', '', 'LongEnough1')
  assert.equal(sw.mode(), 'priv')
  assert.deepEqual(sw.typed.slice(3, 6), ['LongEnough1', 'LongEnough1', 'enable'])
})

test('M4300: logs in again with the new password after the forced change', async () => {
  const sw = fakeSwitch({ forceChange: true, relogin: true })
  await sw.con.login('admin', '', 'LongEnough1')
  assert.equal(sw.mode(), 'priv')
  assert.deepEqual(sw.typed.slice(3, 7), ['LongEnough1', 'LongEnough1', 'admin', 'LongEnough1'])
})

test('a password asked again on its own is a refused login, not a loop', async () => {
  const sw = fakeSwitch({ password: 'pw' })
  // a switch that re-asks "Password:" after a wrong one, without going back to User:
  const feed = sw.con.feed.bind(sw.con)
  let prompts = 0
  sw.con.feed = (t: string) =>
    feed(/User:$/.test(t) && prompts++ ? t.replace(/User:$/, 'Password:') : t)
  await assert.rejects(sw.con.login('admin', 'wrong'), /refused that login/)
  assert.deepEqual(sw.typed.slice(0, 3), ['', 'admin', 'wrong'])
})

test('M4350 password rules', () => {
  assert.match(passwordProblem('password1234')!, /3 of/)
  assert.match(passwordProblem('Pa1')!, /8 to 64/)
  assert.equal(passwordProblem('Password1234'), null)
})
