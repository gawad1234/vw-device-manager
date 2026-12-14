// Types a generated switch config into a NETGEAR (FASTPATH) console, line by line,
// waiting for the prompt after each one. Pure: the caller wires `write` to a serial
// port and passes everything the switch sends to `feed`, so tests can play the switch.

/** The config's commands in order: comments (`!`, incl. `! CHECK:` notes) and blank lines dropped. */
export function consoleCommands(config: string): string[] {
  return config
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('!'))
}

/** The config's `! CHECK:` notes, to show before programming. */
export function configChecks(config: string): string[] {
  return config
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.startsWith('! CHECK: '))
    .map((l) => l.slice(9))
}

/** Why a NETGEAR M4350 would refuse this admin password, or null. Its rule (firmware 13):
 *  8-64 characters with at least 3 of upper case, lower case, digits and symbols. */
export function passwordProblem(pw: string): string | null {
  if (pw.length < 8 || pw.length > 64) return 'The switch wants 8 to 64 characters.'
  const classes = [/[A-Z]/, /[a-z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((r) => r.test(pw)).length
  return classes < 3
    ? 'The switch wants 3 of these 4: upper case, lower case, digits, symbols.'
    : null
}

// Prompts look like "(M4350-24X4V) >", "(M4350-24X4V) #", "(M4350-24X4V) (Config)#".
const CLI_PROMPT = /[#>]\s*$/
const USER_PROMPT = /(user|username|login)\s*:\s*$/i
const PASS_PROMPT = /password\s*:\s*$/i
const NEW_PASS = /(new|change).*password/i
const YES_NO = /\(y\/n\)\s*\??\s*$/i
const MORE = /^\s*(--more--|more:)/i // a pager line, not an echoed command containing it
// FASTPATH errors: "% Invalid input detected at '^' marker.", "Error! ...", "ERROR: ...",
// "Command not found / Incomplete command. Use ? to list commands."
const ERROR = /^\s*(%|error\b)|command not found|incomplete command|invalid input/im

// "(M4350-24G4XF)(Config)#", "(Interface 1/0/1)#", "(Vlan)#", …
const IN_MODE = /\((config|vlan|interface|lag|class|policy|port-channel)[^)]*\)\s*#\s*$/i

type Seen = 'cli' | 'user' | 'pass' | 'newpass' | 'yesno' | 'more'

export class ConsoleError extends Error {}

export class SwitchConsole {
  private buf = ''
  private wake: (() => void) | null = null
  /** everything the switch sent, for the on-screen log */
  transcript = ''

  private write: (text: string) => Promise<void>
  private timeoutMs: number

  constructor(write: (text: string) => Promise<void>, timeoutMs = 10000) {
    this.write = write
    this.timeoutMs = timeoutMs
  }

  feed(text: string): void {
    this.buf += text
    this.transcript += text
    this.wake?.()
  }

  /** The line the cursor is on (where a prompt sits). */
  private tail(): string {
    return this.buf.slice(this.buf.lastIndexOf('\n') + 1).replace(/\r/g, '')
  }

  private classify(): Seen | null {
    const t = this.tail()
    if (MORE.test(t)) return 'more'
    if (YES_NO.test(t)) return 'yesno'
    if (USER_PROMPT.test(t)) return 'user'
    if (PASS_PROMPT.test(t)) return NEW_PASS.test(t) ? 'newpass' : 'pass'
    // Only after a newline, so the echo of a typed command ending in > or # isn't taken as the prompt.
    if (this.buf.includes('\n') && CLI_PROMPT.test(t)) return 'cli'
    return null
  }

  /** Wait for a prompt; `--More--` pages are skipped. Rejects after the timeout. */
  private async next(timeoutMs = this.timeoutMs): Promise<Seen> {
    const deadline = Date.now() + timeoutMs
    for (;;) {
      const seen = this.classify()
      if (seen === 'more') {
        this.buf = this.buf.slice(0, this.buf.lastIndexOf('\n') + 1)
        await this.write(' ')
        continue
      }
      // Let the rest of a burst arrive: a prompt is the last thing the switch sends.
      if (seen) {
        const before = this.buf.length
        await this.sleep(60)
        if (this.buf.length === before) return seen
        continue
      }
      const left = deadline - Date.now()
      if (left <= 0)
        throw new ConsoleError(
          'The switch stopped answering. Check the cable and that nothing else has the port open.'
        )
      await new Promise<void>((resolve) => {
        const t = setTimeout(resolve, left)
        this.wake = () => {
          clearTimeout(t)
          resolve()
        }
      })
      this.wake = null
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((r) => setTimeout(r, ms))
  }

  private async send(text: string): Promise<void> {
    this.buf = ''
    await this.write(text + '\r')
  }

  /** Log in and reach privileged mode (`#`). `password` is the switch's CURRENT login;
   *  `newPassword` answers the forced change a factory-reset switch asks for. */
  async login(user: string, password: string, newPassword = ''): Promise<void> {
    await this.send('')
    let sentUser = false
    let sentEnable = false
    let changing = 0
    let relogin = false
    let sentPass = false
    for (let i = 0; i < 16; i++) {
      const seen = await this.next()
      const tail = this.tail()
      if (seen === 'user') {
        // An M4300 asks for a fresh login with the new password once the forced change is done.
        // (both prompts answered, so the change went through)
        if (changing >= 2 && !relogin) {
          relogin = true
          changing = 0
          sentUser = false
          sentPass = false
        }
        if (sentUser)
          throw new ConsoleError(
            'The switch refused that login. Check the user name and password it has now.'
          )
        sentUser = true
        await this.send(user)
      } else if (seen === 'newpass' || (seen === 'pass' && changing)) {
        // "New password:" then a confirm prompt; a third ask means it refused the password
        if (!newPassword) {
          throw new ConsoleError(
            'The switch wants a new admin password set first. Enter it under "New password".'
          )
        }
        const problem = passwordProblem(newPassword)
        if (problem) throw new ConsoleError(`The new password won't be accepted. ${problem}`)
        if (changing >= 2) {
          throw new ConsoleError(`The switch didn't take the new password: ${this.buf.trim()}`)
        }
        changing++
        await this.send(newPassword)
      } else if (seen === 'pass') {
        // after `enable` it's the enable password, which is blank on a reset switch
        if (!sentEnable && sentPass)
          throw new ConsoleError(
            'The switch refused that login. Check the user name and password it has now.'
          )
        if (!sentEnable) sentPass = true
        await this.send(sentEnable ? '' : relogin ? newPassword : password)
      } else if (seen === 'yesno') {
        await this.send('n')
      } else if (tail.trimEnd().endsWith('#')) {
        if (IN_MODE.test(tail)) await this.leaveConfig()
        return
      } else if (sentEnable) {
        throw new ConsoleError('"enable" was refused. The switch may have an enable password set.')
      } else {
        sentEnable = true
        changing = 0 // logged in: the next "Password:" is enable's
        await this.send('enable')
      }
    }
    throw new ConsoleError('Could not log in: no prompt the app recognizes.')
  }

  /** Type each command; stops at the first one the switch rejects unless `keepGoing`.
   *  Returns the rejected lines (1-based line numbers into `commands`). */
  async run(
    commands: string[],
    opts: { keepGoing?: boolean; onLine?: (done: number) => void; stopped?: () => boolean } = {}
  ): Promise<{ line: number; command: string; reply: string }[]> {
    const errors: { line: number; command: string; reply: string }[] = []
    for (let i = 0; i < commands.length; i++) {
      if (opts.stopped?.()) {
        await this.leaveConfig().catch(() => {})
        throw new ConsoleError(`Stopped after line ${i} of ${commands.length}. Nothing was saved.`)
      }
      await this.send(commands[i])
      const seen = await this.next()
      if (seen !== 'cli') {
        const asked = this.tail().trim()
        await this.send(seen === 'yesno' ? 'n' : '') // decline, then back out to #
        await this.next().catch(() => {})
        await this.leaveConfig().catch(() => {})
        throw new ConsoleError(
          `Line ${i + 1} ("${commands[i]}") made the switch ask something the app won't answer for you: ${asked}`
        )
      }
      // The reply is what came between the echoed command and the next prompt.
      const reply = this.buf
        .slice(this.buf.indexOf('\n') + 1, this.buf.lastIndexOf('\n') + 1)
        .trim()
      if (ERROR.test(reply)) {
        errors.push({ line: i + 1, command: commands[i], reply })
        if (!opts.keepGoing) {
          await this.leaveConfig() // so the next try starts from a clean prompt
          return errors
        }
      }
      opts.onLine?.(i + 1)
    }
    return errors
  }

  /** Back out of any config mode to the plain privileged prompt. */
  async leaveConfig(): Promise<void> {
    for (let i = 0; i < 6 && IN_MODE.test(this.tail()); i++) {
      await this.send('exit')
      await this.next()
    }
    if (IN_MODE.test(this.tail())) {
      throw new ConsoleError(`Couldn't leave config mode (${this.tail().trim()}).`)
    }
  }

  /** `write memory`, answering its "are you sure (y/n)". */
  async save(): Promise<void> {
    await this.send('write memory')
    let seen = await this.next(60000)
    if (seen === 'yesno') {
      await this.send('y')
      seen = await this.next(60000)
    }
    const reply = this.buf.trim()
    if (seen !== 'cli' || ERROR.test(reply))
      throw new ConsoleError(`Saving failed: ${reply || this.tail()}`)
  }
}
