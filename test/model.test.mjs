import assert from 'node:assert/strict'
import test from 'node:test'
import { starter, validate, calculate, solves, prop, attainable } from '../public/model.js'
test('starter round has a repeatable physical solution and limits out-of-range arithmetic', () => {
  const { world, questions } = starter()
  const q = questions[1]
  const [a, b] = world.props.filter((p) => p.effect === 'math').map((p) => p.id)
  const moves = [a, a, b]
  assert.equal(calculate(world, moves), 12)
  assert.ok(solves(world, q, moves))
  assert.equal(calculate(world, [a, ...Array(14).fill(b)]), null)
  assert.equal(solves(world, q, [...moves, 'missing']), false)
  assert.equal(solves(world, q, [...Array(65).fill(b), ...moves]), false)
  assert.equal(attainable(world, 5), false)
})
test('rejects unsolvable numbers, repeated answers and overlapping pieces', () => {
  const game = starter()
  assert.equal(validate(game), '')
  game.questions[1].target = 5
  assert.match(validate(game), /number pads/)
  game.questions[1].target = 12
  game.questions[0].choices[0] = '6 '
  assert.match(validate(game), /different answer/)
  game.questions[0].choices[0] = '3'
  game.world.props.push(prop('flower', 7, 7))
  assert.match(validate(game), /overlapping/)
})
test('imported objects cannot override player or answer identities', () => {
  for (const change of [
    { marker: 'star' },
    { id: 'spawn' },
    { id: 'star0' },
    { effect: ['push'] },
    { effect: 'tune', setting: 'speed', amount: 5000 },
    { effect: 'tune', setting: 'props', amount: 0 },
    { shape: 'paint', pixels: 'x'.repeat(64) },
  ]) {
    const game = starter()
    Object.assign(game.world.props[0], change)
    assert.ok(validate(game))
  }
})
test('portals require a destination and art stays within the 8 by 8 palette', () => {
  const game = starter()
  game.world.props.push(prop('crystal', 4, 7))
  assert.match(validate(game), /portal/)
  game.world.props.push(prop('crystal', 9, 7))
  assert.equal(validate(game), '')
  const p = prop('paint', 6, 4)
  game.world.props.push(p)
  assert.match(validate(game), /Draw/)
  p.pixels = 'b'.repeat(64)
  assert.equal(validate(game), '')
})
