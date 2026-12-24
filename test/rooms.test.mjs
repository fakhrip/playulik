import { once } from 'node:events'
import assert from 'node:assert/strict'
import test from 'node:test'
import { starter } from '../public/model.js'
import { createRoomServer } from '../server.mjs'

// Real HTTP clients share one room. A manual clock avoids waiting for timers.
async function classroom(t) {
  let time = 1000
  const server = createRoomServer(() => time).listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  const origin = 'http://127.0.0.1:' + server.address().port
  async function post(path, body, expected = 200) {
    const response = await fetch(origin + '/api/' + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = await response.json()
    assert.ok(
      [].concat(expected).includes(response.status),
      `${path} returned ${response.status}: ${data.error ?? ''}`,
    )
    if (!response.ok) assert.ok(data.error)
    return data
  }
  return {
    origin,
    post,
    tick(ms) {
      time += ms
    },
    state: (who, status) => post('state', who, status),
    act: (who, action, extra, status) => post('action', { ...who, action, ...extra }, status),
  }
}

function stars() {
  const game = starter()
  const q = game.questions.find((q) => q.kind === 'stars')
  game.questions = [q, q]
  game.seconds = 0
  return game
}

test('only the host sets the pace and results stay hidden until reveal', async (t) => {
  const { origin, post, state, act } = await classroom(t)
  const game = stars()
  const { correct, choices } = game.questions[0]
  const host = await post('create', { game })
  const { pin } = host
  assert.match(pin, /^\d{6}$/)
  assert.equal(host.shareOrigin, origin)
  await act(host, 'start', {}, 409)
  const sam = await post('join', { pin, name: 'Sam', avatar: 3 })
  const lee = await post('join', { pin, name: 'Lee', avatar: 4 })
  await post('join', { pin, name: ' sam ' }, 409)
  const lobby = await state(sam)
  assert.equal(lobby.me.avatar, 3)
  assert.equal(lobby.players.length, 2)
  assert.equal(lobby.question, null)
  assert.equal(lobby.host, false)
  await act(sam, 'start', {}, 403)
  const live = await act(host, 'start')
  assert.equal(live.phase, 'playing')
  assert.equal(live.remaining, null)
  await act(host, 'next', {}, 409)
  await act(lee, 'answer', { round: 0, choice: choices.length }, 400)
  const wrong = (correct + 1) % choices.length
  await act(lee, 'answer', { round: 0, choice: wrong })
  await act(sam, 'answer', { round: 0, choice: correct })
  await act(lee, 'answer', { round: 0, choice: correct }, 409)
  const pending = await state(lee)
  assert.equal(pending.choice, wrong)
  assert.ok(pending.players.every((p) => p.answered && p.score === 0 && !('choice' in p)))
  assert.equal(pending.question.correct, undefined)
  assert.equal(pending.question.explanation, undefined)
  assert.equal(pending.counts, undefined)
  assert.ok(!JSON.stringify(pending).includes(host.token))
  assert.ok(!JSON.stringify(pending).includes(sam.token))
  await act(sam, 'reveal', {}, 403)
  const results = await act(host, 'reveal')
  assert.equal(results.counts[correct], 1)
  assert.equal(results.counts[wrong], 1)
  assert.equal(results.question.correct, correct)
  await act(host, 'reveal', {}, 409)
  assert.equal((await state(sam)).award, game.points)
  assert.equal((await state(lee)).award, 0)
  assert.equal((await act(host, 'next')).round, 1)
  assert.equal((await state(sam)).choice, null)
  await act(sam, 'answer', { round: 0, choice: correct }, 409)
  await act(host, 'reveal')
  assert.equal((await act(host, 'next')).phase, 'finished')
  assert.equal((await state(sam)).me.score, game.points)
  await post('join', { pin, name: 'Jo' }, 409)
  const replay = await act(host, 'replay')
  assert.equal(replay.phase, 'lobby')
  assert.equal(replay.round, 0)
  assert.ok(replay.players.every((p) => !p.answered && p.score === 0))
  await act(sam, 'leave')
  await state(sam, 401)
  assert.equal((await state(host)).players.length, 1)
  await act(host, 'leave')
  await state(lee, 404)
})

test('a deadline closes the round before handling a late answer, even without host polls', async (t) => {
  const { post, state, act, tick } = await classroom(t)
  const game = stars()
  game.seconds = 30
  const host = await post('create', { game })
  const student = await post('join', { pin: host.pin, name: 'Dewi' })
  await act(host, 'start')
  tick(29999)
  assert.equal((await state(student)).remaining, 1)
  tick(1)
  await act(student, 'answer', { round: 0, choice: game.questions[0].correct }, 409)
  assert.equal((await state(student)).phase, 'reveal')
  assert.equal((await state(student)).me.score, 0)
  await act(host, 'next')
  assert.equal((await state(student)).remaining, 30)
  assert.equal((await act(host, 'end')).phase, 'finished')
  tick(2 * 60 * 60 * 1000)
  await state(student, 404)
})

test('invalid drafts, unknown sessions and private files are rejected', async (t) => {
  const { origin, post, state } = await classroom(t)
  await post('create', { game: null }, 400)
  await post('create', { game: { ...stars(), questions: [] } }, 400)
  const { pin } = await post('create', { game: stars() })
  await post('join', { pin, name: '  ' }, 400)
  await post('join', { pin, name: 'Mia', avatar: 42 }, 400)
  await state({ pin, token: 'invalid' }, 401)
  await state({ pin: '000000' }, 404)
  assert.equal((await fetch(origin + '/server.mjs')).status, 404)
  assert.equal((await fetch(origin + '/public/..%2f..%2fpackage.json')).status, 404)
  assert.equal((await fetch(origin + '/model.js')).status, 200)
})

test('target rounds check pad IDs and replay the arithmetic before accepting an answer', async (t) => {
  const { post, act, state } = await classroom(t)
  const game = starter()
  game.questions = game.questions.filter((q) => q.kind === 'target')
  const pads = game.world.props.filter((p) => p.effect === 'math')
  const add = pads.find((p) => p.op === '+').id
  const double = pads.find((p) => p.op === '×').id
  const host = await post('create', { game })
  const player = await post('join', { pin: host.pin, name: 'Dimas' })
  await act(host, 'start')
  const answer = { round: 0, choice: 0 }
  for (const steps of [undefined, ['unknown'], [add, double]]) {
    await act(player, 'answer', { ...answer, steps }, 400)
  }
  assert.equal((await state(player)).me.answered, false)
  await act(player, 'answer', { ...answer, steps: [add, add, double] })
  await act(host, 'reveal')
  const result = await state(player)
  assert.equal(result.counts, undefined)
  assert.equal(result.award, game.points)
  assert.equal(result.me.score, game.points)
})

test('concurrent submissions lock one choice and sessions cannot cross rooms', async (t) => {
  const { post, act, state } = await classroom(t)
  const game = stars()
  const host = await post('create', { game })
  const otherHost = await post('create', { game })
  const student = await post('join', { pin: host.pin, name: 'Jo' })
  await state({ ...host, pin: otherHost.pin }, 401)
  await state({ ...student, pin: otherHost.pin }, 401)
  assert.deepEqual((await state(otherHost)).players, [])
  await act(host, 'start')
  const submissions = await Promise.all(
    [0, 1].map((choice) => act(student, 'answer', { round: 0, choice }, [200, 409])),
  )
  assert.equal(submissions.filter((r) => r.error).length, 1)
  const locked = (await state(student)).choice
  const { counts } = await act(host, 'reveal')
  assert.equal(counts[locked], 1)
  assert.equal(
    counts.reduce((sum, n) => sum + n),
    1,
  )
})
