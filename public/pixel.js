export const ink = '#293053'
export function random(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
}
export function brush(c) {
  function box(x, y, w, h, color) {
    c.fillStyle = color
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
  }
  function oval(x, y, rx, ry, color) {
    rx = Math.round(rx)
    ry = Math.round(ry)
    for (let i = -ry; i <= ry; i++) {
      const a = Math.floor(rx * Math.sqrt(1 - (i / (ry + 0.3)) ** 2))
      box(x - a, y + i, a * 2 + 1, 1, color)
    }
  }
  function line(x, y, x2, y2, w, color) {
    const n = Math.ceil(Math.hypot(x2 - x, y2 - y))
    for (let i = 0; i <= n; i++) {
      const t = i / (n || 1)
      box(x + (x2 - x) * t, y + (y2 - y) * t, w, w, color)
    }
  }
  function sprite(rows, colors, x, y, scale = 1, flip = false) {
    rows.forEach((row, j) =>
      [...row].forEach((ch, i) => {
        if (colors[ch])
          box(x + (flip ? row.length - 1 - i : i) * scale, y + j * scale, scale, scale, colors[ch])
      }),
    )
  }
  return { box, oval, line, sprite }
}
export const coats = [
  ['#fff8df', '#ffc883', '#eb4f41'],
  ['#ffb04f', '#e47142', '#3988ef'],
  ['#97ceff', '#6682d5', '#fe6b86'],
  ['#ffbad3', '#e481ab', '#7856c4'],
  ['#b0f399', '#46c88c', '#f98a41'],
  ['#c5a2ff', '#9164d1', '#27b7bd'],
]
export function cat(c, x, y, k = 1, index = 0, time = 0, walking = false, flip = false) {
  const { box, sprite } = brush(c)
  const [light, shade, scarf] = coats[index]
  const step = walking ? Math.round(Math.sin(time * 15)) : 0
  const lift = Math.abs(step) + (Math.sin(time * 2.7) > 0.65 ? 1 : 0)
  const map = {
    X: ink,
    w: light,
    d: shade,
    r: scarf,
    p: '#ff9689',
    g: '#59c84a',
    h: '#b8ec47',
    y: '#ffb125',
    s: '#cdd8e4',
    o: '#fff',
  }
  const rows = [
    '              XXXX        ',
    '       XXXX  XhhhgX       ',
    '      XhhggXXhgggX        ',
    '       XXggXgXXX          ',
    '      XX  XXgX     XX     ',
    '     XwwXX XX     XwwX    ',
    '     XwwwXXXXXXXXXwwwX    ',
    '     XwpwwwwwwwwwwwpwX    ',
    '     XwwwwwwwwwwwwwwwX    ',
    '    XwwwwwwwwwwwwwwwwwX   ',
    '    XwwwwwwwwwwwwwwwwwX   ',
    '    XwwwwwwXXwwwwwwXXwX   ',
    '   XwwwwwwwXXwwwwwwXXwwX  ',
    '   XwwwwppwXXwwwwwwXXppX  ',
    '   XdwwwwwwwwwXwwXwwwwwX  ',
    '    XdwwwwwwwwwXXwwwwwX   ',
    '     XXdwwwwwwwwwwwwXX    ',
    '       XXXXXXXXXXXXX      ',
    '      XrrrrrrrrrrryX      ',
    '      XXrrrrrrrrrXX       ',
    '     XwwXXwwwwwwXwwX      ',
    '     XdwXwwwwwwwXwwX      ',
    '      XXdwwwwwwwwXX       ',
    '       XddddddddwX        ',
    '       XXXXXXXXXXX        ',
  ]
  const left = Math.round(x - 13 * k),
    top = Math.round(y - (27 + lift) * k)
  function part(pattern, px, py) {
    sprite(pattern, map, left + (flip ? 26 - px - pattern[0].length : px) * k, top + py * k, k, flip)
  }
  part([' XX   ', 'XwwX  ', 'XdwX X', 'XdwwXw', ' Xddww', '  XXXX'], 1, 19 + (step > 0 ? 1 : 0))
  part(
    ['XXX     ', 'XrrXXXXX', ' Xrrrrrr', 'XrrrXXXX', 'XXXX    '],
    0,
    16 + Math.round(Math.sin(time * 5)),
  )
  const feet = ['XwwX', 'XdwX', 'XXXX']
  part(feet, 7 - step, 24 + lift - Math.max(0, step * 2))
  part(feet, 14 + step, 24 + lift + Math.min(0, step * 2))
  sprite(rows, map, left, top, k, flip)
  if (time % 4 > 3.8 && !walking) {
    for (const i of [11, 19]) box(left + (flip ? 24 - i : i) * k, top + 11 * k, k * 2, k * 2, light)
  }
}
export function star(c, x, y, k = 1) {
  brush(c).sprite(
    [
      '       XX       ',
      '      XhhX      ',
      '      XhwX      ',
      '     XhwwhX     ',
      ' XXXXhwwwhXXXX  ',
      'XhhwwwyywwwhhhX ',
      'XhwwyyyyyyyyhoX ',
      ' XhyyyyyyyyyoX  ',
      '  XhyyyyyyyoX   ',
      '   XyyyyyyooX   ',
      '   XyyyyyyyoX   ',
      '  XhyyyoyyyooX  ',
      '  XhyooXooyooX  ',
      '  XooXX XXoooX  ',
      '   XX     XXX   ',
    ],
    { X: '#8f512d', h: '#ffffa7', w: '#fffbd5', y: '#ffdb3b', o: '#ff941e' },
    x - 7 * k,
    y - 7 * k,
    k,
  )
}
export function spark(c, x, y, r, col = '#fff') {
  const { box } = brush(c)
  if (r < 1) return
  box(x, y - r, 1, 2 * r + 1, col)
  box(x - r, y, 2 * r + 1, 1, col)
  if (r >= 3) box(x - 1, y - 1, 3, 3, col)
}
export function flower(c, x, y, k = 1, color = '#fff6d4') {
  const { box } = brush(c)
  box(x, y, k, k * 4, '#357850')
  box(x - 2 * k, y + 2 * k, 2 * k, k, '#509232')
  box(x - k, y, 3 * k, k, color)
  box(x, y - k, k, 3 * k, color)
  box(x, y, k, k, '#ffad32')
}
export function leaves(c, x, y, r, rand, tone = 0) {
  const { oval, box } = brush(c)
  const cols = [
    ['#18495b', '#147068', '#21955f', '#5fc545', '#a4dd3b', '#e1f658'],
    ['#235273', '#166578', '#167c72', '#2a9b68', '#61c55a', '#95dc55'],
    ['#814576', '#c75085', '#f7788a', '#ff9ea4', '#ffc9af', '#ffe5c6'],
  ][tone]
  oval(x, y, r, r * 0.85, cols[0])
  oval(x, y - 1, r - 1, r * 0.85 - 1, cols[1])
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4,
      dist = r * (0.3 + rand() * 0.47),
      dx = Math.cos(a) * dist,
      dy = Math.sin(a) * dist * 0.85
    const j = dy > r * 0.25 ? 1 : dy > -0.2 * r ? 2 : 3
    oval(x + dx, y + dy - 1, r * 0.31, r * 0.24, cols[j])
    oval(x + dx - 1, y + dy - r * 0.13 - 1, r * 0.22, r * 0.16, cols[j + 1])
  }
  for (let i = 0; i < r * 1.6; i++) {
    const u = rand() * 2 - 1,
      v = (rand() - 0.75) * 0.9 * Math.sqrt(1 - u * u)
    box(x + u * r * 0.9, y + v * r - 1, rand() > 0.5 ? 2 : 1, 1, cols[v < -0.25 ? 5 : 3])
  }
}
