// Local join links only. QR Model 2 byte mode, versions 3-M and 5-L.
// Both use one Reed–Solomon block with 26 parity bytes, so no interleaving.
// Format and placement reference: https://www.thonky.com/qr-code-tutorial/
function multiply(a, b) {
  let product = 0
  while (b) {
    if (b & 1) product ^= a
    b >>= 1
    a = (a << 1) ^ (a & 128 ? 0x11d : 0)
  }
  return product
}

function codewords(bytes, capacity) {
  // Pack the 4-bit mode, 8-bit length, payload and 4-bit terminator.
  const words = [0x40 | (bytes.length >> 4)]
  let low = bytes.length & 15
  for (const byte of bytes) {
    words.push((low << 4) | (byte >> 4))
    low = byte & 15
  }
  words.push(low << 4)
  for (let i = 0; words.length < capacity; i++) words.push(i % 2 ? 0x11 : 0xec)

  const divisor = [1]
  let root = 1
  for (let degree = 1; degree <= 26; degree++) {
    divisor.push(0)
    for (let i = degree; i > 0; i--) divisor[i] ^= multiply(divisor[i - 1], root)
    root = multiply(root, 2)
  }
  const remainder = Array(26).fill(0)
  for (const word of words) {
    const factor = word ^ remainder.shift()
    remainder.push(0)
    for (let i = 0; i < 26; i++) remainder[i] ^= multiply(factor, divisor[i + 1])
  }
  return words.concat(remainder)
}

function matrix(words, n, mask) {
  const grid = Array.from({ length: n }, () => Array(n).fill(null))
  for (let i = 8; i < n - 8; i++) grid[6][i] = grid[i][6] = 1 - (i % 2)
  // Three finder patterns with separators, then one alignment pattern.
  for (const [cx, cy, r] of [
    [3, 3, 4],
    [3, n - 4, 4],
    [n - 4, 3, 4],
    [n - 7, n - 7, 2],
  ]) {
    for (let y = Math.max(cy - r, 0); y <= Math.min(cy + r, n - 1); y++) {
      for (let x = Math.max(cx - r, 0); x <= Math.min(cx + r, n - 1); x++) {
        const ring = Math.max(Math.abs(x - cx), Math.abs(y - cy))
        grid[y][x] = r === 4 ? +(ring < 2 || ring === 3) : +(ring !== 1)
      }
    }
  }
  // The same 15 format bits flank the three finders.
  const format = (
    n === 29
      ? [0x5412, 0x5125, 0x5e7c, 0x5b4b, 0x45f9, 0x40ce, 0x4f97, 0x4aa0]
      : [0x77c4, 0x72f3, 0x7daa, 0x789d, 0x662f, 0x6318, 0x6c41, 0x6976]
  )[mask]
  for (let i = 0; i < 15; i++) {
    const bit = (format >> i) & 1
    grid[i < 6 ? i : i < 8 ? i + 1 : n - 15 + i][8] = bit
    grid[8][i < 8 ? n - 1 - i : i === 8 ? 7 : 14 - i] = bit
  }
  grid[n - 8][8] = 1

  // Weave pairs of columns from the bottom right, skipping reserved cells.
  let cursor = 0
  let up = true
  for (let right = n - 1; right > 0; right -= 2) {
    if (right === 6) right--
    for (let row = 0; row < n; row++) {
      const y = up ? n - 1 - row : row
      for (let x = right; x >= right - 1; x--) {
        if (grid[y][x] !== null) continue
        const bit = (words[cursor >> 3] >> (7 - (cursor % 8))) & 1
        const p = ((x * y) % 2) + ((x * y) % 3)
        const toggle =
          [
            (x + y) % 2,
            y % 2,
            x % 3,
            (x + y) % 3,
            (((x / 3) | 0) + (y >> 1)) % 2,
            p,
            p % 2,
            (((x * y) % 3) + x + y) % 2,
          ][mask] === 0
        grid[y][x] = bit ^ toggle
        cursor++
      }
    }
    up = !up
  }
  return grid
}

// Prefer balanced patterns without long stripes, blocks or false finders.
function penalty(grid) {
  const n = grid.length
  let score = 0,
    dark = 0
  for (const line of [...grid, ...grid.map((_, x) => grid.map((row) => row[x]))]) {
    const bits = line.join('')
    for (const [run] of bits.matchAll(/0{5,}|1{5,}/g)) score += run.length - 2
    score += 40 * [...bits.matchAll(/(?=00001011101|10111010000)/g)].length
  }
  grid.forEach((row, y) =>
    row.forEach((color, x) => {
      dark += color
      if (x && y && color === row[x - 1] && color === grid[y - 1][x] && color === grid[y - 1][x - 1])
        score += 3
    }),
  )
  return score + 10 * Math.floor(Math.abs((20 * dark) / (n * n) - 10))
}

export function qr(text) {
  const bytes = new TextEncoder().encode(text)
  if (!bytes.length || bytes.length > 106) return ''
  const n = bytes.length <= 42 ? 29 : 37
  const words = codewords(bytes, n === 29 ? 44 : 108)
  let best,
    min = Infinity
  for (let mask = 0; mask < 8; mask++) {
    const grid = matrix(words, n, mask)
    const score = penalty(grid)
    if (score < min) {
      best = grid
      min = score
    }
  }
  let path = ''
  best.forEach((row, y) => {
    for (const { index, 0: run } of row.join('').matchAll(/1+/g)) {
      path += `M${index + 4} ${y + 4}h${run.length}v1h-${run.length}z`
    }
  })
  const size = n + 8
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" role="img" aria-label="Scan to join"><rect width="100%" height="100%" fill="white"/><path fill="#20192e" d="${path}"/></svg>`
}
