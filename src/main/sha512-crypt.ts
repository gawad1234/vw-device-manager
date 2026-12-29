import { createHash, randomBytes } from 'crypto'

// SHA-512 crypt ("$6$salt$hash", Drepper's spec, 5000 rounds) — the encrypted form a
// NETGEAR M4350 (firmware 14) takes in `username "x" password <hash> encryption-type
// sha512 level 15 encrypted`. Node has no built-in for it.

const B64 = './0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'

const sha512 = (...parts: Buffer[]): Buffer => {
  const h = createHash('sha512')
  for (const p of parts) h.update(p)
  return h.digest()
}

/** `len` bytes of `digest` repeated, as the spec's P and S sequences. */
const repeatTo = (digest: Buffer, len: number): Buffer =>
  Buffer.concat(Array.from({ length: Math.ceil(len / 64) }, () => digest)).subarray(0, len)

export function sha512Crypt(password: string, salt = randomSalt()): string {
  const p = Buffer.from(password, 'utf8')
  const s = Buffer.from(salt.slice(0, 16), 'utf8')

  const b = sha512(p, s, p)
  const aParts = [p, s, repeatTo(b, p.length)]
  for (let n = p.length; n > 0; n >>= 1) aParts.push(n & 1 ? b : p)
  let c = sha512(...aParts)

  const pSeq = repeatTo(sha512(...Array.from({ length: p.length }, () => p)), p.length)
  const sSeq = repeatTo(sha512(...Array.from({ length: 16 + c[0] }, () => s)), s.length)

  for (let i = 0; i < 5000; i++) {
    const parts: Buffer[] = [i & 1 ? pSeq : c]
    if (i % 3) parts.push(sSeq)
    if (i % 7) parts.push(pSeq)
    parts.push(i & 1 ? c : pSeq)
    c = sha512(...parts)
  }

  let out = ''
  const enc = (b2: number, b1: number, b0: number, n: number): void => {
    let w = (b2 << 16) | (b1 << 8) | b0
    for (let i = 0; i < n; i++, w >>= 6) out += B64[w & 63]
  }
  // the spec's byte shuffle: triples (i, i+21, i+42) rotating, then byte 63 alone
  for (let i = 0; i < 21; i++) {
    const t = [i, (i + 21) % 63, (i + 42) % 63]
    const r = i % 3
    enc(c[t[(0 + r) % 3]], c[t[(1 + r) % 3]], c[t[(2 + r) % 3]], 4)
  }
  enc(0, 0, c[63], 2)
  return `$6$${salt.slice(0, 16)}$${out}`
}

function randomSalt(): string {
  return Array.from(randomBytes(16), (x) => B64[x & 63]).join('')
}
