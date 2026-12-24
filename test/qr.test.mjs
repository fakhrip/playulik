import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { qr } from '../public/qr.js'

// Known matrices from qrcode-terminal 0.12.0's independent encoder, with
// the same versions and masks (3-M mask 2 and 5-L mask 5). No runtime dependency.
test('join QR modules match reference encodings, with four clear cells on every edge', () => {
  const cases = [
    [
      'http://192.168.1.10:3000/?pin=123456',
      29,
      '3c1a97abad8c6e0412a868a4d741aa6e3261313538e44de9ffc028945fddde95',
    ],
    [
      'https://really-long-domain-name.example.invalid/join?pin=876543',
      37,
      'a38e48d425beb02343579aeb677a08cc4fa3a29deab74d0964e7f2619925e468',
    ],
  ]
  for (const [url, n, reference] of cases) {
    const svg = qr(url)
    assert.ok(svg.includes(`viewBox="0 0 ${n + 8} ${n + 8}"`))
    const grid = Array.from({ length: n }, () => Array(n).fill(0))
    for (const [, left, top, width] of svg.matchAll(/M(\d+) (\d+)h(\d+)v1h-\3z/g)) {
      const x = left - 4,
        y = top - 4
      assert.ok(y >= 0 && y < n && x >= 0 && x + Number(width) <= n)
      grid[y].fill(1, x, x + Number(width))
    }
    assert.equal(createHash('sha256').update(grid.flat().join('')).digest('hex'), reference)
  }
})

test('links outside the byte capacity return an empty fallback', () => {
  assert.equal(qr(''), '')
  assert.ok(qr('a'.repeat(106)))
  assert.equal(qr('a'.repeat(107)), '')
  assert.equal(qr('é'.repeat(54)), '')
})
