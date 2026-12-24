export const shapes = ['pine', 'mushroom', 'rock', 'crate', 'flower', 'crystal', 'pad', 'sign', 'paint']
export const effects = {
  none: 'Decorate',
  block: 'Block',
  slide: 'Slide',
  spring: 'Bounce up',
  push: 'Push',
  warp: 'Teleport',
  reset: 'Return to start',
  math: 'Change number',
  tune: 'Change physics',
  hint: 'Show hint',
}
export const palette = [
  '#433b65',
  '#fff6d7',
  '#f3575b',
  '#ffad37',
  '#ffd94a',
  '#88d43e',
  '#1ca87a',
  '#44caed',
  '#5470e6',
  '#b07ff7',
  '#fe91b1',
  '#b56748',
]
export const physics = {
  speed: [2, 9, 0.5],
  gravity: [8, 48, 1],
  jump: [0, 14, 0.5],
  grip: [2, 32, 1],
  wind: [-6, 6, 0.5],
  bounce: [0, 1, 0.05],
}
export const clamp = (x, min, max) => Math.max(min, Math.min(max, x))
export function prop(shape, x, y, extra = {}) {
  const effect =
    {
      pine: 'block',
      rock: 'block',
      mushroom: 'spring',
      crate: 'block',
      pad: 'push',
      sign: 'hint',
      crystal: 'warp',
    }[shape] || 'none'
  return {
    id: Math.random().toString(36).slice(2, 11),
    x,
    y,
    shape,
    effect,
    size: 1,
    height: 1,
    power: 11,
    angle: 0,
    setting: 'gravity',
    amount: 10,
    op: '+',
    value: 2,
    hint: 'Look for the golden stars!',
    color: 6,
    pixels: '0'.repeat(64),
    ...extra,
  }
}
export function stars(prompt = '', choices = ['', '', ''], correct = 0, explanation = '') {
  return { kind: 'stars', prompt, choices, correct, explanation }
}
export function target() {
  return {
    kind: 'target',
    prompt: 'Use the number pads, then reach the flag.',
    choices: [],
    correct: 0,
    target: 12,
    explanation: 'Try adding 3 twice and doubling the result.',
  }
}
export function meadow() {
  return {
    theme: 'meadow',
    spawn: { x: 7, y: 7 },
    goal: { x: 7, y: 1 },
    stars: [
      { x: 2, y: 2 },
      { x: 7, y: 1 },
      { x: 12, y: 2 },
      { x: 11, y: 7 },
    ],
    speed: 5,
    gravity: 24,
    jump: 8,
    grip: 16,
    wind: 0,
    bounce: 0.2,
    props: [
      prop('pine', 0, 1, { size: 1.4, height: 2 }),
      prop('pine', 1, 0, { height: 1.35 }),
      prop('rock', 3, 5, { height: 0.6 }),
      prop('flower', 2, 6),
      prop('pine', 14, 1, { height: 2, size: 1.5 }),
      prop('flower', 12, 6),
      prop('pine', 0, 7, { height: 1.6, size: 1.2 }),
      prop('pine', 14, 7, { height: 1.9, size: 1.3 }),
      prop('rock', 13, 8, { height: 0.65 }),
      prop('flower', 5, 1),
      prop('flower', 10, 2),
      prop('mushroom', 11, 5),
      prop('pad', 5, 4, { effect: 'math', value: 3, color: 8, size: 1.25 }),
      prop('pad', 9, 4, { effect: 'math', op: '×', value: 2, color: 9, size: 1.25 }),
    ],
  }
}
export function starter() {
  return {
    title: 'Multiplication Meadow',
    seconds: 0,
    points: 100,
    world: meadow(),
    questions: [
      stars(
        '3 baskets hold 2 apples each. How many apples in all?',
        ['5', '6', '9'],
        1,
        'Two apples in each of three baskets gives 2 + 2 + 2 = 6.',
      ),
      target(),
      stars(
        '4 friends each pick 3 flowers. How many flowers?',
        ['7', '9', '12'],
        2,
        'Four groups of three make 12 flowers.',
      ),
    ],
  }
}
export function operate(n, pad) {
  const value = pad.op === '+' ? n + pad.value : pad.op === '−' ? n - pad.value : n * pad.value
  return Math.abs(value) > 9999 ? null : value
}
export function calculate(w, steps) {
  let n = 0
  for (const id of steps) {
    const pad = w.props.find((p) => p.id === id && p.effect === 'math')
    if (!pad) return null
    n = operate(n, pad)
    if (n === null) return null
  }
  return n
}
export function solves(w, q, steps) {
  return Array.isArray(steps) && steps.length <= 64 && calculate(w, steps) === q.target
}
// Check whether an authored target is arithmetically reachable, independent of map geometry.
export function attainable(w, goal) {
  const pads = w.props.filter((p) => p.effect === 'math')
  const seen = new Set([0])
  let wave = [0]
  for (let i = 0; i < 64 && wave.length; i++) {
    const next = []
    for (const n of wave)
      for (const p of pads) {
        const v = operate(n, p)
        if (v === null) continue
        if (v === goal) return true
        if (!seen.has(v)) {
          seen.add(v)
          next.push(v)
        }
      }
    wave = next
  }
  return goal === 0
}
const num = (n, a, b) => Number.isFinite(n) && n >= a && n <= b
const int = (n, a, b) => Number.isInteger(n) && num(n, a, b)
const tile = (p) => p && int(p.x, 0, 14) && int(p.y, 0, 8)
const str = (s, max) => typeof s === 'string' && s.length <= max
const filled = (s, max) => str(s, max) && s.trim().length > 0
export function validate(g) {
  if (!filled(g?.title, 60)) return 'Give your game a title.'
  if (g.walkOnly != null && typeof g.walkOnly !== 'boolean') return 'Check the answer controls.'
  if (!int(g.seconds, 0, 180) || !int(g.points, 0, 1000)) return 'Check the time and points settings.'
  const w = g.world
  if (
    !tile(w?.spawn) ||
    !tile(w.goal) ||
    !['meadow', 'snow', 'sunset'].includes(w.theme) ||
    !Array.isArray(w.stars) ||
    w.stars.length !== 4 ||
    !w.stars.every(tile) ||
    !Array.isArray(w.props) ||
    w.props.length > 80
  )
    return 'Check your island layout.'
  if (Object.entries(physics).some(([key, [a, b]]) => !num(w[key], a, b)))
    return 'Check the physics settings.'
  const ids = new Set()
  for (const p of w.props) {
    if (
      !tile(p) ||
      !filled(p.id, 24) ||
      ids.has(p.id) ||
      /^(spawn|goal|star[0-3])$/.test(p.id) ||
      Object.hasOwn(p, 'marker') ||
      typeof p.effect !== 'string' ||
      !shapes.includes(p.shape) ||
      !Object.hasOwn(effects, p.effect) ||
      !num(p.size, 0.5, 2) ||
      !num(p.height, 0.25, 3) ||
      !num(p.power, 1, 30) ||
      !num(p.angle, 0, 360) ||
      !['+', '−', '×'].includes(p.op) ||
      !int(p.value, 1, 99) ||
      !str(p.hint, 100) ||
      !int(p.color, 0, 11) ||
      !str(p.pixels, 64) ||
      !/^[0-9a-c]{64}$/.test(p.pixels)
    )
      return 'Check your prop settings.'
    if (p.effect === 'tune') {
      if (
        typeof p.setting !== 'string' ||
        !Object.hasOwn(physics, p.setting) ||
        !num(p.amount, ...physics[p.setting])
      )
        return 'Choose a valid physics change.'
    }
    ids.add(p.id)
    if (p.shape === 'paint' && !/[1-9a-c]/.test(p.pixels)) return 'Draw your custom prop or remove it.'
  }
  if (!Array.isArray(g.questions) || !int(g.questions.length, 1, 30)) return 'Choose 1 to 30 rounds.'
  if (w.props.filter((v) => v.effect === 'warp').length === 1)
    return 'Add a second portal or change the Teleport action.'
  const targets = new Set()
  for (const [i, q] of g.questions.entries()) {
    const prefix = `Round ${i + 1} · `
    if (!filled(q?.prompt, 180) || !str(q.explanation, 280) || !Array.isArray(q.choices))
      return prefix + 'Add a question or instruction.'
    if (q.kind === 'stars') {
      if (
        !int(q.choices.length, 2, 4) ||
        !int(q.correct, 0, q.choices.length - 1) ||
        q.choices.some((v) => !filled(v, 48))
      )
        return prefix + 'Fill in each answer and select the correct one.'
      if (new Set(q.choices.map((v) => v.trim().toLowerCase())).size !== q.choices.length)
        return prefix + 'Give each star a different answer.'
    } else if (q.kind === 'target') {
      if (!int(q.target, -9999, 9999) || q.correct !== 0 || q.choices.length !== 0)
        return prefix + 'Choose a whole number from −9999 to 9999.'
      if (!targets.has(q.target) && !attainable(w, q.target))
        return prefix + 'Add or change number pads so students can make ' + q.target + '.'
      targets.add(q.target)
    } else return prefix + 'Choose a round type.'
  }
  const maxStars = Math.max(...g.questions.map((q) => q.choices.length))
  const fixed = [w.spawn, ...w.stars.slice(0, maxStars), ...w.props]
  const unique = (ts) => new Set(ts.map((p) => `${p.x},${p.y}`)).size === ts.length
  if (!unique(fixed) || (targets.size && !unique([w.spawn, w.goal, ...w.props])))
    return 'Move overlapping pieces to separate tiles.'
  return ''
}
