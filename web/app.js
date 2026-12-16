import { generate, freshCode, decode, encode, classes } from './gen.js'
import { compose, toHTML, header, tag } from './sheet.js'
import { sound } from './sound.js'

const $ = (s) => document.querySelector(s)
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const narrow = matchMedia('screen and (max-width: 899px)')
const state = { system: 'ose', cls: 'random', hanging: null, log: [] }
const tray = () => state.log.filter((c) => c !== state.hanging)
const made = new Map()
const byCode = (code) => {
  const n = decode(code ?? '')
  if (n === null) return null
  const key = encode(n)
  if (!made.has(key)) made.set(key, generate(key))
  return made.get(key)
}
const sheetWidth = () => (narrow.matches ? 40 : 64)
const link = (c) => `${location.origin}${location.pathname}?sheet=${c.code}`
const hash = (s) => [...s].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7)


function setTick(b, on) {
  b.textContent = on ? '■' : '□'
  b.setAttribute('aria-checked', String(on))
}

function stored(key) {
  try {
    const list = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

function keep(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {}
}

function wireTicks(el, c) {
  const boxes = [...el.querySelectorAll('.box')]
  const key = `chargen:${c.code}`
  const saved = stored(key)
  boxes.forEach((b, i) => setTick(b, saved.includes(i)))
  const save = () => keep(key, JSON.stringify(boxes.flatMap((b, i) => (b.getAttribute('aria-checked') === 'true' ? [i] : []))))
  const tracks = Map.groupBy(boxes, (b) => b.dataset.track)
  for (const group of tracks.values()) group[0].tabIndex = 0
  for (const b of boxes) {
    const toggle = () => (setTick(b, b.getAttribute('aria-checked') !== 'true'), save())
    b.addEventListener('click', toggle)
    b.addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') return e.preventDefault(), toggle()
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: -Infinity, End: Infinity }[e.key]
      if (!step) return
      e.preventDefault()
      const group = tracks.get(b.dataset.track)
      const next = group[Math.max(0, Math.min(group.length - 1, step === Infinity ? group.length - 1 : step === -Infinity ? 0 : group.indexOf(b) + step))]
      group.forEach((x) => (x.tabIndex = x === next ? 0 : -1))
      next.focus()
    })
  }
}

function cardEl(c, width) {
  const el = document.createElement('article')
  el.className = 'card'
  el.setAttribute('aria-label', `${header(c)}, sheet ${tag(c)}`)
  el.innerHTML = `<pre class="sheet">${toHTML(compose(c, width))}</pre>`
  return el
}

function pick() {
  return byCode(freshCode(state.cls))
}

function renderKeys() {
  document.querySelectorAll('[data-system]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.system === state.system)))
  const off = state.system === 'cairn'
  $('#keys').innerHTML = classes
    .filter((k) => k !== 'random')
    .map((k) => `<button type="button" class="key" data-cls="${k}" aria-pressed="${!off && k === state.cls}"${off ? ' disabled' : ''}>${k}</button>`)
    .join('')
}



function renderPile() {
  $('#pile').innerHTML = ''
  const cards = tray().slice(-7)
  cards.forEach((c, i) => (c.depth = cards.length - 1 - i))
  for (const c of narrow.matches ? cards.reverse() : cards) {
    const h = hash(c.code)
    const b = document.createElement('button')
    b.type = 'button'
    b.className = narrow.matches ? 'card stub' : 'card'
    b.dataset.code = c.code
    b.style.cssText = `--x:${(h % 13) - 6}px;--y:${10 + c.depth * 5 + ((h >> 4) % 3)}px;--r:${(((h >> 8) % 7) - 3) * 0.4}deg;--i:${c.depth}`
    b.setAttribute('aria-label', `bring back ${header(c)}`)
    const lines = compose(c, narrow.matches ? 40 : 64)
    b.innerHTML = `<pre class="sheet">${toHTML(narrow.matches ? lines.slice(0, 1) : lines, { interactive: false })}</pre>`
    $('#pile').append(b)
  }
}

const RESTING = 'brightness(.55) saturate(.6)'

function restingBox(pc) {
  return { left: pc.offsetLeft, top: pc.offsetTop, w: pc.offsetWidth, h: pc.offsetHeight, rest: getComputedStyle(pc).transform }
}

function fly(c, box, r, intoTray, turned = null) {
  const tr = $('.tray').getBoundingClientRect()
  $('.tray').style.setProperty('--reach', `${tr.top - Math.min($('#feed').getBoundingClientRect().top, r.top) + 40}px`)
  const ghost = document.createElement('div')
  ghost.className = 'card falling'
  ghost.innerHTML = `<pre class="sheet">${toHTML(compose(c, 64), { interactive: false })}</pre>`
  Object.assign(ghost.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.w}px` })
  const dx = r.left - tr.left - box.left
  const dy = r.top - tr.top - box.top
  const rest = box.rest === 'none' ? '' : box.rest
  const lit = 'brightness(1) saturate(1)'
  const frames = turned !== null
    ? [
        { transform: `translate(${dx}px, ${dy}px) rotate(${turned}deg)`, filter: lit },
        { transform: `${rest} translateY(7px)`, filter: lit, offset: 0.72, easing: 'cubic-bezier(.2, .6, .35, 1)' },
        { transform: `${rest} translateY(-2px)`, offset: 0.88 },
        { transform: rest || 'none', filter: RESTING },
      ]
    : intoTray
    ? [
        { transform: `translate(${dx}px, ${dy}px)`, filter: lit },
        { transform: `translate(${dx}px, ${dy + 5}px) rotate(-1.6deg)`, filter: lit, offset: 0.16, easing: 'cubic-bezier(.55, 0, 1, .45)' },
        { transform: `${rest} translateY(7px)`, filter: lit, offset: 0.74, easing: 'cubic-bezier(.2, .6, .35, 1)' },
        { transform: `${rest} translateY(-2px)`, offset: 0.88 },
        { transform: rest || 'none', filter: RESTING },
      ]
    : [
        { transform: rest || 'none', filter: RESTING },
        { transform: `${rest} translateY(-10px)`, filter: lit, offset: 0.25, easing: 'cubic-bezier(.3, 0, .2, 1)' },
        { transform: `translate(${dx}px, ${dy}px)`, filter: lit },
      ]
  $('.tray').append(ghost)
  return ghost
    .animate(frames, { duration: intoTray ? 620 : 340, easing: 'linear', fill: 'forwards' })
    .finished.then(() => ghost.remove())
}

function tear(next = null) {
  const el = $('#feed .card')
  const c = state.hanging
  state.hanging = next
  if (!next) transport()
  if (!el || !c) return renderPile()
  sound.tear()
  el.getAnimations().forEach((a) => a.finish())
  const r = el.getBoundingClientRect()
  el.remove()
  renderPile()
  if (reduced.matches || narrow.matches) return
  const pc = $(`#pile [data-code="${c.code}"]`)
  if (!pc) return
  pc.style.visibility = 'hidden'
  fly(c, restingBox(pc), r, true).then(() => {
    pc.style.visibility = ''
    sound.land()
  })
}

function hang(c, push) {
  const el = cardEl(c, sheetWidth())
  el.classList.add('hanging')
  $('#feed').replaceChildren(el)
  state.hanging = c
  wireTicks(el, c)
  wireHold(el)
  if (new URLSearchParams(location.search).get('sheet') !== c.code) history[push ? 'pushState' : 'replaceState'](null, '', `?sheet=${c.code}`)
  $('#status').textContent = `${header(c)}, sheet ${tag(c)}`
  display(tag(c))
  $('#sub').textContent = c.system === 'cairn' ? c.background.toLowerCase() : `${c.cls} ${c.level}`
  $('#sublabel').textContent = c.system === 'cairn' ? 'background' : 'class'
  tally()
  state.cursor = state.log.indexOf(c)
  transport()
  return el
}

const settle = (el) => el.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(.6deg)' }, { transform: 'rotate(-.25deg)' }, { transform: 'rotate(0)' }], { duration: 420, easing: 'ease-out' })

async function feed(c, push = true) {
  const el = hang(c, push)
  if (reduced.matches) return
  const lines = el.querySelectorAll('.ln').length + 2
  const step = 0.011
  sound.feed(lines, step)
  $('#roll').classList.add('printing')
  setTimeout(() => $('#roll').classList.remove('printing'), lines * step * 1000 + 420)
  const done = await el.animate([{ transform: 'translateY(-100%)' }, { transform: 'translateY(0)' }], { duration: lines * step * 1000, easing: `steps(${lines}, end)` }).finished.then(() => true, () => false)
  if (done && el.isConnected) settle(el)
}

function recall(c, pc = $(`#pile [data-code="${c.code}"]`), push = true) {
  if (floating) floating.back(), (pc = $(`#pile [data-code="${c.code}"]`))
  if (!c || c === state.hanging) return
  $('#feed .card')?.getAnimations().forEach((a) => a.finish())
  if (c.system !== state.system) (state.system = c.system), renderKeys()
  const box = pc && !reduced.matches && !narrow.matches ? restingBox(pc) : null
  tear(c)
  const el = hang(c, push)
  if (!box) return
  sound.slide()
  el.style.visibility = 'hidden'
  fly(c, box, el.getBoundingClientRect(), false).then(() => {
    el.style.visibility = ''
    settle(el)
  })
}

const GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789'
let scramble = 0

let acking = 0

function display(code) {
  clearInterval(scramble)
  if (acking) return
  const out = $('#readout')
  if (reduced.matches) return void (out.textContent = code)
  let n = 0
  scramble = setInterval(() => {
    n++
    out.textContent = [...code].map((ch, i) => (ch === '-' || i < n - 2 ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)])).join('')
    if (n > code.length + 2) clearInterval(scramble), (out.textContent = code)
  }, 24)
}

let rolling = 0

// on a phone the earlier sheets are a list under the feed: the old sheet slides down into its place at the top of
// the list and the list moves down with it, instead of the page jumping when the new one prints
function slideDown(change) {
  const old = $('#feed .card')
  const code = state.hanging?.code
  const from = old.getBoundingClientRect()
  const before = new Map([...document.querySelectorAll('#pile .card')].map((b) => [b.dataset.code, b.getBoundingClientRect().top]))
  const ghost = old.cloneNode(true)
  change()
  const bay = $('.bay').getBoundingClientRect()
  const ease = { duration: 460, easing: 'cubic-bezier(.2, .7, .2, 1)' }
  for (const b of document.querySelectorAll('#pile .card')) {
    const to = b.getBoundingClientRect()
    if (b.dataset.code === code) {
      ghost.className = 'card leaving'
      ghost.setAttribute('aria-hidden', 'true')
      ghost.style.cssText = `left:${from.left - bay.left}px;top:${from.top - bay.top}px;width:${from.width}px`
      $('.bay').append(ghost)
      b.style.visibility = 'hidden'
      ghost.animate([
        { transform: 'none', clipPath: 'inset(0)' },
        { transform: `translate(${to.left - from.left}px, ${to.top - from.top}px)`, clipPath: `inset(0 0 ${Math.max(0, from.height - to.height)}px 0)`, opacity: 0.7 },
      ], ease).finished.finally(() => {
        ghost.remove()
        b.style.visibility = ''
      })
    } else if (before.has(b.dataset.code)) {
      b.animate([{ transform: `translateY(${before.get(b.dataset.code) - to.top}px)` }, { transform: 'none' }], ease)
    }
  }
}

async function roll(c = pick(), push = true) {
  if (holding) return
  floating?.back()
  press($('#roll'))
  const id = ++rolling
  $('#feed .card')?.getAnimations().forEach((a) => a.finish())
  const ripping = Boolean($('#feed .card'))
  state.log = [...state.log.filter((x) => x !== c), c]
  if (ripping && narrow.matches && !reduced.matches) return slideDown(() => (tear(c), feed(c, push)))
  tear(c)
  if (ripping && !reduced.matches) await new Promise((r) => setTimeout(r, 300))
  if (id === rolling) return feed(c, push)
}

function flipTarget(dir) {
  const i = state.cursor ?? -1
  if (state.hanging) return state.log[i + dir]
  return state.log[i + dir] ?? (dir < 0 ? state.log[i] : undefined)
}

// the counter is the print queue: every sheet still on the machine, hanging or in the tray
function tally() {
  const digits = String(state.log.length).padStart(3, '0')
  document.querySelectorAll('#count .wheel').forEach((w, k) => w.style.setProperty('--d', digits[k]))
}

function transport() {
  $('#rew').disabled = !flipTarget(-1)
  $('#ff').disabled = !flipTarget(1)
}

function flip(dir) {
  const c = flipTarget(dir)
  if (!c) return
  press($(dir < 0 ? '#rew' : '#ff'))
  recall(c, undefined, false)
}

function press(b) {
  b.classList.add('down')
  setTimeout(() => b.classList.remove('down'), 110)
}

// a hanging sheet is paper: while it is still in the slot it gives a little and swings from the top edge; pulled
// far enough it tears free and is a loose sheet in the hand, above everything, hanging from where it was gripped and
// swinging as it moves. let go and it drops into the tray from wherever it is
let holding = null

function wireHold(el) {
  let start = null
  let loose = null
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('.box') || holding) return
    const r = el.getBoundingClientRect()
    start = { x: e.clientX, y: e.clientY, ox: e.clientX - r.left, oy: e.clientY - r.top }
    el.setPointerCapture(e.pointerId)
    el.classList.add('held')
    holding = el
  })
  el.addEventListener('pointermove', (e) => {
    if (!start) return
    const dx = e.clientX - start.x
    const dy = e.clientY - start.y
    if (loose) return loose.move(e.clientX, e.clientY)
    el.style.setProperty('--dx', `${dx * 0.25}px`)
    el.style.setProperty('--dy', `${Math.max(0, dy) * 0.35}px`)
    el.style.setProperty('--dr', `${-dx / 60}deg`)
    if (dy > 90 || Math.abs(dx) > (narrow.matches ? 90 : 140) || Math.hypot(dx, Math.max(0, dy)) > 130) {
      if (reduced.matches) return void (release(), tear())
      loose = lift(el, start, e.clientX, e.clientY)
    }
  })
  const release = () => {
    if (!start) return
    start = null
    holding = null
    el.classList.remove('held')
    for (const k of ['--dx', '--dy', '--dr']) el.style.removeProperty(k)
    if (loose) loose.drop(), (loose = null)
  }
  el.addEventListener('pointerup', release)
  el.addEventListener('pointercancel', release)
}

// a sheet in the hand: it hangs from where it is gripped and swings a little as it moves
function carry(sheet, grip, x, y, rot = 0) {
  const w = sheet.offsetWidth
  sheet.style.transformOrigin = `${grip.ox}px ${grip.oy}px`
  let px = x
  let py = y
  let t = performance.now()
  let vx = 0
  let frame = 0
  const hang = Math.max(-3, Math.min(3, ((w / 2 - grip.ox) / w) * 6))
  const place = () => {
    const target = hang + Math.max(-4, Math.min(4, -vx * 2.5))
    rot += (target - rot) * 0.08
    vx *= 0.85
    sheet.style.left = `${px - grip.ox}px`
    sheet.style.top = `${py - grip.oy}px`
    sheet.style.transform = `rotate(${rot}deg) scale(1.01)`
    frame = requestAnimationFrame(place)
  }
  place()
  return {
    move(nx, ny) {
      const now = performance.now()
      vx = vx * 0.6 + ((nx - px) / Math.max(1, now - t)) * 0.4
      px = nx
      py = ny
      t = now
    },
    // stops the swing and says how it was let go: thrown sideways or off the machine, or set down, and where the
    // top-centre of the sheet is once it has turned about the grip, which the tray flight turns about
    stop() {
      cancelAnimationFrame(frame)
      const cab = $('.cabinet').getBoundingClientRect()
      const thrown = Math.abs(vx) > 1.1 || px < cab.left || px > cab.right
      const a = (rot * Math.PI) / 180
      const dx = w / 2 - grip.ox
      const dy = -grip.oy
      return {
        thrown,
        dir: Math.sign(vx || px - (cab.left + cab.right) / 2) || 1,
        rot,
        at: { left: px + dx * Math.cos(a) - dy * Math.sin(a) - w / 2, top: py + dx * Math.sin(a) + dy * Math.cos(a) },
      }
    },
  }
}

function lift(el, grip, x, y) {
  const c = state.hanging
  const sheet = el.cloneNode(true)
  sheet.className = 'card loose'
  sheet.setAttribute('aria-hidden', 'true')
  sheet.style.cssText = `width:${el.offsetWidth}px`
  document.body.append(sheet)
  el.style.visibility = 'hidden'
  state.hanging = null
  transport()
  sound.tear()
  const hand = carry(sheet, grip, x, y, Number.parseFloat(el.style.getPropertyValue('--dr') || '0'))
  return {
    move: hand.move,
    drop() {
      el.remove()
      const let_go = hand.stop()
      state.log = [...state.log.filter((x) => x !== c), c]
      state.cursor = state.log.length - 1
      if (narrow.matches) return intoList(sheet, c)
      renderPile()
      toTray(sheet, c, let_go)
    },
  }
}

// a loose sheet set down over the machine drops into its place in the tray
function toTray(sheet, c, { at, rot }) {
  const pc = $(`#pile [data-code="${c.code}"]`)
  if (!pc) return sheet.animate([{}, { transform: 'translateY(60px)', opacity: 0 }], { duration: 300, fill: 'forwards' }).finished.finally(() => sheet.remove())
  sheet.remove()
  pc.style.visibility = 'hidden'
  fly(c, restingBox(pc), at, true, rot).then(() => {
    pc.style.visibility = ''
    sound.land()
  })
}

// a sheet taken out of the tray floats in front of the machine to be read. click it, press escape, click off it or
// pull it down and it goes back to the tray; push it up and it goes back into the printer; throw it sideways or
// press delete and it is binned
let floating = null

function float(c, pc) {
  if (floating) floating.back()
  const from = pc.getBoundingClientRect()
  const feed = $('#feed').getBoundingClientRect()
  const sheet = document.createElement('div')
  sheet.className = 'card loose floating'
  sheet.innerHTML = `<pre class="sheet">${toHTML(compose(c, sheetWidth()), { interactive: false })}</pre>`
  sheet.setAttribute('role', 'dialog')
  sheet.setAttribute('aria-label', `${header(c)}. enter or escape puts it back, delete bins it`)
  sheet.tabIndex = -1
  const scrim = document.createElement('div')
  scrim.className = 'scrim'
  document.body.append(scrim, sheet)
  display(tag(c))
  $('#sub').textContent = `${c.cls} ${c.level}`
  // on a phone the page may be scrolled anywhere, so the sheet opens at the top of the screen, shrunk to fit it
  if (narrow.matches && sheet.offsetHeight > innerHeight - 24) {
    sheet.style.fontSize = `${(parseFloat(getComputedStyle(sheet).fontSize) * (innerHeight - 24)) / sheet.offsetHeight}px`
  }
  const w = sheet.offsetWidth
  const bay = $('.bay').getBoundingClientRect()
  const left = bay.left + (bay.width - w) / 2
  const top = narrow.matches ? 12 : Math.max(16, feed.top + 40)
  Object.assign(sheet.style, { left: `${left}px`, top: `${top}px` })
  pc.style.visibility = 'hidden'
  sound.slide()
  if (!reduced.matches) {
    sheet.animate([{ transform: `translate(${from.left - left}px, ${from.top - top}px) scale(${from.width / w})`, transformOrigin: '0 0' }, { transform: 'rotate(-.6deg)', transformOrigin: '0 0' }], { duration: 360, easing: 'cubic-bezier(.2, .7, .2, 1)' })
  }
  sheet.style.transform = 'rotate(-.6deg)'
  sheet.focus({ preventScroll: true })
  let grip = null
  let hand = null
  const done = () => {
    floating = null
    scrim.classList.add('gone')
    setTimeout(() => scrim.remove(), 300)
    if (state.hanging) display(tag(state.hanging)), ($('#sub').textContent = `${state.hanging.cls} ${state.hanging.level}`)
    else display(''), ($('#sub').textContent = '')
    document.removeEventListener('pointerdown', outside, true)
    sheet.removeEventListener('keydown', keys)
  }
  const back = (let_go) => {
    done()
    if (narrow.matches || reduced.matches) return sheet.remove(), (pc.style.visibility = '')
    const r = sheet.getBoundingClientRect()
    toTray(sheet, c, let_go ?? { at: { left: r.left, top: parseFloat(sheet.style.top) }, rot: -0.6 })
  }
  const away = (let_go) => {
    done()
    pc.remove()
    bin(sheet, c, let_go?.dir ?? 1, let_go?.rot ?? -0.6)
  }
  const outside = (e) => !sheet.contains(e.target) && !e.target.closest('#pile') && back()
  const keys = (e) => {
    if (e.key === 'Escape' || e.key === 'Enter') e.preventDefault(), back()
    if (e.key === 'Delete' || e.key === 'Backspace') e.preventDefault(), away()
  }
  document.addEventListener('pointerdown', outside, true)
  sheet.addEventListener('keydown', keys)
  sheet.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    const r = sheet.getBoundingClientRect()
    grip = { x: e.clientX, y: e.clientY, ox: e.clientX - r.left, oy: e.clientY - r.top }
    sheet.setPointerCapture(e.pointerId)
  })
  sheet.addEventListener('pointermove', (e) => {
    if (!grip) return
    if (!hand && Math.hypot(e.clientX - grip.x, e.clientY - grip.y) > 6) {
      sheet.classList.add('carried')
      hand = carry(sheet, grip, e.clientX, e.clientY, -0.6)
    }
    hand?.move(e.clientX, e.clientY)
  })
  const release = (e) => {
    if (!grip) return
    if (!hand) return (grip = null), back()
    const let_go = hand.stop()
    const up = e.clientY - grip.y < -90
    grip = null
    hand = null
    if (let_go.thrown) return away(let_go)
    if (!up) return back(let_go)
    done()
    sheet.remove()
    pc.style.visibility = ''
    recall(c, null)
  }
  sheet.addEventListener('pointerup', release)
  sheet.addEventListener('pointercancel', release)
  floating = { back }
}

// a sheet thrown sideways, or let go off the machine, is binned: it leaves the queue and sails off the desk
function bin(sheet, c, dir, rot) {
  state.log = state.log.filter((x) => x !== c)
  tally()
  transport()
  if (!state.hanging) display(''), ($('#sub').textContent = '')
  $('#status').textContent = `${header(c)} binned`
  sound.slide()
  sheet.animate([{}, { transform: `translateX(${dir * innerWidth * 0.8}px) translateY(60px) rotate(${rot + dir * 18}deg)`, opacity: 0 }], { duration: 380, easing: 'cubic-bezier(.4, 0, .9, .6)', fill: 'forwards' })
    .finished.finally(() => sheet.remove())
}

// on a phone the loose sheet settles into the top of the list of earlier sheets
function intoList(sheet, c) {
  const before = new Map([...document.querySelectorAll('#pile .card')].map((b) => [b.dataset.code, b.getBoundingClientRect().top]))
  const from = sheet.getBoundingClientRect()
  renderPile()
  if (!$(`#pile [data-code="${c.code}"]`)) return sheet.remove()
  const ease = { duration: 420, easing: 'cubic-bezier(.2, .7, .2, 1)' }
  for (const b of document.querySelectorAll('#pile .card')) {
    const to = b.getBoundingClientRect()
    if (b.dataset.code === c.code) {
      b.style.visibility = 'hidden'
      sheet.animate([{}, { left: `${to.left}px`, top: `${to.top}px`, transform: 'none', clipPath: `inset(0 0 ${Math.max(0, from.height - to.height)}px 0)`, opacity: 0.7 }], { ...ease, fill: 'forwards' })
        .finished.finally(() => (sheet.remove(), (b.style.visibility = '')))
    } else if (before.has(b.dataset.code)) {
      b.animate([{ transform: `translateY(${before.get(b.dataset.code) - to.top}px)` }, { transform: 'none' }], ease)
    }
  }
}

// the biggest type a sheet can print at and still fit its share of a letter page, with a little air around it
const SHARE = { 1: [7.7, 9.5, 16], 2: [7.7, 4.97, 13], 4: [3.85, 4.97, 11] }
function fit(per, lines, cols) {
  const [w, h, most] = SHARE[per]
  return Math.min(most, ((h - 0.3) * 72) / lines, ((w - 0.3) * 72) / (cols / 2)).toFixed(2)
}

function printCards(per) {
  const cards = state.log.filter((c) => c.system === state.system)
  if (!cards.length) return
  const width = (c) => (per === 4 && c.system === 'ose' ? 40 : 64)
  const cut = (c) => {
    const lines = compose(c, width(c))
    return `<div class="cut"><pre class="sheet w${width(c)}" style="font-size:${fit(per, lines.length, width(c))}pt;line-height:1">${toHTML(lines, { interactive: false })}</pre></div>`
  }
  const pages = []
  for (let i = 0; i < cards.length; i += per) pages.push(`<div class="page">${cards.slice(i, i + per).map(cut).join('')}</div>`)
  $('#printout').dataset.per = per
  $('#printout').innerHTML = pages.join('')
  window.print()
}

document.addEventListener('click', (e) => {
  const t = e.target.closest('button')
  if (!t) return
  if (t.classList.contains('key') || t.dataset.system) sound.key()
  if (t.dataset.system && t.dataset.system !== state.system) {
    state.system = t.dataset.system
    renderKeys()
  } else if (t.dataset.cls) {
    state.cls = state.cls === t.dataset.cls ? 'random' : t.dataset.cls
    renderKeys()
  } else if (t.dataset.code) float(byCode(t.dataset.code), t)
  else if (t.id === 'rew') flip(-1)
  else if (t.id === 'ff') flip(1)
  else if (t.dataset.print) printCards(Number(t.dataset.print))
})
$('#roll').addEventListener('click', () => roll())
async function copyText(text) {
  if (navigator.clipboard && isSecureContext) return navigator.clipboard.writeText(text)
  const t = Object.assign(document.createElement('textarea'), { value: text })
  t.style.cssText = 'position:fixed;opacity:0'
  document.body.append(t)
  t.select()
  const ok = document.execCommand('copy')
  t.remove()
  if (!ok) throw new Error('copy refused')
}

$('#copy').addEventListener('click', async (e) => {
  const b = e.currentTarget
  const c = state.hanging ?? tray().at(-1)
  if (!c) return
  try {
    await copyText(link(c))
    b.classList.add('ack')
    clearInterval(scramble)
    clearTimeout(acking)
    $('#readout').textContent = 'COPIED'
    $('#status').textContent = 'link copied'
    acking = setTimeout(() => {
      acking = 0
      b.classList.remove('ack')
      if (state.hanging) display(tag(state.hanging))
    }, 1400)
  } catch {
    $('#status').textContent = `copy failed, the link is ${link(c)}`
  }
})
$('#mute').addEventListener('click', (e) => {
  sound.on = !sound.on
  keep('chargen:sound', sound.on ? 'on' : 'off')
  e.currentTarget.setAttribute('aria-pressed', String(!sound.on))
})
$('#mute').setAttribute('aria-pressed', String(!sound.on))
document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return
  if (e.key === 'r') roll()
  if (!e.defaultPrevented && (e.key === 'ArrowLeft' || e.key === '[')) flip(-1)
  if (!e.defaultPrevented && (e.key === 'ArrowRight' || e.key === ']')) flip(1)
  if (e.key === 'p') (e.preventDefault(), printCards(2))
})
let wheelAt = 0
$('.tray').addEventListener('wheel', (e) => {
  e.preventDefault()
  if (performance.now() - wheelAt < 160 || Math.abs(e.deltaY) < 4) return
  wheelAt = performance.now()
  flip(e.deltaY > 0 ? -1 : 1)
}, { passive: false })
narrow.addEventListener('change', () => (renderPile(), state.hanging && hang(state.hanging, false)))
addEventListener('popstate', () => {
  const c = byCode(new URLSearchParams(location.search).get('sheet') ?? '')
  if (!c || c === state.hanging || c.system !== state.system) return
  if (!state.log.includes(c)) state.log = [...state.log, c]
  recall(c, undefined, false)
})

// the tallest sheet in a sample of every class, plus the card's top and bottom padding in lines
document.documentElement.style.setProperty('--rows', String(Math.max(...classes.flatMap((k) => Array.from({ length: 40 }, () => compose(generate(freshCode(k)), 64).length))) + 2.2))
const sheetParam = byCode(new URLSearchParams(location.search).get('sheet') ?? '')
const fromURL = sheetParam?.system === state.system ? sheetParam : null
renderKeys()
const first = fromURL ?? pick()
state.log.push(first)
feed(first, false)
