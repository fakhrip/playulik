import { cat } from './pixel.js'
import { sky } from './sky.js'
export const $ = (query, el = document) => el.querySelector(query)
export const all = (query, el = document) => [...el.querySelectorAll(query)]
export const app = $('#app')
export const esc = (v) =>
  String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
const paths = {
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4.5 2.6Q12 12.3 12 14 M12 17h.01',
  fullscreen: 'M3 9V4h5M16 4h5v5M21 15v5h-5M8 20H3v-5',
  exit: 'M3 9h6V3M15 3v6h6M21 15h-6v6M9 21v-6H3',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  back: 'M20 12H4m7-7-7 7 7 7',
  edit: 'M3 21l5-1L21 7q1-1-1-3t-3-1L4 16zM14 6l4 4M4 16l4 4',
  game: 'M7 5h10q4 0 5 10.5c.6 5-2.6 5-5.4 1.5l-1.5-2H9l-1.5 2C4.7 20.5 1.4 20.5 2 15.5Q3 5 7 5zM6 10h4M8 8v4M15 11h.1M18 9h.1',
  close: 'M5 5l14 14M5 19 19 5',
  plus: 'M12 4v16M4 12h16',
  check: 'M4 12l5 5L20 6',
  play: 'M6 4v16l14-8z',
  copy: 'M8 8h13v13H8zM4 15H3V3h12v1',
  trash: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
  undo: 'M9 5 3 11l6 6M3 11h12a6 6 0 0 1 6 6',
  reset: 'M4 4v6h6M4.5 9a8 8 0 1 1 0 6',
  menu: 'M4 6h16M4 12h16M4 18h16',
  down: 'M6 9l6 6 6-6',
  settings: 'M4 7h5M13 7h7M9 5v4h4V5zM4 17h9M17 17h3M13 15v4h4v-4z',
  group: 'M12 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 20q0-6 6-6t6 6M16 5a3 3 0 0 1 0 6m1 3q5 .5 5 6',
  save: 'M4 15v5h16v-5M12 3v12M7 10l5 5 5-5',
  load: 'M4 15v5h16v-5M12 15V3M7 8l5-5 5 5',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  star: 'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
  clock: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0M12 6v6l4 2',
  jump: 'M5 10l7-7 7 7M12 4v12M6 21h12',
}
export function icon(name) {
  return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[name]}"/></svg>`
}
export function tool(id, name, title, extra = '') {
  return `<button type="button" class="tool ${extra}" id="${id}" title="${title}" aria-label="${title}">${icon(name)}</button>`
}
export function logo() {
  return `<h1 class="logo" aria-label="Playulik"><svg aria-hidden="true" viewBox="0 0 520 160"><defs>
 <g id="word"><text style="font:normal 128px Lilita,sans-serif;letter-spacing:-3px" x="260" y="119" text-anchor="middle" textLength="432" lengthAdjust="spacingAndGlyphs">Playulık</text><path d="M393 7l7 12 13 2-10 10 2 14-12-6-13 6 2-14-10-10 14-2z"/></g></defs>
 <g stroke-linejoin="round"><use href="#word" y="10" stroke="#26335b" stroke-width="18"/><use href="#word" y="7" stroke="#26335b" stroke-width="15" fill="#c3d7f2"/><use href="#word" stroke="#26335b" stroke-width="15"/><use href="#word" y="5" fill="#b2cbeb"/><use href="#word" fill="#fffdf3"/>
 <path d="M393 7l7 12 13 2-10 10 2 14-12-6-13 6 2-14-10-10 14-2z" fill="#ffca24" stroke="#26335b" stroke-width="5"/>
 <path d="M393 13l2 8-15 3 8-3z" fill="#fff59e"/>
 </g>
 <path fill="#fffcea" d="m19 40 4 13 11 5-11 4-4 14-5-14-11-4 11-5zm475 61 4 13 11 5-11 4-4 14-5-14-11-4 11-5z"/>
 <path fill="#ffdd4c" d="m43 14 3 9 8 4-8 3-3 9-3-9-8-3 8-4zm457 55 3 9 8 4-8 3-3 9-3-9-8-3 8-4z"/>
 </svg></h1>`
}
export function avatar(i) {
  return `<canvas class="avatar" width="30" height="30" data-avatar="${i}" aria-hidden="true"></canvas>`
}
export function paintAvatars(el = app) {
  all('[data-avatar]', el).forEach((c) => cat(c.getContext('2d'), 15, 29, 1, +c.dataset.avatar))
}
let stopSky,
  mode,
  cleanups = []
export function dispose(fn) {
  cleanups.push(fn)
}
export function screen(name, content) {
  for (const cleanup of cleanups) cleanup()
  cleanups = []
  $('#dialog').close()
  const home = name === 'home'
  if (mode !== home) {
    stopSky?.()
    stopSky = sky($('#sky'), home)
    mode = home
  }
  app.className = name
  app.innerHTML = content
  paintAvatars()
  window.scrollTo(0, 0)
}
let timeout
export function toast(text) {
  const el = $('#toast')
  el.textContent = text
  el.hidden = false
  clearTimeout(timeout)
  timeout = setTimeout(() => (el.hidden = true), 3600)
}
export function modal(title, html) {
  const dlg = $('#dialog')
  dlg.innerHTML = `<div class="row spread"><h2>${title}</h2>${tool('dismiss', 'close', 'Close', 'small')}</div>${html}`
  $('#dismiss').onclick = () => dlg.close()
  dlg.showModal()
  return dlg
}
export function confirmAction(title, message, label, fn) {
  const d = modal(
    title,
    `<p>${message}</p><div class="row end"><button id="stay">Cancel</button><button id="confirm" class="primary">${label}</button></div>`,
  )
  $('#stay').onclick = () => d.close()
  $('#confirm').onclick = () => {
    d.close()
    fn()
  }
}
