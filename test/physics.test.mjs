import assert from 'node:assert/strict'
import test from 'node:test'
import { spawn, tick } from '../public/physics.js'

const idle = { x: 0, y: 0, jump: false }
const east = { ...idle, x: 1 }
const west = { ...idle, x: -1 }
const jump = { ...idle, jump: true }
const tile = (effect, options = {}) => ({
  id: effect,
  effect,
  x: 5,
  y: 4,
  size: 1,
  height: 1,
  angle: 0,
  power: 10,
  ...options,
})
function world(...props) {
  return {
    spawn: { x: 3, y: 4 },
    props,
    speed: 5,
    gravity: 24,
    jump: 8,
    grip: 16,
    wind: 0,
    bounce: 0.2,
  }
}

function run(p, w, frames, input = idle) {
  const events = []
  for (let i = 0; i < frames; i++) {
    const id = tick(p, w, input, 1 / 120)
    if (id !== null) events.push(id)
  }
  return events
}

test('held jump launches once and follows the gravity curve', () => {
  const w = world(),
    p = spawn(w)
  run(p, w, 40, jump)
  assert.ok(Math.abs(p.z - w.jump ** 2 / (2 * w.gravity)) < 1e-8)
  run(p, w, 70, jump)
  assert.equal(p.z, 0)
  assert.ok(p.grounded)
  tick(p, w, idle)
  tick(p, w, jump)
  assert.ok(p.z > 0)
})

test('walking hits a solid side, jumping allows landing on top, walking off falls', () => {
  const w = world(tile('block')),
    p = spawn(w)
  run(p, w, 100, east)
  assert.ok(Math.abs(p.x - 4.3) < 1e-8)
  assert.equal(p.z, 0)
  run(p, w, 25, { ...east, jump: true })
  run(p, w, 55)
  assert.equal(p.z, 1)
  assert.ok(p.grounded)
  run(p, w, 90, east)
  assert.ok(p.x > 6)
  assert.equal(p.z, 0)
})

test('a taller block stops jumping and reflects the incoming velocity', () => {
  const w = world(tile('block', { height: 2, size: 2 }))
  w.bounce = 1
  const p = spawn(w)
  p.x = 3.84
  p.vx = 5
  tick(p, w, { ...east, jump: true })
  assert.ok(Math.abs(p.x - 3.85) < 1e-8)
  assert.equal(p.vx, -5)
  run(p, w, 90, east)
  assert.ok(p.x <= 3.85)
  assert.equal(p.z, 0)
})

test('board corners contain the player and respect bounce', () => {
  const w = world(),
    p = spawn(w)
  Object.assign(p, { x: 14, y: 0, vx: 5, vy: -5 })
  tick(p, w, idle)
  assert.equal(p.x, 14)
  assert.equal(p.y, 0)
  assert.ok(p.vx < 0 && p.vy > 0)
  w.bounce = 0
  Object.assign(p, { x: 0, y: 8, vx: -5, vy: 5 })
  tick(p, w, idle)
  assert.deepEqual([p.x, p.y, p.vx, p.vy], [0, 8, 0, 0])
})

test('wind and directional push accelerate independently, ice preserves momentum', () => {
  const w = world(tile('push', { x: 3, angle: 90, power: 12 }))
  w.wind = -6
  const p = spawn(w)
  tick(p, w, idle)
  assert.ok(Math.abs(p.vx + 0.05) < 1e-8)
  assert.ok(Math.abs(p.vy - 0.1) < 1e-8)
  const ice = world(tile('slide', { x: 3 })),
    dry = world()
  const a = spawn(ice),
    b = spawn(dry)
  a.vx = b.vx = 3
  run(a, ice, 20)
  run(b, dry, 20)
  assert.ok(a.vx > 2.5 && b.vx < 0.3)
})

test('overlapping math and hint tiles return each id once per crossing', () => {
  const w = world(tile('math'), tile('hint', { x: 6 })),
    p = spawn(w)
  assert.deepEqual(run(p, w, 109, east), ['math', 'hint'])
  assert.deepEqual(run(p, w, 109, west), ['hint', 'math'])
})

test('jumping over an answer does not select it', () => {
  const w = world(tile('math')),
    p = spawn(w)
  assert.deepEqual(run(p, w, 120, { ...east, jump: true }), [])
})

test('a spring launches once, even if the player lands on the same tile', () => {
  const w = world(tile('spring', { power: 12 })),
    p = spawn(w)
  p.x = 5
  assert.equal(tick(p, w, idle), 'spring')
  assert.equal(p.vz, 12)
  assert.deepEqual(run(p, w, 160), [])
  assert.equal(p.z, 0)
})

test('reset clears steps, velocity and position without mutating the world', () => {
  const w = world(tile('reset')),
    p = spawn(w)
  p.steps.push('math')
  Object.assign(p, { x: 5, vx: 1 })
  assert.equal(tick(p, w, idle), 'reset')
  assert.deepEqual(p, spawn(w))
  assert.deepEqual(w.spawn, { x: 3, y: 4 })
})

test('warps select the next portal in order and suppress overlapping returns', () => {
  const w = world(
    tile('warp', { id: 'a', size: 2 }),
    tile('warp', { id: 'b', x: 6, size: 2 }),
    tile('warp', { id: 'c', x: 11 }),
  )
  const p = spawn(w)
  p.x = 5
  assert.deepEqual(run(p, w, 100), ['a'])
  assert.equal(p.x, 6)
  p.x = 11
  assert.deepEqual(run(p, w, 100), ['c'])
  assert.equal(p.x, 5)
})

test('a physics trigger changes one run and a reset restores the original values', () => {
  const w = world(tile('tune', { setting: 'gravity', amount: 9 }), tile('reset', { x: 8 }))
  const p = spawn(w)
  run(p, w, 53, east)
  assert.equal(p.overrides.gravity, 9)
  assert.equal(w.gravity, 24)
  assert.deepEqual(spawn(w).overrides, {})
  run(p, w, 20, jump)
  assert.ok(p.vz > 6)
  run(p, w, 210)
  assert.ok(run(p, w, 95, east).includes('reset'))
  assert.deepEqual(p.overrides, {})
})
