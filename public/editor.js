import { $, all, screen, icon, tool, toast, modal, dispose, esc, confirmAction } from './ui.js'
import {
  physics,
  starter,
  stars,
  target,
  validate,
  shapes,
  effects,
  palette,
  prop,
  meadow,
} from './model.js'
import { board, pieces, position, thumbnails } from './board.js'
import { preview, objective } from './play.js'
const key = 'playulik.draft.v1'
const cap = (t) => t[0].toUpperCase() + t.slice(1)
const names = {
  speed: 'Run speed',
  gravity: 'Gravity',
  jump: 'Jump strength',
  grip: 'Ground grip',
  wind: 'Wind →',
  bounce: 'Wall bounce',
}
const option = (v, text, selected) =>
  `<option value="${v}" ${selected === v ? 'selected' : ''}>${text}</option>`
const slider = (k, label, v, lo, hi, step = 1) =>
  `<label class="slider"><span>${label}</span><input type="range" id="${k}" min="${lo}" max="${hi}" step="${step}" value="${v}"><output>${v}</output></label>`
function readDraft() {
  try {
    const value = JSON.parse(localStorage.getItem(key))
    if (value?.questions?.length && value?.world) return value
  } catch {}
  return starter()
}
export function editor() {
  let game = readDraft(),
    i = 0,
    tab = 'Rounds',
    selected = '',
    brush = '',
    stop = () => {},
    drag = null,
    editing = false
  const history = []
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify(game))
    } catch {
      toast('Couldn’t save in this browser. Use the menu to download your game.')
    }
    $('#undo').disabled = !history.length
  }
  function mark() {
    const before = JSON.stringify(game)
    if (history.at(-1) !== before) history.push(before)
    if (history.length > 60) history.shift()
  }
  function update(fn) {
    mark()
    fn()
    save()
    render()
  }
  function bind(id, obj, k, number = false, rerender = false) {
    const el = $('#' + id)
    if (!el) return
    const apply = () => {
      if (!editing) {
        mark()
        editing = true
      }
      obj[k] = number ? Number(el.value) : el.value
      if (k === 'setting') obj.amount = game.world[obj.setting]
      if (
        k === 'effect' &&
        obj.effect === 'tune' &&
        (!Object.hasOwn(physics, obj.setting) || typeof obj.amount !== 'number')
      ) {
        obj.setting = 'gravity'
        obj.amount = 10
      }
      if (el.type === 'range') el.nextElementSibling.textContent = el.value
      save()
      if (rerender) {
        editing = false
        render()
      } else refresh()
    }
    el.onblur = () => (editing = false)
    if (el.tagName === 'SELECT') el.onchange = apply
    else el.oninput = apply
  }
  function reset() {
    i = 0
    selected = ''
    brush = ''
    tab = 'Rounds'
  }
  function menu() {
    const d = modal(
      'Your game',
      `<div class="stack"><p>Your draft saves on this browser. Download a copy to keep more games or use another computer.</p>
 <button id="download">${icon('save')} Download game</button><button id="import">${icon('load')} Open game file</button>
 <input type="file" accept=".json,application/json" id="file" hidden>
 <button id="new">${icon('plus')} New blank game</button><button id="sample">${icon('reset')} Load starter game</button></div>`,
    )
    $('#download').onclick = () => {
      if (!ready()) {
        d.close()
        return
      }
      const a = document.createElement('a')
      a.href = URL.createObjectURL(
        new Blob([JSON.stringify(game, null, 2)], { type: 'application/json' }),
      )
      a.download = (game.title.replace(/[^\p{L}\d_-]/gu, '-') || 'game') + '.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 1500)
      d.close()
    }
    function replace(next) {
      d.close()
      confirmAction(
        'Replace your draft?',
        'This replaces the game on this browser. You can undo while the editor stays open.',
        'Replace',
        () =>
          update(() => {
            game = next
            reset()
          }),
      )
    }
    $('#import').onclick = () => $('#file').click()
    $('#file').onchange = async (e) => {
      const file = e.target.files[0]
      if (!file) return
      try {
        if (file.size > 240000) throw Error('File too large')
        const data = JSON.parse(await file.text())
        const error = validate(data)
        if (error) {
          d.close()
          toast(error)
          return
        }
        replace(data)
      } catch {
        d.close()
        toast('Choose a Playulik JSON file under 240 KB.')
      }
    }
    $('#new').onclick = () =>
      replace({
        ...starter(),
        title: 'Untitled game',
        questions: [stars()],
        world: { ...meadow(), props: [] },
      })
    $('#sample').onclick = () => replace(starter())
  }
  function ready() {
    const error = validate(game)
    if (error) toast(error)
    return !error
  }
  function switchTab(name) {
    tab = name
    brush = ''
    if (tab !== 'Objects') selected = ''
    render()
  }
  function mount() {
    screen(
      'editor',
      `<header class="topbar row">
 ${tool('home', 'back', 'Back to home', 'small')}<input id="title" maxlength="60" aria-label="Game title" placeholder="Game title">
 ${tool('menu', 'menu', 'Game files and templates', 'small')}${tool('undo', 'undo', 'Undo', 'small')}
 <button id="preview" aria-label="Preview">${icon('play')}<span>Preview</span></button>
 <button class="primary" id="host">Host game ${icon('arrow')}</button></header>
 <div class="studio"><aside class="panel controls"><nav class="tabs">${['Rounds', 'Objects', 'Physics'].map((t) => `<button data-tab="${t}">${t}</button>`).join('')}</nav><div id="form"></div></aside>
 <section class="stage"><div id="question" class="prompt"></div><div id="map" class="board"></div>
 <div class="palette row center">${shapes.map((s) => `<button title="${s === 'paint' ? 'Draw a custom prop' : cap(s)}" data-shape="${s}"><canvas width="32" height="32" data-shape="${s}"></canvas>${s === 'paint' ? 'Draw' : cap(s)}</button>`).join('')}</div>
 <span class="instructions" id="guide"></span></section></div>`,
    )
    dispose(() => stop())
    $('#home').onclick = () => {
      location.hash = ''
    }
    $('#menu').onclick = menu
    $('#undo').onclick = () => {
      if (history.length) {
        game = JSON.parse(history.pop())
        i = Math.min(i, game.questions.length - 1)
        selected = ''
        brush = ''
        save()
        render()
      }
    }
    $('#preview').onclick = () => {
      if (ready()) preview(game, i, mount)
    }
    $('#host').onclick = async (e) => {
      if (!ready()) return
      const b = e.currentTarget
      b.disabled = true
      try {
        const { connect } = await import('./live.js')
        await connect('create', { game })
      } catch (err) {
        toast(err.message)
        b.disabled = false
      }
    }
    all('[data-tab]').forEach((b) => (b.onclick = () => switchTab(b.dataset.tab)))
    thumbnails($('.palette'))
    all('button[data-shape]').forEach(
      (b) =>
        (b.onclick = () => {
          brush = brush === b.dataset.shape ? '' : b.dataset.shape
          selected = ''
          tab = 'Objects'
          render()
        }),
    )
    const map = $('#map')
    map.onpointerdown = (e) => {
      if (e.button !== 0) return
      const spot = position(e, map, true)
      const list = pieces(game.world, game.questions[i])
      const p =
        list.find((p) => p.id === e.target.dataset.id) ||
        list.find((p) => p.x === spot.x && p.y === spot.y) ||
        (!brush && list.find((p) => p.x === spot.x && p.y === spot.y + 1 && p.shape !== 'pad'))
      if (brush) {
        if (p || reserved(spot)) {
          toast('Choose a free tile.')
          return
        }
        if (game.world.props.length >= 80) {
          toast('This island holds up to 80 objects.')
          return
        }
        const obj = prop(brush, spot.x, spot.y)
        if (brush === 'paint')
          obj.pixels = '0000000003300330333333333333333303333330003333000003300000000000'
        update(() => {
          game.world.props.push(obj)
          selected = obj.id
          brush = ''
        })
        return
      }
      if (!p) {
        selected = ''
        render()
        return
      }
      selected = p.id
      tab = 'Objects'
      drag = { p, x: e.clientX, y: e.clientY }
      map.setPointerCapture(e.pointerId)
      render()
    }
    map.onpointermove = (e) => {
      if (!drag) return
      const { x, y } = position(e, map, true)
      map.style.setProperty('--tile-x', (32 + x * 24) / 4 + '%')
      map.style.setProperty('--tile-y', (56 + y * 17) / 2.38 + '%')
      map.classList.toggle('blocked', reserved({ x, y }, drag.p.id))
      map.classList.add('dragging')
    }
    map.onpointercancel = () => {
      drag = null
      map.classList.remove('dragging')
    }
    map.onpointerup = (e) => {
      if (!drag) return
      const { p, x, y } = drag
      drag = null
      map.classList.remove('dragging')
      if (Math.hypot(e.clientX - x, e.clientY - y) < 6) return
      const pos = position(e, map, true)
      if (reserved(pos, p.id)) {
        toast('That tile is already in use.')
        return
      }
      update(() => {
        const w = game.world
        const item = p.marker === 'star' ? w.stars[p.i] : p.marker ? w[p.id] : p
        Object.assign(item, pos)
      })
    }
    render()
    save()
  }
  function reserved(pos, except) {
    const w = game.world
    const fixed = [...w.props, { ...w.spawn, id: 'spawn' }]
    const max = Math.max(...game.questions.map((v) => v.choices.length))
    if (except !== 'goal') w.stars.slice(0, max).forEach((a, k) => fixed.push({ ...a, id: 'star' + k }))
    if (!except?.startsWith('star') && game.questions.some((q) => q.kind === 'target'))
      fixed.push({ ...w.goal, id: 'goal' })
    return fixed.some((v) => v.id !== except && v.x === pos.x && v.y === pos.y)
  }
  function refresh() {
    const q = game.questions[i]
    $('#question').innerHTML = objective({ ...q, prompt: q.prompt || 'Write your question' })
    stop()
    stop = board($('#map'), game.world, q, { editing: true, selected })
    $('#guide').textContent = brush
      ? `Tap an empty tile to place ${brush === 'paint' ? 'your drawing' : 'a ' + brush}.`
      : 'Drag pieces to move them. Pick an object below the island to add it.'
  }
  function render() {
    editing = false
    const form = $('#form'),
      scroll = form.scrollTop
    $('#title').value = game.title
    bind('title', game, 'title')
    all('[data-tab]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tab === tab))
    all('button[data-shape]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.shape === brush))
    if (tab === 'Rounds') rounds(form)
    if (tab === 'Objects') objects(form)
    if (tab === 'Physics') settings(form)
    form.scrollTop = scroll
    refresh()
  }
  function rounds(form) {
    const q = game.questions[i],
      math = q.kind === 'target'
    form.innerHTML = `<div class="stack">
 <div class="row"><select id="round" aria-label="Current round">${game.questions.map((v, j) => option(j, `Round ${j + 1} · ${v.kind === 'stars' ? 'Answer stars' : 'Make a number'}`, i)).join('')}</select>
 ${tool('add', 'plus', 'Add round', 'small')}${tool('remove', 'trash', 'Remove round', 'small')}</div>
 <div class="switch row"><button id="stars" aria-pressed="${!math}">Answer stars</button><button id="target" aria-pressed="${math}">Make a number</button></div>
 <label>${math ? 'Instruction' : 'Question'}<textarea rows="2" id="prompt" maxlength="180" placeholder="Type your question">${esc(q.prompt)}</textarea></label>
 ${
   math
     ? `<label>Target number<input type="number" id="value" min="-9999" max="9999" value="${q.target}"></label><p class="note">Start at 0 and walk over number pads to reach the target. Select a pad to change its operation.</p>`
     : `<div class="stack choices"><label>Answers · Check the correct one</label>${q.choices
         .map(
           (
             v,
             j,
           ) => `<div class="row"><button class="correct" data-correct="${j}" aria-label="Mark ${'ABCD'[j]} correct" aria-pressed="${j === q.correct}">${j === q.correct ? icon('check') : 'ABCD'[j]}</button>
 <input id="answer${j}" maxlength="48" value="${esc(v)}" placeholder="Answer ${'ABCD'[j]}" aria-label="Answer ${'ABCD'[j]}">
 ${q.choices.length > 2 ? `<button class="flat" data-drop="${j}" aria-label="Remove answer ${'ABCD'[j]}">${icon('close')}</button>` : ''}</div>`,
         )
         .join('')}
 ${q.choices.length < 4 ? '<button class="flat" id="more">+ Add answer</button>' : ''}</div>`
 }
 <label>Explanation after reveal<textarea rows="2" maxlength="280" id="why" placeholder="Optional feedback">${esc(q.explanation)}</textarea></label>
 </div>`
    $('#round').onchange = (e) => {
      i = +e.target.value
      render()
    }
    $('#remove').disabled = game.questions.length === 1
    $('#remove').onclick = () =>
      update(() => {
        game.questions.splice(i, 1)
        i = Math.max(0, i - 1)
      })
    $('#add').disabled = game.questions.length >= 30
    $('#add').onclick = () =>
      update(() => {
        game.questions.push(stars())
        i = game.questions.length - 1
      })
    for (const kind of ['stars', 'target'])
      $('#' + kind).onclick = () => {
        if (q.kind === kind) return
        update(() => {
          game.questions[i] = kind === 'target' ? { ...target(), explanation: '' } : stars()
          if (kind === 'target' && !game.world.props.some((p) => p.effect === 'math')) {
            for (const p of meadow().props.filter((v) => v.effect === 'math'))
              if (game.world.props.length < 80 && !reserved(p)) game.world.props.push(p)
          }
        })
      }
    bind('prompt', q, 'prompt')
    bind('why', q, 'explanation')
    if (math) bind('value', q, 'target', true)
    else {
      q.choices.forEach((_, j) => bind('answer' + j, q.choices, j))
      all('[data-correct]').forEach(
        (b) => (b.onclick = () => update(() => (q.correct = +b.dataset.correct))),
      )
      all('[data-drop]').forEach(
        (b) =>
          (b.onclick = () =>
            update(() => {
              const j = +b.dataset.drop
              q.choices.splice(j, 1)
              if (j === q.correct) q.correct = 0
              else if (j < q.correct) q.correct--
            })),
      )
      if ($('#more')) $('#more').onclick = () => update(() => q.choices.push(''))
    }
  }
  function settings(form) {
    const w = game.world
    form.innerHTML = `<div class="stack"><h3>Island physics</h3>
 <label>Landscape<select id="theme">${['meadow', 'snow', 'sunset'].map((v) => option(v, cap(v), w.theme)).join('')}</select></label>
 ${Object.entries(physics)
   .map(([k, args]) => slider(k, names[k], w[k], ...args))
   .join('')}
 <div class="row"><button id="normal" class="small">Default</button><button id="moon" class="small">Moon</button><button id="ice" class="small">Ice</button></div>
 <h3>Class rules</h3>
 <label>Answer stars<select id="controls"><option value="both">Walk or tap an answer</option><option value="walk">Walk to collect stars</option></select></label>${slider('seconds', 'Seconds', game.seconds, 0, 180, 5)}
 <p class="note">At 0 seconds, only the teacher can end a round.</p>
 ${slider('points', 'Points', game.points, 0, 1000, 25)}</div>`
    $('#controls').value = game.walkOnly ? 'walk' : 'both'
    $('#controls').onchange = (e) => update(() => (game.walkOnly = e.target.value === 'walk'))
    bind('theme', w, 'theme', false, true)
    for (const k in physics) bind(k, w, k, true)
    bind('seconds', game, 'seconds', true)
    bind('points', game, 'points', true)
    for (const id of ['normal', 'moon', 'ice'])
      $('#' + id).onclick = () =>
        update(() => {
          const base = meadow()
          for (const k in physics) w[k] = base[k]
          w.theme = 'meadow'
          if (id === 'moon') Object.assign(w, { gravity: 9, jump: 7, bounce: 0.8, theme: 'sunset' })
          if (id === 'ice') Object.assign(w, { grip: 3, bounce: 0.8, theme: 'snow' })
        })
  }
  function objects(form) {
    const w = game.world,
      p = w.props.find((v) => v.id === selected)
    if (!p) {
      const marker = pieces(w, game.questions[i]).find((v) => v.id === selected)
      form.innerHTML = `<div class="stack"><h3>${marker ? (marker.marker === 'star' ? 'Answer ' + 'ABCD'[marker.i] : marker.marker === 'spawn' ? 'Starting point' : 'Goal flag') : brush ? 'Place an object' : 'Build your island'}</h3>
 <p>${marker ? 'Drag this piece to any free tile.' : brush ? 'Tap an empty tile on the island.' : 'Choose a piece under the island, then tap an empty tile to place it.'}</p>
 <p class="note">Select an object to change what happens when a player touches it. Choose Draw to paint a new object in 8 × 8 pixels.</p>
 <p class="note">All rounds share the same island. Number pads only appear in number rounds during play.</p>
 ${brush ? '<button id="cancel">Cancel placement</button>' : ''}</div>`
      if ($('#cancel'))
        $('#cancel').onclick = () => {
          brush = ''
          render()
        }
      return
    }
    const math = p.effect === 'math',
      power = ['spring', 'push'].includes(p.effect)
    form.innerHTML = `<div class="stack"><div class="row spread"><h3>${p.shape === 'paint' ? 'Custom object' : cap(p.shape)}</h3>
 <div class="row">${tool('duplicate', 'copy', 'Duplicate object', 'small')}${tool('delete', 'trash', 'Remove object', 'small')}</div></div>
 <label>When touched<select id="effect">${Object.entries(effects)
   .map(([k, label]) => option(k, label, p.effect))
   .join('')}</select></label>
 ${math ? `<div class="row"><select aria-label="Operation" id="op">${['+', '−', '×'].map((v) => option(v, v, p.op)).join('')}</select><input type="number" aria-label="Amount" min="1" max="99" id="amount" value="${p.value}"></div><p class="note">Each step onto this pad changes the player’s number in Make a number rounds.</p>` : ''}
 ${
   p.effect === 'tune'
     ? `<label>Change this setting<select id="setting">${Object.entries(names)
         .map(([k, label]) => option(k, label, p.setting))
         .join(
           '',
         )}</select></label>${slider('newValue', 'New value', p.amount, ...physics[p.setting])}<p class="note">Applies to the player who touches this object until they reset or the next round starts.</p>`
     : ''
 }
 ${p.effect === 'warp' ? '<p class="note">Add two or more portals. Each sends players to the next portal in placement order.</p>' : ''}
 ${power ? slider('power', 'Strength', p.power, 1, 30) : ''}
 ${p.effect === 'push' ? slider('angle', 'Angle (°)', p.angle, 0, 360, 15) : ''}
 ${p.effect === 'hint' ? `<label>Hint<input id="hint" value="${esc(p.hint)}" maxlength="100"></label>` : ''}
 ${slider('size', 'Size', p.size, 0.5, 2, 0.25)}
 ${p.shape !== 'pad' || p.effect === 'block' ? slider('height', 'Height', p.height, 0.25, 3, 0.25) : ''}
 ${['paint', 'pad'].includes(p.shape) ? `<div class="swatches">${palette.map((v, k) => `<button aria-label="Color ${k + 1}" data-ink="${k}" style="background:${v}" aria-pressed="${k === p.color}"></button>`).join('')}</div>` : ''}
 ${p.shape === 'paint' ? `<div class="pixels">${[...p.pixels].map((v, k) => `<button data-pixel="${k}" aria-label="Pixel ${k + 1}" style="background:${palette[parseInt(v, 16) - 1] || 'white'}"></button>`).join('')}</div><p class="note">Paint a top view. Tap a painted cell with the same color to erase it. Height lifts the drawing into a stack.</p>` : ''}</div>`
    $('#delete').onclick = () =>
      update(() => {
        w.props.splice(w.props.indexOf(p), 1)
        selected = ''
      })
    $('#duplicate').onclick = () => {
      if (w.props.length >= 80) return toast('This island holds up to 80 objects.')
      const slots = Array.from({ length: 135 }, (_, i) => ({ x: i % 15, y: Math.floor(i / 15) })).filter(
        (v) => !reserved(v),
      )
      const dist = (v) => Math.hypot(p.x - v.x, p.y - v.y)
      slots.sort((a, b) => dist(a) - dist(b))
      if (!slots.length) return toast('No free tiles left.')
      update(() => {
        const copy = { ...p, ...slots[0], id: prop(p.shape, 0, 0).id }
        w.props.push(copy)
        selected = copy.id
      })
    }
    bind('effect', p, 'effect', false, true)
    bind('op', p, 'op', false, true)
    bind('setting', p, 'setting', false, true)
    bind('newValue', p, 'amount', true)
    bind('amount', p, 'value', true)
    bind('hint', p, 'hint')
    for (const k of ['height', 'size', 'power', 'angle']) bind(k, p, k, true)
    all('[data-ink]').forEach((b) => (b.onclick = () => update(() => (p.color = +b.dataset.ink))))
    all('[data-pixel]').forEach(
      (b) =>
        (b.onclick = () =>
          update(() => {
            const j = +b.dataset.pixel,
              v = (p.color + 1).toString(16)
            p.pixels = p.pixels.slice(0, j) + (p.pixels[j] === v ? '0' : v) + p.pixels.slice(j + 1)
          })),
    )
  }
  mount()
}
