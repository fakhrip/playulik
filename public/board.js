import { brush, random, cat, star, spark, flower, ink } from './pixel.js'
import { clamp, palette, prop } from './model.js'

const themes = {
  meadow: ['#9ee157', '#a6e75c', '#7cca47', '#d2f67b', '#429854', '#1f7865'],
  snow: ['#e1f7ff', '#d7f3ff', '#b0e4fd', '#ffffff', '#60b6e6', '#407cb3'],
  sunset: ['#ffc769', '#ffcf76', '#f6ae5f', '#ffe995', '#d9744a', '#a34456'],
}
const project = ({ x, y }) => [Math.round(32 + 24 * x), Math.round(56 + 17 * y)]
const W = 400,
  H = 238
const markers = ['A', 'B', 'C', 'D']
export function pieces(w, q) {
  const tokens =
    q.kind === 'stars'
      ? q.choices.map((_, i) => ({ ...w.stars[i], id: 'star' + i, marker: 'star', i }))
      : [{ ...w.goal, id: 'goal', marker: 'goal' }]
  return [...w.props, ...tokens, { ...w.spawn, id: 'spawn', marker: 'spawn' }]
}
export function position(e, canvas, snap = false) {
  const r = canvas.getBoundingClientRect()
  const scale = (v, max) => clamp(snap ? Math.round(v) : v, 0, max)
  return {
    x: scale((((e.clientX - r.left) * W) / r.width - 32) / 24, 14),
    y: scale((((e.clientY - r.top) * H) / r.height - 56) / 17, 8),
  }
}
function ground(w, grid) {
  const layer = document.createElement('canvas')
  layer.width = W
  layer.height = H
  const c = layer.getContext('2d')
  const { box, oval } = brush(c),
    rng = random(31),
    t = themes[w.theme]
  // Slices of soil and turf form a single vertical edge along the front.
  for (let x = 20; x < 380; x += 6) {
    const h = Math.floor(rng() * 9)
    box(x, 198, 6, 20 + h, '#503756')
    box(x, 198, 5, 18 + h, '#925363')
    box(x, 198, 4, 15 + h, '#bc7050')
    box(x, 198, 6, 7 + h * 0.7, t[5])
    box(x, 198, 6, 5 + h * 0.38, t[4])
    box(x, 198, 5, 3, t[2])
    if (rng() < 0.3) {
      box(x, 202, 1, 9 + h, t[5])
      for (let j = 0; j < 8 + h; j += 4) box(x - 1, 203 + j, 3, 2, j % 8 ? t[2] : t[4])
    }
  }
  box(19, 47, 362, 153, t[5])
  for (let i = 0; i < 15; i++)
    for (let j = 0; j < 9; j++) {
      const x = 20 + i * 24,
        y = 48 + j * 17
      box(x, y, 24, 17, t[(i + j) % 2])
      if (!j) box(x, y, 24, 2, t[3])
      if (grid) {
        box(x, y, 24, 1, '#214c621a')
        box(x, y, 1, 17, '#214c621a')
      }
      for (let k = 0; k < 4; k++)
        box(x + 2 + rng() * 18, y + 2 + rng() * 13, 1 + rng() * 3, 1, rng() < 0.4 ? t[2] : t[3])
      if (rng() < 0.43) {
        const a = x + rng() * 18 + 2,
          b = y + rng() * 12 + 3
        box(a, b, 3, 1, t[2])
        box(a + 2, b - 2, 1, 2, t[2])
        box(a - 1, b - 1, 1, 1, t[2])
      }
      if (rng() < 0.15) flower(c, x + 6, y + 8, 1, rng() > 0.5 ? '#fff' : '#fd8693')
    }
  return layer
}
function shade(col, t) {
  return (
    '#' +
    [1, 3, 5]
      .map((i) =>
        Math.round(parseInt(col.slice(i, i + 2), 16) * t)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}
// Every shape is a stack of horizontal slices. Paint uses the teacher's
// 8x8 image as a cross section, extruded one screen pixel at a time.
function object(c, p, x, y, theme) {
  const { box, oval, line } = brush(c)
  const r = Math.round(p.size * 10),
    h = Math.round(p.height * 15),
    color = palette[p.color]
  function disc(z, rx, col) {
    oval(x, y - z, rx, rx * 0.62, col)
  }
  function stack(z, height, rx, col) {
    for (let i = 0; i < height; i++) disc(z + i, rx, i === 0 ? ink : col)
  }
  if (p.shape === 'paint') {
    const step = r / 4,
      side = palette.map((k) => shade(k, 0.66))
    const cells = Array.from(p.pixels, (v, i) => ({
      v: parseInt(v, 16) - 1,
      u: (i % 8) - 4,
      b: Math.floor(i / 8) - 4,
    })).filter((cell) => cell.v >= 0)
    for (let z = 0; z < h; z++)
      for (const { u, b, v } of cells) {
        box(
          x + u * step,
          y + b * step * 0.65 - z,
          Math.ceil(step),
          Math.ceil(step * 0.65),
          z === h - 1 ? palette[v] : z === 0 ? ink : side[v],
        )
      }
  } else if (p.shape === 'pine') {
    stack(0, h * 0.56, r * 0.28, '#905844')
    const snow = theme === 'snow'
    for (let level = 0; level < 3; level++) {
      const start = Math.round(h * (0.26 + level * 0.22)),
        rad = (1.1 - 0.21 * level) * r
      for (let z = 0; z < h * 0.47; z++) {
        const w = Math.max(1, Math.ceil(rad * (1 - z / (h * 0.48))))
        const col =
          z === 0
            ? '#1b5052'
            : z < h * 0.1
              ? '#197864'
              : snow
                ? '#e3feff'
                : level === 2
                  ? '#85d64b'
                  : '#43b547'
        disc(start + z, w, col)
        if (z > h * 0.08)
          oval(
            x - w * 0.3,
            y - start - z - 1,
            w * 0.58,
            w * 0.39,
            snow ? '#fff' : level === 2 ? '#c1e74b' : '#7fd342',
          )
      }
    }
  } else if (p.shape === 'mushroom') {
    stack(0, h * 0.65, r * 0.42, '#ffdda0')
    box(x - 2, y - h * 0.46, 2, h * 0.4, '#fffbd4')
    for (let z = 0; z < h * 0.68; z++)
      disc(
        Math.round(0.54 * h + z),
        r * Math.sqrt(1 - (z / (h * 0.69)) ** 2),
        z === 0 ? ink : z < 3 ? '#b32e46' : '#ff5945',
      )
    for (const [a, b] of [
      [-0.6, -0.1],
      [0.23, -0.29],
      [0.68, 0.08],
      [-0.07, 0.12],
    ])
      oval(x + r * a, y - h + b * r, 2, 1.6, '#fff9c4')
  } else if (p.shape === 'rock') {
    for (let z = 0; z < h; z++)
      disc(z, r * (1 - 0.44 * (z / h) ** 3), z === 0 ? ink : z < h * 0.4 ? '#495572' : '#75819c')
    oval(x - 1, y - h, r * 0.62, r * 0.32, '#b3c3ca')
    box(x - 4, y - h, 4, 2, '#ecf1dd')
  } else if (p.shape === 'crate') {
    box(x - r, y - h - r * 0.5, 2 * r, h + r * 0.9, '#673c48')
    box(x - r + 1, y - h + 1, 2 * r - 2, h + r * 0.4 - 3, '#b55a39')
    box(x - r + 1, y - h - r * 0.5 + 1, 2 * r - 2, Math.max(1, r * 0.65), '#ffcb71')
    for (const d of [-1, 1])
      line(x - d * (r - 2), y - h + r * 0.2, x + d * (r - 2), y + r * 0.3 - 2, 2, '#ffa947')
  } else if (p.shape === 'flower') {
    for (const [u, v, k] of [
      [-0.45, -0.28, '#fffad7'],
      [0.2, -0.15, '#ff7b8c'],
      [0, 0.23, '#ffe882'],
    ]) {
      line(x + r * u, y + r * v, x + r * u, y + r * v - h * 0.55, 2, '#318a4b')
      flower(c, x + r * u, y + r * v - h * 0.55, r < 9 ? 1 : 2, k)
    }
  } else if (p.shape === 'crystal') {
    disc(0, r, '#525186')
    disc(2, r - 2, '#74ffff')
    for (let z = 0; z < h; z++) {
      const w = 1 + r * 0.65 * (1 - Math.abs(z / h - 0.5) * 2)
      box(x - w, y - 5 - z, 2 * w, 1, '#5948b3')
      box(x - w * 0.85, y - 5 - z, w, 1, '#9976ff')
      box(x - w * 0.85, y - 5 - z, w * 0.45, 1, '#ffd4ff')
    }
  } else if (p.shape === 'sign') {
    stack(0, h * 0.75, 2, '#925348')
    box(x - r, y - h, 2 * r, 10, '#633948')
    box(x - r + 1, y - h + 1, 2 * r - 2, 8, '#ffc475')
    box(x, y - h + 2, 2, 4, ink)
    box(x, y - h + 7, 2, 1, ink)
  } else {
    const lift = p.effect === 'block' ? h : 4
    stack(0, lift, r, shade(color, 0.6))
    disc(lift, r, color)
    disc(lift + 1, r - 2, '#f5f8ff')
    disc(lift + 1, r - 3, color)
    if (p.effect === 'push') {
      const a = (p.angle * Math.PI) / 180
      for (const v of [-1, 1])
        line(
          x + Math.cos(a) * 4 - 1,
          y - 6 + 2 * Math.sin(a),
          x - 4 * Math.cos(a) + 4 * v * Math.sin(a) - 1,
          y - 6 - 2 * Math.sin(a) - 3 * v * Math.cos(a),
          2,
          '#fff',
        )
    }
  }
}
export function thumbnails(root) {
  for (const c of root.querySelectorAll('canvas[data-shape]')) {
    const p = prop(c.dataset.shape, 0, 0)
    if (p.shape === 'paint')
      p.pixels = '0000000003300330333333333333333303333330003333000003300000000000'
    object(c.getContext('2d'), p, 16, 26, 'meadow')
  }
}
function flag(c, x, y, time) {
  const { box } = brush(c)
  box(x - 1, y - 23, 3, 23, ink)
  box(x - 1, y - 23, 1, 23, '#fff')
  for (let i = 1; i <= 15; i++) {
    const b = y - 22 + Math.round(Math.sin(time * 4 - 0.32 * i))
    box(x + i, b, 1, 10, '#b83553')
    box(x + i, b, 1, 8, '#ff6155')
  }
  star(c, x, y - 24, 0.5)
}
export function board(
  el,
  w,
  q,
  { editing = false, selected = '', player, avatar = 0, aim = () => null } = {},
) {
  const tokens = pieces(w, q),
    tiles = ground(w, editing)
  el.innerHTML = `<canvas width="${W}" height="${H}" aria-label="Game island"></canvas><div class="labels"></div>`
  const canvas = el.firstChild,
    c = canvas.getContext('2d')
  const labels = el.lastChild
  const sprites = new Map()
  for (const p of w.props) {
    const sprite = document.createElement('canvas')
    sprite.width = 64
    sprite.height = 90
    object(sprite.getContext('2d'), p, 32, 72, w.theme)
    sprites.set(p.id, sprite)
  }
  for (const p of tokens) {
    const [x, y] = project(p)
    let text = '',
      bottom = y - 16
    if (p.marker === 'star') {
      const label = q.choices[p.i]
      text = label.length > 9 || !label ? markers[p.i] : label
      bottom = y - 21
    } else if (p.effect === 'math') {
      text = p.op + p.value
      bottom = y - (p.shape === 'pad' ? 9 : 18)
    } else if (p.effect === 'tune') text = p.setting + ' ' + p.amount
    else if (p.effect === 'hint') text = '?'
    else if (p.effect === 'reset') text = '↺'
    else if (p.effect === 'warp') text = '↔'
    else if (p.marker === 'goal') text = 'Goal'
    else if (p.marker === 'spawn' && editing) text = 'Start'
    if (!text) continue
    const tag = document.createElement('span')
    tag.className = 'tag ' + (p.marker || p.effect)
    tag.dataset.id = p.id
    tag.style.left = (x / W) * 100 + '%'
    tag.style.top = (bottom / H) * 100 + '%'
    tag.textContent = text
    labels.append(tag)
  }
  let frame,
    last = 0
  const badges = [...labels.children].map((tag) => [tag, tokens.find((p) => p.id === tag.dataset.id)])
  function draw(ms) {
    const t = ms / 1000
    if (player)
      for (const [tag, p] of badges) {
        const near = Math.abs(player.x - p.x) < 1.05 && Math.abs(player.y - p.y) < 1.15
        tag.classList.toggle('near', near)
      }
    c.clearRect(0, 0, W, H)
    c.drawImage(tiles, 0, 0)
    const { oval, box } = brush(c)
    const items = tokens.map((p) => (p.marker === 'spawn' && player ? { ...p, ...player } : p))
    for (const p of items) {
      const [x, y] = project(p)
      if (p.id === selected) {
        box(x - 12, y - 9, 24, 18, '#3b31a5')
        box(x - 11, y - 8, 22, 16, '#fff4a8')
      }
      const r = p.marker ? 8 : p.size * 10
      oval(x + 1, y + 1, r, r * 0.49, '#19464c46')
    }
    const dest = aim()
    if (dest) {
      const [x, y] = project(dest)
      oval(x, y, 6, 4, '#fff')
      oval(x, y, 4, 2, '#62d3ae')
    }
    items.sort((a, b) => a.y - b.y + (a.marker === 'spawn' ? 0.5 : 0) - (b.marker === 'spawn' ? 0.5 : 0))
    for (const p of items) {
      const [x, y] = project(p)
      if (p.marker === 'spawn') {
        const z = clamp((p.z || 0) * 15, 0, y - 28)
        cat(c, x, y - z, 1, avatar, t, Math.hypot(p.vx, p.vy) > 0.5, p.flip)
      } else if (p.marker === 'star') {
        const sy = y - 10 + Math.round(Math.sin(t * 3 + p.i) * 2)
        star(c, x, sy)
        spark(c, x - 9, sy - 4, Math.round(1.6 + Math.cos(t * 4 + p.i)))
      } else if (p.marker === 'goal') flag(c, x, y, t)
      else c.drawImage(sprites.get(p.id), x - 32, y - 72)
    }
  }
  function animate(ms) {
    if (ms - last > 30) {
      draw(ms)
      last = ms
    }
    frame = requestAnimationFrame(animate)
  }
  draw(0)
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches || player)
    frame = requestAnimationFrame(animate)
  return () => cancelAnimationFrame(frame)
}
