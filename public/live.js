import { $, screen, toast, esc, icon, avatar, confirmAction, tool, paintAvatars } from './ui.js'
import { play, objective, answers } from './play.js'
import { qr } from './qr.js'
const sessionKey = (pin) => 'playulik.session.' + pin
async function post(path, body) {
  const response = await fetch('/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  })
  const data = await response.json()
  if (!response.ok) throw Object.assign(new Error(data.error), { status: response.status })
  return data
}
export async function connect(path, body) {
  const { pin, token } = await post(path, body)
  sessionStorage.setItem(sessionKey(pin), token)
  location.hash = 'room/' + pin
}
function roster(players, finish = false) {
  if (!players.length) return '<p class="note">Waiting for players to join…</p>'
  const ranked = finish ? [...players].sort((a, b) => b.score - a.score) : players
  return ranked
    .map(
      (p) =>
        `<div class="player ${p.answered && !finish ? 'done' : ''}">${avatar(p.avatar)}<span>${esc(p.name)}</span>${finish ? `<strong>${p.score} pts</strong>` : p.answered ? icon('check') : ''}</div>`,
    )
    .join('')
}
function copyInvite(link) {
  const input = $('#link')
  input.select()
  if (navigator.clipboard?.writeText)
    navigator.clipboard
      .writeText(link)
      .then(() => toast('Invite copied'))
      .catch(() => toast('Select the link and copy it.'))
  else toast(document.execCommand('copy') ? 'Invite copied' : 'Select the link and copy it.')
}
function lobby(s) {
  const link = s.shareOrigin + '/#join/' + s.pin
  const image = qr(link)
  return `<section class="panel result lobby stack">
 <h1>${esc(s.title)}</h1>
 ${
   s.host
     ? `<div class="invitation row center">
 <div class="stack"><span>Game PIN</span><strong class="code">${s.pin}</strong><span>${image ? 'Scan to join or enter the PIN' : 'Open the link or enter the PIN'}</span></div>${image ? `<div class="qr">${image}</div>` : ''}</div>
 <div class="row"><input id="link" aria-label="Invitation link" readonly value="${esc(link)}"><button id="copy">${icon('copy')} Copy</button></div>`
     : `<div class="waiting">${avatar(s.me.avatar)}<h2>You’re in, ${esc(s.me.name)}!</h2><p>Waiting for your teacher to start.</p></div>`
 }
 <h3 id="count"></h3><div class="roster" id="roster"></div>
 ${s.host ? `<button class="primary" id="start">Start game ${icon('play')}</button>` : ''}
 </section>`
}
function content(s) {
  const { question: q, phase, me, host, choice, award, round, total, title, players } = s
  if (phase === 'lobby') return lobby(s)
  if (phase === 'finished')
    return `<section class="panel result stack"><h3>${esc(title)}</h3><h1>Final scores</h1>
 ${me ? `<div class="row center">${avatar(me.avatar)}<h2>${esc(me.name)} · ${me.score} points</h2></div>` : ''}
 <div class="roster scores" id="roster">${roster(players, true)}</div>
 <div class="row wrap center">${host ? '<button id="return">Back to editor</button><button class="primary" id="replay">Play again</button>' : '<button class="primary" id="return">Leave game</button>'}</div></section>`
  const math = q.kind === 'target'
  if (phase === 'playing' && !host)
    return `<section class="panel result stack"><div class="row center">${avatar(me.avatar)}<h1>Answer locked in!</h1></div>
 <h2>${esc(math ? q.target : q.choices[choice])}</h2><p>Watch for the reveal.</p></section>`
  const answer = answers(q, host ? s.counts : [], choice)
  return `<section class="panel result scoreboard stack"><div class="row center"><span class="round">Round ${round + 1} of ${total}</span>${s.remaining != null ? `<strong id="timer">${s.remaining}s</strong>` : ''}</div>
 ${objective(q)}
 ${
   phase === 'playing'
     ? `${math ? '' : answers(q)}<h2 id="count"></h2><div class="roster" id="roster"></div>
 <div class="row wrap center"><button id="end">End game</button><button id="reveal" class="primary">Reveal answer ${icon('arrow')}</button></div>`
     : `${host ? '<h2 id="count"></h2>' : `<div class="row center">${avatar(me.avatar)}<h2>${choice === null ? 'Time’s up' : choice === q.correct ? 'Great work!' : 'Keep going!'} · +${award} pts</h2></div>`}
 ${math ? '' : answer}
 <p>${esc(q.explanation)}</p>
 ${host ? `<button id="next" class="primary">${round + 1 === total ? 'Final scores' : 'Next round'} ${icon('arrow')}</button>` : `<p class="note">${me.score} points so far · Waiting for your teacher</p>`}`
 }
 </section>`
}
export function room(pin) {
  const token = sessionStorage.getItem(sessionKey(pin))
  if (!token) {
    location.replace('#join/' + pin)
    return
  }
  const credentials = { pin, token }
  let previous = '',
    timer,
    busy = false,
    seq = 0,
    alive = true,
    host = false,
    rosterKey = '',
    offline = false
  function stop() {
    alive = false
    seq++
    clearTimeout(timer)
  }
  function leave() {
    sessionStorage.removeItem(sessionKey(pin))
    stop()
    location.replace(host ? '#create' : '#')
  }
  function exit() {
    confirmAction(
      host ? 'Close this room?' : 'Leave this game?',
      host
        ? 'This ends the session for everyone. Your island stays saved on this browser.'
        : 'You’ll lose your place and score.',
      'Leave',
      () => act('leave'),
    )
  }
  function update(s) {
    host = s.host
    const active = !host && s.phase === 'playing' && s.choice === null
    const key = [s.phase, s.round, s.choice].join(':')
    if (key !== previous) {
      previous = key
      rosterKey = ''
      if (active) play(s, (choice, steps) => act('answer', { choice, steps, round: s.round }), exit)
      else {
        screen(
          'centerpage live',
          `<div class="livebar row">${tool('exit', 'close', host ? 'Close room' : 'Leave game', 'small')}<span>PIN ${pin}</span></div>${content(s)}`,
        )
        $('#exit').onclick = exit
        for (const action of ['start', 'reveal', 'next', 'replay'])
          if ($('#' + action)) $('#' + action).onclick = () => act(action)
        if ($('#end'))
          $('#end').onclick = () =>
            confirmAction(
              'End the game?',
              'This will score the current round and show the final scores.',
              'End game',
              () => act('end'),
            )
        if ($('#return')) $('#return').onclick = () => act('leave')
        if ($('#copy')) $('#copy').onclick = () => copyInvite($('#link').value)
        if ($('#link')) $('#link').onclick = (e) => e.target.select()
      }
    }
    if ($('#timer')) $('#timer').textContent = s.remaining + 's'
    const list = s.players,
      n = list.length,
      submitted = list.filter((p) => p.answered).length
    if ($('#count'))
      $('#count').textContent =
        s.phase === 'lobby'
          ? `${n} player${n === 1 ? '' : 's'}`
          : s.phase === 'reveal'
            ? s.counts
              ? `${s.counts[s.question.correct]} of ${n} correct`
              : `${submitted} of ${n} reached the target`
            : `${submitted} of ${n} answered`
    if ($('#start')) $('#start').disabled = n === 0
    if ($('#roster') && rosterKey !== JSON.stringify(list)) {
      rosterKey = JSON.stringify(list)
      $('#roster').innerHTML = roster(list, s.phase === 'finished')
      paintAvatars($('#roster'))
    }
  }
  function handleError(err) {
    if (err.status === 401 || err.status === 404) {
      leave()
      toast('That room has closed.')
    } else if (err.status) toast(err.message)
    else if (!offline) {
      offline = true
      toast('Connection interrupted. Reconnecting…')
    }
  }
  function schedule() {
    if (alive) timer = setTimeout(sync, offline ? 2000 : 900)
  }
  async function sync() {
    const id = ++seq
    try {
      const data = await post('state', credentials)
      if (!alive || id !== seq) return
      if (offline) toast('Reconnected')
      offline = false
      update(data)
    } catch (err) {
      if (id === seq) handleError(err)
    } finally {
      if (id === seq) schedule()
    }
  }
  async function act(action, params = {}) {
    if (!alive || busy) return
    busy = true
    seq++
    clearTimeout(timer)
    try {
      const s = await post('action', { ...credentials, action, ...params })
      if (!alive) return
      if (action === 'leave') leave()
      else update(s)
    } catch (err) {
      if (action === 'answer' && err.status !== 409) throw err
      handleError(err)
    } finally {
      busy = false
      schedule()
    }
  }
  function check() {
    if (location.hash !== '#room/' + pin) {
      stop()
      removeEventListener('hashchange', check)
    }
  }
  addEventListener('hashchange', check)
  screen('centerpage', '<div class="panel title">Opening room…</div>')
  sync()
}
