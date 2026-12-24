import { randomBytes, randomInt } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { networkInterfaces } from 'node:os'
import { pathToFileURL } from 'node:url'
import { solves, validate } from './public/model.js'

const IDLE_MS = 2 * 60 * 60 * 1000
const MAX_BODY = 256 * 1024
const secret = () => randomBytes(24).toString('base64url')

function requireThat(condition, message, status = 400) {
  if (!condition) throw Object.assign(new Error(message), { status })
}

// Prefer physical adapters when Docker, a VPN or a VM also has a LAN address.
function lanAddresses() {
  return Object.entries(networkInterfaces())
    .sort(
      ([a], [b]) =>
        +/virtual|vEthernet|docker|tun|vpn/i.test(a) - +/virtual|vEthernet|docker|tun|vpn/i.test(b),
    )
    .flatMap(([, entries]) => entries)
    .filter((ip) => ip.family === 'IPv4' && !ip.internal && !ip.address.startsWith('169.254.'))
    .map((ip) => ip.address)
}

function inviteOrigin(req) {
  const host = req.headers.host
  if (
    /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host) &&
    req.socket.server.address().address === '0.0.0.0'
  ) {
    const ip = lanAddresses()[0]
    if (ip) return `http://${ip}:${req.socket.localPort}`
  }
  return req.headers.origin === `https://${host}` ? `https://${host}` : `http://${host}`
}

function play(room, now) {
  room.phase = 'playing'
  room.until = room.game.seconds ? now + room.game.seconds * 1000 : null
  for (const player of room.players.values()) player.choice = null
}

// Only a transition out of playing can award points. Polls and duplicate
// reveal requests cannot score the same answer twice.
function reveal(room) {
  requireThat(room.phase === 'playing', 'This round is already closed.', 409)
  room.phase = 'reveal'
  const answer = room.game.questions[room.round].correct
  for (const player of room.players.values()) {
    if (player.choice === answer) player.score += room.game.points
  }
}

function hostAction(room, action, now) {
  switch (action) {
    case 'start':
      requireThat(
        room.phase === 'lobby' && room.players.size,
        'Wait for a player to join the lobby.',
        409,
      )
      play(room, now)
      break
    case 'reveal':
      reveal(room)
      break
    case 'next':
      requireThat(room.phase === 'reveal', 'Reveal the answer first.', 409)
      if (room.round + 1 === room.game.questions.length) room.phase = 'finished'
      else {
        room.round++
        play(room, now)
      }
      break
    case 'end':
      if (room.phase === 'playing') reveal(room)
      room.phase = 'finished'
      break
    case 'replay':
      requireThat(room.phase === 'finished', 'Finish this game before replaying.', 409)
      room.phase = 'lobby'
      room.round = 0
      for (const player of room.players.values()) {
        player.score = 0
        player.choice = null
      }
      break
    default:
      requireThat(false, 'Unknown host action.')
  }
}

function view(room, me, now) {
  const { pin, shareOrigin, phase, round, game } = room
  const players = Array.from(room.players.values(), ({ choice, ...player }) => ({
    ...player,
    answered: choice !== null,
  }))
  const state = {
    pin,
    shareOrigin,
    phase,
    round,
    total: game.questions.length,
    title: game.title,
    world: game.world,
    walkOnly: !!game.walkOnly,
    players,
    host: !me,
    me: me ? players.find((p) => p.id === me.id) : null,
    remaining: phase === 'playing' && room.until ? Math.ceil((room.until - now) / 1000) : null,
    choice: me?.choice ?? null,
    question: null,
  }
  if (phase === 'playing' || phase === 'reveal') {
    const { correct, explanation, ...publicQuestion } = game.questions[round]
    state.question = publicQuestion
    if (phase === 'reveal') {
      Object.assign(state.question, { correct, explanation })
      if (publicQuestion.kind === 'stars') {
        state.counts = publicQuestion.choices.map(() => 0)
        for (const player of room.players.values()) {
          if (player.choice !== null) state.counts[player.choice]++
        }
      }
      state.award = me?.choice === correct ? game.points : 0
    }
  }
  return state
}

function handle(rooms, path, body, req, now) {
  if (path === '/api/create') {
    const error = validate(body.game)
    requireThat(!error, error)
    requireThat(rooms.size < 200, 'Too many games are open. Try again later.', 503)
    let pin
    do {
      pin = String(randomInt(100000, 1000000))
    } while (rooms.has(pin))
    const token = secret()
    const shareOrigin = inviteOrigin(req)
    rooms.set(pin, {
      pin,
      shareOrigin,
      game: body.game,
      owner: token,
      players: new Map(),
      phase: 'lobby',
      round: 0,
      touched: now,
    })
    return { pin, token, shareOrigin }
  }
  const pin = typeof body.pin === 'number' ? String(body.pin) : body.pin
  const room = rooms.get(pin)
  requireThat(
    room && now - room.touched < IDLE_MS,
    'Game not found. Check the PIN with your teacher.',
    404,
  )
  if (room.phase === 'playing' && room.until && now >= room.until) reveal(room)

  if (path === '/api/join') {
    requireThat(room.phase !== 'finished', 'This game has ended.', 409)
    requireThat(room.players.size < 60, 'This game is full.', 409)
    const name = typeof body.name === 'string' ? body.name.normalize().trim().replace(/\s+/g, ' ') : ''
    requireThat(
      name && [...name].length <= 20 && !/[\p{Cc}\u202A-\u202E\u2066-\u2069]/u.test(name),
      'Enter a nickname of 1 to 20 characters.',
    )
    for (const player of room.players.values()) {
      requireThat(
        player.name.toLowerCase() !== name.toLowerCase(),
        'That nickname is taken. Try another.',
        409,
      )
    }
    const avatar = body.avatar ?? 0
    requireThat(Number.isInteger(avatar) && avatar >= 0 && avatar < 6, 'Choose a character.')
    const token = secret()
    room.players.set(token, { id: randomBytes(8).toString('hex'), name, avatar, score: 0, choice: null })
    return { pin, token, shareOrigin: room.shareOrigin }
  }

  const { token, action, round, choice } = body
  const owner = token === room.owner
  const me = room.players.get(token)
  requireThat(owner || me, 'Your session expired. Join again.', 401)
  if (owner) room.touched = now
  if (path === '/api/action') {
    if (action === 'leave') {
      if (owner) rooms.delete(pin)
      else room.players.delete(token)
      return { left: true }
    }
    if (owner) hostAction(room, action, now)
    else {
      requireThat(action === 'answer', 'Only the teacher can do that.', 403)
      requireThat(room.phase === 'playing' && round === room.round, 'This round is closed.', 409)
      requireThat(me.choice === null, 'Answer already locked in.', 409)
      const question = room.game.questions[round]
      if (question.kind === 'target') {
        requireThat(
          choice === 0 && Array.isArray(body.steps) && solves(room.game.world, question, body.steps),
          'Reach the target before entering the goal.',
        )
      } else {
        requireThat(
          Number.isInteger(choice) && choice >= 0 && choice < question.choices.length,
          'Choose an answer on the board.',
        )
      }
      me.choice = choice
    }
  }
  return view(room, me, now)
}

async function jsonBody(req) {
  requireThat(/^application\/json(?:;|$)/i.test(req.headers['content-type']), 'Expected JSON.', 415)
  requireThat(
    req.headers['sec-fetch-site'] !== 'cross-site',
    'Cross-site requests are not allowed.',
    403,
  )
  let size = 0
  const chunks = []
  for await (const chunk of req) {
    size += chunk.length
    requireThat(size <= MAX_BODY, 'This game is too large.', 413)
    chunks.push(chunk)
  }
  let body
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {}
  requireThat(body && typeof body === 'object' && !Array.isArray(body), 'Invalid request.')
  return body
}

const types = {
  html: 'text/html',
  js: 'text/javascript',
  css: 'text/css',
  svg: 'image/svg+xml',
  png: 'image/png',
  woff2: 'font/woff2',
  json: 'application/json',
  webp: 'image/webp',
}

export function createRoomServer(now = Date.now) {
  const rooms = new Map()
  const server = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Content-Type', 'application/json')
    try {
      const path = req.url.split('?')[0]
      if (/^\/api\/(create|join|action|state)$/.test(path)) {
        requireThat(req.method === 'POST', 'Expected POST.', 405)
        const body = await jsonBody(req)
        return res.end(JSON.stringify(handle(rooms, path, body, req, now())))
      }
      const file = path === '/' ? '/index.html' : path
      const ext = file.split('.').pop()
      requireThat(
        ['GET', 'HEAD'].includes(req.method) &&
          /^\/(?:[\w-]+\/)*[\w-][\w.-]*$/.test(file) &&
          Object.hasOwn(types, ext),
        'Not found.',
        404,
      )
      const data = await readFile(new URL(`./public${file}`, import.meta.url))
      res.setHeader('Content-Type', types[ext])
      res.end(data)
    } catch (error) {
      res.statusCode = error.status || (error.code === 'ENOENT' ? 404 : 500)
      res.end(
        JSON.stringify({ error: error.status ? error.message : 'Could not complete the request.' }),
      )
    }
  })
  const cleanup = setInterval(() => {
    for (const [pin, room] of rooms) if (now() - room.touched >= IDLE_MS) rooms.delete(pin)
  }, 60_000).unref()
  server.on('close', () => clearInterval(cleanup))
  return server
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const host = process.env.HOST || '0.0.0.0'
  const server = createRoomServer()
  server.listen(Number(process.env.PORT || 3000), host, () => {
    const addresses = host === '0.0.0.0' ? ['localhost', ...lanAddresses()] : [host]
    for (const address of addresses) {
      const domain = address.includes(':') ? `[${address}]` : address
      console.log(`Playulik   http://${domain}:${server.address().port}`)
    }
  })
}
