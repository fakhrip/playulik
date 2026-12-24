import { $, all, logo, tool, icon, avatar, screen, toast, modal } from './ui.js'
function home() {
  screen(
    'home',
    `<div class="corners">${tool('help', 'help', 'How to play')}${document.fullscreenEnabled ? tool('expand', document.fullscreenElement ? 'exit' : 'fullscreen', 'Toggle fullscreen') : ''}</div>
 <div class="menu">${logo()}<form class="panel join" id="pinForm">
 <input required inputmode="numeric" pattern="[0-9]{6}" maxlength="6" id="pin" placeholder="Game PIN" aria-label="Game PIN" autocomplete="off" title="Enter the six-digit PIN from your teacher">
 <button class="primary">Join game ${icon('arrow')}</button>
 </form><a class="button teacher" href="#create">${icon('edit')} Create a game</a></div>`,
  )
  $('#help').onclick = () =>
    modal(
      'How to play',
      `<h3>Joining a class?</h3><p>Enter the six digits on your teacher’s screen, pick a character and choose a nickname.</p><p>Tap the ground to walk or use the arrow keys. Collect a star to answer. In number rounds, step on pads to reach the target, then go to the flag.</p><h3>Hosting a game?</h3><p>Choose <b>Create a game</b> to edit the starter island. Try it in Preview, then host and share the PIN or QR code. You decide when to reveal answers.</p>`,
    )
  if ($('#expand'))
    $('#expand').onclick = async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen()
        else await document.documentElement.requestFullscreen()
      } catch {
        toast('Fullscreen isn’t available here.')
      }
    }
  $('#pin').oninput = (e) => (e.target.value = e.target.value.replace(/\D/g, ''))
  $('#pinForm').onsubmit = (e) => {
    e.preventDefault()
    location.hash = 'join/' + $('#pin').value
  }
}
document.onfullscreenchange = () => {
  if ($('#expand')) $('#expand').innerHTML = icon(document.fullscreenElement ? 'exit' : 'fullscreen')
}
function join(pin) {
  let color = 0
  screen(
    'home',
    `<div class="menu"><form class="panel join nameForm">
 <div class="row spread">${tool('back', 'back', 'Back', 'small')}<strong>Game PIN ${pin}</strong></div>
 <h2>Choose your player</h2>
 <div class="row avatars">${['Cream', 'Ginger', 'Blue', 'Pink', 'Mint', 'Lilac'].map((name, i) => `<button type="button" aria-label="${name}" aria-pressed="${i === 0}" data-color="${i}">${avatar(i)}</button>`).join('')}</div>
 <input id="name" required maxlength="20" placeholder="Nickname" aria-label="Nickname" autocomplete="off">
 <button class="primary">Join game ${icon('arrow')}</button></form></div>`,
  )
  $('#back').onclick = () => (location.hash = '')
  all('[data-color]').forEach(
    (b) =>
      (b.onclick = () => {
        color = +b.dataset.color
        all('[data-color]').forEach((el) => el.setAttribute('aria-pressed', el === b))
      }),
  )
  $('form').onsubmit = async (e) => {
    e.preventDefault()
    const button = $('form .primary')
    button.disabled = true
    try {
      const { connect } = await import('./live.js')
      await connect('join', { name: $('#name').value.trim(), avatar: color, pin })
    } catch (err) {
      toast(err.message)
      button.disabled = false
    }
  }
}
async function route() {
  const hash = location.hash.slice(1)
  if (hash === 'create') {
    const { editor } = await import('./editor.js')
    if (location.hash === '#create') editor()
  } else if (/^join\/\d{6}$/.test(hash)) join(hash.slice(5))
  else if (/^room\/\d{6}$/.test(hash)) {
    const { room } = await import('./live.js')
    if (location.hash === '#' + hash) room(hash.slice(5))
  } else home()
}
addEventListener('hashchange', route)
route()
