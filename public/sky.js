import { brush, cat, star, spark, leaves, flower, ink, random } from './pixel.js'
function cloud(c, x, y, r, rng, far) {
  const { box, oval } = brush(c)
  const pieces = []
  for (let i = -6; i <= 6; i++) {
    const d = (7 - Math.abs(i)) / 7
    pieces.push([
      x + i * r * 0.38,
      y,
      r * (0.22 + d * 0.39 + rng() * 0.31),
      r * (0.19 + d * (0.18 + rng() * 0.82)),
    ])
  }
  const bands = far ? ['#aedafb', '#d5eeff', '#fff6e7'] : ['#9cd9fd', '#dcf1ff', '#fffbed']
  for (let i = 0; i < 3; i++) {
    for (const [a, b, w, h] of pieces)
      oval(a, b - h * 0.53 - i * r * 0.09, w, h * (0.68 - i * 0.055), bands[i])
  }
  for (let i = 0; i < 16; i++) {
    const u = x + (rng() - 0.5) * r * 5
    box(u, y - rng() * r * 0.28, rng() * r * 0.8, 1, bands[rng() > 0.3 ? 1 : 2])
  }
}
function base(c, x, y, w, rng, fall) {
  const { box, oval } = brush(c)
  const stone = ['#413662', '#5b4869', '#91616a', '#aa6b5c', '#ce875d']
  oval(x, y, w, w * 0.22, '#574064')
  for (let i = -w; i < w; ) {
    const depth = 1 - Math.abs(i) / w
    const width = Math.ceil(w * (0.05 + rng() * 0.16))
    const height = (0.3 + depth * 0.62) * w * (0.6 + rng() * 0.57)
    const a = x + i
    box(a, y, width, height, stone[0])
    box(a, y, width - 1, height * 0.89, stone[1])
    box(a, y, width * 0.6, height * 0.77, stone[2])
    box(a, y, width * 0.39, height * 0.6, stone[3])
    for (let k = 0; k < height / 3; k++) {
      box(
        a + rng() * width * 0.6,
        y + height * rng() * 0.6,
        1 + rng() * 3,
        2,
        stone[rng() > 0.5 ? 4 : 1],
      )
    }
    i += width
  }
  for (let i = -w; i < w; i += 2) {
    const h = (0.09 + 0.12 * rng()) * w
    box(x + i, y, 3, h + 3, '#334660')
    box(x + i, y, 3, h, '#166969')
    box(x + i, y, 3, h * 0.62, '#379c4c')
    box(x + i, y, 3, h * 0.4, '#77c636')
    if (rng() < 0.18) {
      const a = x + i,
        b = y + h + 1
      box(a, b, 1, w * 0.23, '#1e6c53')
      for (let j = 0; j < w * 0.19; j += 3) box(a - 1, b + j, 2, 2, j % 2 ? '#3ba947' : '#78ca32')
    }
  }
  oval(x, y - 1, w, w * 0.13, '#8bd744')
  oval(x, y - 2, w * 0.98, w * 0.11, '#c3ed58')
  for (let i = 0; i < w; i++)
    box(
      x + (rng() - 0.5) * w * 1.95,
      y - rng() * w * 0.085,
      1 + rng() * 4,
      1,
      rng() < 0.35 ? '#f8fb7a' : '#8ad045',
    )
  if (!fall) return
  const wx = x - 0.25 * w,
    ww = w * 0.33
  oval(wx, y - 1, ww / 2, w * 0.063, '#6aceff')
  box(wx - ww / 2, y - 1, ww, w * 1.62, '#56bdec')
  for (let i = 0; i < ww; i++)
    box(
      wx - ww / 2 + i,
      y,
      1,
      w * 1.62,
      ['#56bdec', '#8beafe', '#c3fcff', '#8beafe'][Math.floor(rng() * 4)],
    )
  for (let i = 0; i < ww; i++) box(wx - ww / 2 + i, y - 1, 1, 1 + rng() * 4, '#edfeff')
  const fade = c.createLinearGradient(0, y + 15, 0, y + w * 1.1)
  fade.addColorStop(0, '#bcf8ff00')
  fade.addColorStop(1, '#daf4ff')
  box(wx - ww / 2, y + 4, ww, w * 1.62, fade)
}
function tree(c, x, y, r, rng, blossom = false) {
  const { box, line } = brush(c)
  const h = r * 1.25
  line(x - 3, y - h, x - 4, y - 6, 7, '#533455')
  line(x - 2, y - h, x - 3, y - 5, 4, '#96514a')
  line(x - 3, y - h, x - 3, y - 4, 2, '#e19257')
  for (const d of [-1, 1]) {
    line(x, y - h * 0.4, x + d * r * 0.63, y - h, 4, '#663e4c')
    line(x, y - h * 0.43, x + d * r * 0.63, y - h, 1, '#e19257')
    line(x - 1, y - 5, x + d * r * 0.37, y - 2, 3, '#6a3f4d')
  }
  for (const [a, b, s] of [
    [0, -0.37, 0.87],
    [0.76, -0.12, 0.52],
    [-0.67, -0.15, 0.62],
    [-0.63, -0.65, 0.5],
    [0.55, -0.68, 0.59],
    [0, -1, 0.6],
    [-0.12, -0.39, 0.54],
  ]) {
    leaves(c, x + r * a, y - h + r * b, r * s, rng, blossom ? 2 : 0)
  }
  box(x - 7, y - 1, 12, 2, '#639c37')
}
function tower(c, x, y) {
  const { box, line } = brush(c)
  for (let j = 0; j < 36; j++) {
    const r = 13 - Math.floor(j / 7)
    box(x - r, y - j, r * 2, 1, '#613d55')
    box(x - r + 1, y - j, r * 2 - 2, 1, '#cf8070')
    box(x - r + 1, y - j, r * 1.4, 1, '#ffdf98')
    box(x - r + 2, y - j, r * 0.96, 1, '#fff1c5')
    if (j % 5 === 0) box(x - r + 2 + ((j * 7) % 12), y - j, 3, 1, '#eaa577')
  }
  for (let j = 0; j < 16; j++) {
    const r = 14 - j * 0.88
    box(x - r, y - j - 34, 2 * r + 1, 2, '#603456')
    box(x - r + 2, y - j - 34, Math.max(0, 2 * r - 3), 1, '#ac4255')
    box(x - r + 2, y - j - 34, Math.max(0, r - 1), 1, j % 3 ? '#ef5e46' : '#ff9760')
  }
  box(x - 1, y - 57, 1, 9, '#533455')
  box(x, y - 57, 7, 4, '#ff5e4b')
  box(x + 6, y - 56, 4, 3, '#d84e49')
  box(x - 5, y - 9, 8, 10, '#7a3f4a')
  box(x - 4, y - 10, 6, 9, '#a45c4d')
  box(x + 1, y - 5, 1, 1, '#ffe47b')
  for (const dx of [-7, 3]) {
    box(x + dx, y - 18, 4, 6, '#ad5b55')
    box(x + dx, y - 17, 3, 4, '#375472')
    box(x + dx, y - 17, 1, 3, '#75dfe1')
  }
  line(x - 14, y - 21, x + 12, y - 21, 2, '#9d584c')
}
function sails(c, x, y, t) {
  const { box, line, oval } = brush(c)
  for (let j = 0; j < 4; j++) {
    const a = 0.62 + t * 0.34 + (j * Math.PI) / 2
    const pos = (r, d) => [x + r * Math.cos(a) - d * Math.sin(a), y + r * Math.sin(a) + d * Math.cos(a)]
    for (let i = 0; i < 8; i++) {
      line(
        ...pos(9, i),
        ...pos(28, i),
        2,
        i === 0 || i === 7 ? '#ae5c48' : i === 1 ? '#ffc976' : '#fff8c9',
      )
    }
    for (let k = 9; k <= 28; k += 6) line(...pos(k, 0), ...pos(k, 7), 1, '#cd7753')
    line(x, y, ...pos(29, 0), 2, '#64394c')
  }
  oval(x, y, 4, 4, ink)
  oval(x, y, 3, 3, '#dc724a')
  box(x - 1, y - 2, 3, 3, '#ffe578')
}
function backdrop(c, w, h, home) {
  const { box, oval } = brush(c),
    rng = random(1058)
  const gradient = c.createLinearGradient(0, 0, 0, h)
  ;['#4a98ed', '#5ac6fc', '#99e9ff', '#e4f9ff', '#91caf7'].forEach((k, i) =>
    gradient.addColorStop(i / 4, k),
  )
  box(0, 0, w, h, gradient)
  for (let i = 0; i < 25; i++) {
    const x = rng() * w,
      y = rng() * h * 0.6
    box(x, y, 4 + rng() * 23, 1, '#ffffff52')
    box(x - 8, y + 2, 13, 1, '#ffffff36')
  }
  for (let i = 0; i < 10; i++) cloud(c, rng() * w, h * (0.48 + rng() * 0.24), 8 + rng() * 12, rng, true)
  cloud(c, w * 0.015, h * 0.36, 26, rng, false)
  cloud(c, w * 0.97, h * 0.23, 17, rng, false)
  cloud(c, w * 0.78, h * 0.42, 12, rng, false)
  cloud(c, w * 0.32, h * 0.23, 6, rng, false)
  for (let i = 0; i < 12; i++) {
    const x = rng() * w,
      y = h * (0.57 + rng() * 0.4),
      r = 6 + rng() * 12
    const color = i < 6 ? '#94cdee' : '#77bee6'
    for (let a = -r; a <= r; a += 2) {
      const d = 1 - Math.abs(a) / r
      box(x + a, y, 3, (d * 0.91 + rng() * 0.34) * r, color)
      if (rng() < 0.55) oval(x + a, y - 1, 2, 1 + rng() * 6, '#7ccdd8')
    }
    box(x - r, y, 2 * r, 2, '#9fe3d9')
  }
  for (let i = 0; i < 12; i++) cloud(c, rng() * w, h * (0.89 + 0.2 * rng()), 14 + rng() * 22, rng, true)
  for (let i = 0; i < 100; i++) {
    const x = rng() * w,
      y = rng() * h
    if (i % 8 === 0) spark(c, x, y, 2, '#ffffff99')
    else box(x, y, 1, 1, '#ffffffaa')
  }
  if (!home) return
  const small = w < 340
  const a = small ? Math.round(w * 0.12) : Math.round(w * 0.127)
  const b = small ? Math.round(h * 0.91) : Math.round(h * 0.715)
  const d = small ? Math.round(w * 0.94) : Math.round(w * 0.875)
  const e = small ? Math.round(h * 0.93) : Math.round(h * 0.589)
  const r = small ? 42 : Math.min(64, Math.round(w * 0.137))
  base(c, d, e, Math.round(r * 0.81), rng, true)
  cloud(c, d - r * 0.19, e + r * 1.3, Math.max(10, r * 0.27), random(80), false)
  cloud(c, d - r * 0.48, e + r * 1.43, r * 0.34, random(55), true)
  tree(c, d + 22, e - 4, 13, rng)
  tower(c, d - 1, e - 4)
  for (const i of [-0.6, 0.49, 0.7]) leaves(c, d + r * i, e - 4, 8, rng)
  for (let i = 0; i < 10; i++)
    flower(c, d + r * (rng() * 0.47 + 0.16), e - 5 + rng() * 4, 1, i % 3 ? '#fff' : '#ff717b')
  base(c, a, b, r, rng, false)
  tree(c, a - 30, b - 7, 31, rng)
  for (const i of [-0.82, -0.6, -0.35, 0.63, 0.82]) leaves(c, a + i * r, b - 5, 5 + rng() * 6, rng)
  for (let i = 0; i < 22; i++) {
    const x = a + (rng() - 0.5) * r * 1.9
    if (Math.abs(x - a - 7) > 12)
      flower(c, x, b - 7 + rng() * 6, 1, ['#ff6999', '#fff8db', '#ffac31'][i % 3])
  }
  for (let i = 0; i < 17; i++) {
    const z = i % 2 ? 1 : -1,
      dx = rng() * 0.26 * w
    const x = z === 1 ? dx : w - dx
    const y = h + 4 + dx * 0.44
    leaves(c, x, y, 24 + rng() * 23, rng, 1)
  }
  for (const x of [0, w]) {
    for (let i = 0; i < 5; i++)
      leaves(c, x + (x === 0 ? 1 : -1) * rng() * 52, h - 6 + rng() * 13, 11 + rng() * 12, rng)
    for (let i = 0; i < 12; i++)
      flower(c, x + (x === 0 ? 1 : -1) * rng() * 52, h - rng() * 12, 2, i % 2 ? '#fff5bf' : '#ff8696')
  }
  return { a, b, d, e, r, small }
}
export function sky(canvas, home) {
  const c = canvas.getContext('2d', { alpha: false }),
    still = document.createElement('canvas')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  let w,
    h,
    data,
    raf,
    last = 0
  function resize() {
    const scale = Math.max(2, Math.round(Math.min(innerWidth / 390, innerHeight / 235)))
    w = canvas.width = still.width = Math.ceil(innerWidth / scale)
    h = canvas.height = still.height = Math.ceil(innerHeight / scale)
    data = backdrop(still.getContext('2d'), w, h, home)
    draw(0)
  }
  function draw(t) {
    c.drawImage(still, 0, 0)
    if (!home) return
    const { a, b, d, e, r, small } = data
    const { box, oval } = brush(c)
    sails(c, d - 1, e - 36, t)
    for (let i = 0; i < 10; i++)
      box(
        d - r * 0.39 + ((i * 7) % (r * 0.29)),
        e + ((t * 33 + i * 11) % (r * 0.93)),
        1,
        3 + (i % 5),
        '#edffff',
      )
    oval(a + 8, b - 3, 16, 3, '#72ae3d')
    cat(c, a + 7, b - 3, small ? 1 : 2, 0, t)
    const sx = a + r * 0.69,
      sy = Math.round(b - (small ? 29 : 49) + 3 * Math.sin(t * 2))
    star(c, sx, sy)
    spark(c, sx - 9, sy - 7, Math.round(2 + Math.sin(t * 3)))
    spark(c, sx + 10, sy + 3, Math.round(1 + Math.cos(t * 4)))
    for (let i = 0; i < 3; i++) {
      const x = w * 0.72 + ((t * 4 + i * 9) % (w * 0.22)),
        y = h * 0.245 + Math.sin(i * 6.9) * 16 + Math.sin(t * 0.8 + i) * 2
      box(x, y, 2, 1, '#426da3')
      for (const z of [-1, 1])
        box(x + z * 2, y + Math.round(1.4 * Math.sin(t * 4 + i)) - 1, 2, 1, '#426da3')
    }
    for (let i = 0; i < 26; i++) {
      const x = (i * 103 + t * 2) % w,
        y = (i * 77 + Math.cos(t + i) * 3) % h
      if (Math.abs(x - a - 7) < 30 && Math.abs(y - b + 29) < 32) continue
      spark(c, x, y, Math.round(1.4 + Math.sin(t * 2 + i * 3)), i % 2 ? '#ffffb8' : '#ffffff')
    }
  }
  function anim(ms) {
    if (ms - last > 65) {
      draw(ms / 1000)
      last = ms
    }
    raf = requestAnimationFrame(anim)
  }
  resize()
  if (home && !reduce) raf = requestAnimationFrame(anim)
  addEventListener('resize', resize)
  return () => {
    cancelAnimationFrame(raf)
    removeEventListener('resize', resize)
  }
}
