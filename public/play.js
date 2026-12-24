import { $, all, esc, icon, tool, screen, dispose, toast, avatar } from './ui.js'
import { board, pieces, position } from './board.js'
import { calculate } from './model.js'
import { spawn, tick } from './physics.js'
export function answers(q, counts = [], choice = null, select = false) {
  return `<div class="answers ${select ? 'pick' : ''}">${q.choices
    .map((v, i) => {
      const right = !select && q.correct === i
      return `<${select ? 'button' : 'div'} class="answer ${right ? 'right' : choice === i ? 'miss' : ''}" ${select ? `data-choice="${i}"` : ''}>
 <b>${'ABCD'[i]}</b><span>${esc(v)}</span>${right ? icon('check') : ''}${counts.length ? `<strong>${counts[i]}</strong>` : choice === i ? '<strong>You</strong>' : ''}</${select ? 'button' : 'div'}>`
    })
    .join('')}</div>`
}
export function objective(q) {
  return `<h2 class="question">${esc(q.prompt)}</h2>${q.kind === 'target' ? `<div class="counter">Make <strong>${q.target}</strong></div>` : ''}`
}
export function play(
  { world, question: q, round, total, me, remaining, walkOnly },
  submit,
  exit,
  preview = false,
) {
  const math = q.kind === 'target'
  const w = math ? world : { ...world, props: world.props.filter((p) => p.effect !== 'math') }
  const p = spawn(w),
    tokens = pieces(w, q)
  let disposed = false,
    dest = null,
    frame,
    elapsed = 0,
    prev = performance.now(),
    jump = false,
    locked = false,
    atFlag = false,
    away = 0
  const keys = new Set()
  screen(
    'play',
    `<header class="gamebar row spread"><div class="row">${tool('leave', 'back', preview ? 'Back to editor' : 'Leave game', 'small')}<strong>${preview ? 'Preview' : esc(me.name)}</strong></div>
 <span>Round ${round + 1} / ${total}</span><div class="row">${remaining == null ? '' : `<span id="timer">${remaining}s</span>`}<strong>${me.score} pts</strong></div></header>
 <section class="field stack"><div class="prompt">${objective(q)}</div>
 ${math ? `<div class="mathbar row center"><span id="history"></span><strong id="number">0</strong>${tool('restart', 'reset', 'Start over', 'small')}</div>` : ''}
 <div class="board" id="map"></div>
 <div class="playfooter stack">
 ${math ? '' : answers({ ...q, correct: undefined }, [], null, !walkOnly)}
 <div class="row center wrap"><span class="instructions" id="status">${math ? 'Step off and back on to reuse a pad. Reach the target, then visit the flag.' : walkOnly ? 'Walk to a star to answer.' : 'Walk to a star or tap an answer.'}</span>
 <button id="jump" class="small">${icon('jump')} Jump</button></div></div></section>`,
  )
  $('#leave').onclick = exit
  const map = $('#map'),
    status = $('#status'),
    initial = status.textContent
  let messageTimer
  function say(msg) {
    status.textContent = msg
    clearTimeout(messageTimer)
    messageTimer = setTimeout(() => (status.textContent = initial), 3000)
  }
  function updateNumber() {
    if (!math) return
    const n = calculate(w, p.steps)
    $('#number').textContent = n
    $('#number').classList.toggle('complete', n === q.target)
    const last = w.props.find((v) => v.id === p.steps.at(-1))
    $('#history').textContent = last
      ? `${calculate(w, p.steps.slice(0, -1))} ${last.op} ${last.value} =`
      : 'Start'
    if (n === q.target) say('You made it! Go to the flag.')
  }
  if (math) {
    $('#restart').onclick = () => {
      Object.assign(p, spawn(w))
      dest = null
      updateNumber()
      say('Back at the start.')
    }
    updateNumber()
  }
  async function choose(i) {
    if (locked) return
    locked = true
    dest = null
    try {
      await submit(i, p.steps.slice())
    } catch (err) {
      toast(err.message)
      Object.assign(p, spawn(w))
      updateNumber()
      locked = false
    }
  }
  all('[data-choice]').forEach((b) => (b.onclick = () => choose(+b.dataset.choice)))
  const keydown = (e) => {
    if ($('dialog').open || e.ctrlKey || e.altKey || e.metaKey) return
    if (!walkOnly && /^[1234]$/.test(e.key) && +e.key <= q.choices.length && !e.repeat)
      choose(+e.key - 1)
    if (e.code === 'Space' && document.activeElement.tagName !== 'BUTTON') {
      e.preventDefault()
      if (!e.repeat) jump = true
    }
    if (/^(Arrow(Up|Down|Left|Right)|[wasd])$/.test(e.key)) {
      e.preventDefault()
      keys.add(e.key)
      dest = null
    }
  }
  const up = (e) => keys.delete(e.key),
    blur = () => keys.clear()
  window.addEventListener('keydown', keydown)
  window.addEventListener('keyup', up)
  window.addEventListener('blur', blur)
  $('#jump').onclick = (e) => {
    jump = true
    e.currentTarget.blur()
  }
  const stop = board(map, w, q, { player: p, avatar: me.avatar, aim: () => dest })
  function walk(e) {
    const pos = position(e, map)
    const token =
      tokens.find((v) => v.id === e.target.dataset.id) ||
      tokens.find((v) => v.marker !== 'spawn' && Math.hypot(pos.x - v.x, pos.y + 0.5 - v.y) < 0.75)
    dest = token || pos
    away = 0
  }
  map.onpointerdown = (e) => {
    walk(e)
    map.setPointerCapture(e.pointerId)
  }
  map.onpointermove = (e) => {
    if (map.hasPointerCapture(e.pointerId)) walk(e)
  }
  function simulate() {
    const key = (a, b) => +(keys.has(a) || keys.has(b))
    let x = key('ArrowRight', 'd') - key('ArrowLeft', 'a'),
      y = key('ArrowDown', 's') - key('ArrowUp', 'w')
    if (dest) {
      x = dest.x - p.x
      y = dest.y - p.y
      away++
      if (Math.hypot(x, y) < 0.15 || away > 720) {
        dest = null
        x = y = 0
      }
    }
    const len = Math.hypot(x, y) || 1
    const id = tick(p, w, { x: x / len, y: y / len, jump })
    jump = false
    if (Math.abs(p.vx) > 0.1) p.flip = p.vx < 0
    if (id) {
      const piece = w.props.find((o) => o.id === id)
      if (piece.effect === 'hint') say(piece.hint)
      if (piece.effect === 'tune') say('New ' + piece.setting + ' · ' + piece.amount)
      if (piece.effect === 'math' && math) {
        if (calculate(w, [...p.steps, id]) === null) say('That step is outside −9999 to 9999.')
        else if (p.steps.length < 64) {
          p.steps.push(id)
          updateNumber()
        } else say('Step limit reached. Restart to try again.')
      }
      if (piece.effect === 'reset' || piece.effect === 'warp') {
        dest = null
        updateNumber()
      }
    }
    const near = (v) => Math.hypot(v.x - p.x, v.y - p.y) < 0.65 && p.z < 0.7
    if (math) {
      if (near(w.goal) && !atFlag) {
        if (calculate(w, p.steps) === q.target) choose(0)
        else say(`You have ${calculate(w, p.steps)}. Make ${q.target} first.`)
      }
      atFlag = near(w.goal)
    } else {
      const i = w.stars.slice(0, q.choices.length).findIndex(near)
      if (i >= 0) choose(i)
    }
  }
  function loop(now) {
    if (disposed) return
    elapsed += Math.min((now - prev) / 1000, 0.08)
    prev = now
    while (elapsed >= 1 / 120) {
      if (!locked && !$('dialog').open) simulate()
      elapsed -= 1 / 120
    }
    frame = requestAnimationFrame(loop)
  }
  frame = requestAnimationFrame(loop)
  dispose(() => {
    disposed = true
    cancelAnimationFrame(frame)
    clearTimeout(messageTimer)
    stop()
    removeEventListener('keydown', keydown)
    removeEventListener('keyup', up)
    removeEventListener('blur', blur)
  })
}
export function preview(game, i, back) {
  const question = game.questions[i]
  const result = (choice) => {
    const ok = question.correct === choice
    screen(
      'centerpage',
      `<section class="panel result stack"><div class="row center">${avatar(0)}<h1>${choice === null ? 'Time’s up' : ok ? 'Nice work!' : 'Try another star'}</h1></div>
 ${objective(question)}${answers(question, [], choice)}<p>${esc(question.explanation)}</p>
 <div class="row wrap center"><button id="edit">Back to editor</button><button id="retry">Try again</button>${game.questions.length > 1 ? `<button class="primary" id="next">Next round ${icon('arrow')}</button>` : ''}</div></section>`,
    )
    $('#edit').onclick = back
    $('#retry').onclick = () => preview(game, i, back)
    if ($('#next')) $('#next').onclick = () => preview(game, (i + 1) % game.questions.length, back)
  }
  let remaining = game.seconds || null
  play(
    {
      world: game.world,
      walkOnly: game.walkOnly,
      question,
      round: i,
      total: game.questions.length,
      remaining,
      me: { score: 0, avatar: 0 },
    },
    result,
    back,
    true,
  )
  if (remaining) {
    const clock = setInterval(() => {
      remaining--
      if (remaining === 0) result(null)
      else $('#timer').textContent = remaining + 's'
    }, 1000)
    dispose(() => clearInterval(clock))
  }
}
