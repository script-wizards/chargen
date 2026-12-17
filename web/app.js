import { generate, freshCode, decode, encode, classes } from './gen.js'
import { compose, toHTML, header, tag } from './sheet.js'
import { sound } from './sound.js'

const $ = (s) => document.querySelector(s)
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const narrow = matchMedia('screen and (max-width: 899px)')
const state = { system: 'ose', cls: 'random', hanging: null, log: [], spool: [] }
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
    if (narrow.matches) b.innerHTML = `<b>${c.cls} ${c.level}</b>  ${tag(c)}`
    else b.innerHTML = `<pre class="sheet">${toHTML(compose(c, 64), { interactive: false })}</pre>`
    $('#pile').append(b)
  }
  $('#pile').scrollLeft = 0
}

const RESTING = 'brightness(.55) saturate(.6)'

function restingBox(pc) {
  return { left: pc.offsetLeft, top: pc.offsetTop, w: pc.offsetWidth, h: pc.offsetHeight, rest: getComputedStyle(pc).transform }
}

function fly(c, box, r, intoTray, turned = null) {
  const tr = $('.tray').getBoundingClientRect()
  // the cabinet may be zoomed to fit: rects come back zoomed, but lengths inside the tray are not
  const z = Number(getComputedStyle(document.documentElement).getPropertyValue('--cab-zoom')) || 1
  $('.tray').style.setProperty('--reach', `${(tr.top - Math.min($('#feed').getBoundingClientRect().top, r.top)) / z + 40}px`)
  const ghost = document.createElement('div')
  ghost.className = 'card falling'
  ghost.innerHTML = `<pre class="sheet">${toHTML(compose(c, 64), { interactive: false })}</pre>`
  Object.assign(ghost.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.w}px` })
  const dx = (r.left - tr.left) / z - box.left
  const dy = (r.top - tr.top) / z - box.top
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

function hang(c, push, fresh = false) {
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
  document.dispatchEvent(new CustomEvent('chargen:sheet', { detail: { c, fresh } }))
  return el
}

const settle = (el) => el.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(.6deg)' }, { transform: 'rotate(-.25deg)' }, { transform: 'rotate(0)' }], { duration: 420, easing: 'ease-out' })

async function feed(c, push = true) {
  const el = hang(c, push, true)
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
  const before = new Map([...document.querySelectorAll('#pile .card')].map((b) => [b.dataset.code, b.getBoundingClientRect()]))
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
        { transform: `translate(${to.left - from.left}px, ${to.top - from.top}px)`, clipPath: `inset(0 ${Math.max(0, from.width - to.width)}px ${Math.max(0, from.height - to.height)}px 0)`, opacity: 0.7 },
      ], ease).finished.finally(() => {
        ghost.remove()
        b.style.visibility = ''
      })
    } else if (before.has(b.dataset.code)) {
      const was = before.get(b.dataset.code)
      b.animate([{ transform: `translate(${was.left - to.left}px, ${was.top - to.top}px)` }, { transform: 'none' }], ease)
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
  if (ripping && narrow.matches && !reduced.matches) return slideDown(() => id === rolling && (tear(c), feed(c, push)))
  tear(c)
  if (ripping && !reduced.matches) await new Promise((r) => setTimeout(r, 300))
  if (id === rolling) return feed(c, push)
}

function flipTarget(dir) {
  const i = state.cursor ?? -1
  if (state.hanging) return state.log[i + dir]
  return state.log[i + dir] ?? (dir < 0 ? state.log[i] : undefined)
}

// the counter is every sheet still on the machine; the fax keeps its own count
function tally() {
  const digits = String(state.log.length).padStart(3, '0')
  document.querySelectorAll('#count .wheel').forEach((w, k) => w.style.setProperty('--d', digits[k]))
  $('#reset').disabled = !resettable() || Boolean(floating)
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
        // a fling goes the way it was flung; a sheet carried off the machine and let go goes the side it was let go on
        dir: (Math.abs(vx) > 1.1 ? Math.sign(vx) : Math.sign(px - (cab.left + cab.right) / 2)) || 1,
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
      if (let_go.thrown && let_go.dir < 0 && !narrow.matches) return bin(sheet, c, let_go.rot)
      if (let_go.thrown && spoolOn()) return renderPile(), spool(sheet, c)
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
// pull it down and it goes back to the tray; push it up and it goes back into the printer. with a mouse, throw it
// left and it goes to the shredder, right and it is kept in the tray; under a finger a sideways swipe turns to the
// next or previous sheet instead, and the shredder under the sheet takes it. the bin key or delete shreds it either
// way, and undo brings it back for a few seconds after
let floating = null

// on a phone, a shredder slides up under an open sheet: tap its mouth, or feed the sheet into it, and the sheet goes
// through; for a few seconds after, its undo key brings it back
const bar = Object.assign(document.createElement('div'), { className: 'binbar' })
bar.innerHTML = '<button type="button" class="mouth" id="shredder" aria-label="shred the open sheet"><i class="slit"></i><span class="leg">shred</span></button><button type="button" class="key mini undo" id="unshred" aria-label="bring back the shredded sheet">undo</button>'
document.body.append(bar)
const mouth = $('#shredder')
const overTray = (x, y) => {
  const r = $('.tray').getBoundingClientRect()
  return x > r.left && x < r.right && y > r.top - 24 && y < r.bottom
}
const overBar = (x, y) => bar.classList.contains('up') && y > bar.getBoundingClientRect().top - 48

// keep the drawer stub of the open sheet in view, lit
function showStub(pc) {
  const pile = $('#pile')
  const r = pc.getBoundingClientRect()
  const p = pile.getBoundingClientRect()
  pile.scrollTo({ left: pile.scrollLeft + r.left - p.left - (pile.clientWidth - r.width) / 2, behavior: reduced.matches ? 'auto' : 'smooth' })
}

function float(c, pc, enter = null, home = 'tray', from = pc.getBoundingClientRect()) {
  if (floating) floating.back()
  const feed = $('#feed').getBoundingClientRect()
  const sheet = document.createElement('div')
  sheet.className = 'card loose floating'
  sheet.innerHTML = `<pre class="sheet">${toHTML(compose(c, sheetWidth()), { interactive: false })}</pre>`
  sheet.setAttribute('role', 'dialog')
  sheet.setAttribute('aria-label', `${header(c)}. enter or escape puts it back, delete bins it`)
  sheet.tabIndex = -1
  const scrim = document.createElement('div')
  scrim.className = 'scrim'
  if (enter !== null) scrim.style.animation = 'none'
  document.body.append(scrim, sheet)
  // on a phone the page may be scrolled anywhere, so the sheet opens at the top of the screen, shrunk to fit it
  const room = innerHeight - (narrow.matches ? 24 + 76 : 24)
  if (narrow.matches && sheet.offsetHeight > room) {
    sheet.style.fontSize = `${(parseFloat(getComputedStyle(sheet).fontSize) * room) / sheet.offsetHeight}px`
  }
  const w = sheet.offsetWidth
  const bay = $('.bay').getBoundingClientRect()
  const left = bay.left + (bay.width - w) / 2
  const top = narrow.matches ? 12 : Math.max(16, feed.top + 40)
  Object.assign(sheet.style, { left: `${left}px`, top: `${top}px` })
  if (narrow.matches) pc.classList.add('open'), showStub(pc)
  else pc.style.visibility = 'hidden'
  sound.slide()
  if (!reduced.matches && enter) {
    sheet.animate([{ transform: `translateX(${enter * innerWidth * 0.7}px) rotate(${enter * 4}deg)`, opacity: 0.4 }, { transform: 'rotate(-.6deg)' }], { duration: 300, easing: 'cubic-bezier(.2, .7, .2, 1)' })
  } else if (!reduced.matches && enter === null) {
    sheet.animate([{ transform: `translate(${from.left - left}px, ${from.top - top}px) scale(${from.width / w})`, transformOrigin: '0 0' }, { transform: 'rotate(-.6deg)', transformOrigin: '0 0' }], { duration: 360, easing: 'cubic-bezier(.2, .7, .2, 1)' })
  }
  sheet.style.transform = 'rotate(-.6deg)'
  sheet.focus({ preventScroll: true })
  let grip = null
  let hand = null
  const done = (quick = false) => {
    floating = null
    pc.classList.remove('open')
    if (quick) scrim.remove()
    else scrim.classList.add('gone'), setTimeout(() => scrim.remove(), 300)
    document.removeEventListener('pointerdown', outside, true)
    sheet.removeEventListener('keydown', keys)
    binKey()
  }
  const back = (let_go) => {
    done()
    if (home === 'spool') return intoPocket(sheet, pc)
    if (narrow.matches || reduced.matches) return sheet.remove(), (pc.style.visibility = '')
    const r = sheet.getBoundingClientRect()
    toTray(sheet, c, let_go ?? { at: { left: r.left, top: parseFloat(sheet.style.top) }, rot: -0.6 })
  }
  const away = (let_go) => {
    done()
    if (home === 'spool') (state.spool = state.spool.filter((x) => x !== c)), renderSpool()
    pc.remove()
    bin(sheet, c, let_go?.rot ?? -0.6)
  }
  // dir 1 is the next stub along the drawer (older), -1 the one before it; past either end the sheet settles back
  const page = (dir) => {
    const stubs = home === 'spool' ? [...$('#spool-stack').children].reverse() : [...$('#pile').children]
    const next = stubs[stubs.indexOf(pc) + dir]
    done(true)
    pc.style.visibility = ''
    if (!next) return sheet.remove(), float(c, pc, 0, home)
    sound.slide()
    if (reduced.matches) sheet.remove()
    else sheet.animate([{}, { transform: `translateX(${-dir * innerWidth * 0.8}px) rotate(${-dir * 6}deg)`, opacity: 0 }], { duration: 260, easing: 'cubic-bezier(.4, 0, .9, .6)', fill: 'forwards' }).finished.finally(() => sheet.remove())
    float(byCode(next.dataset.code), next, dir, home)
  }
  const outside = (e) => !sheet.contains(e.target) && !e.target.closest('#pile, .binbar') && back()
  const keys = (e) => {
    if (e.key === 'Escape' || e.key === 'Enter') e.preventDefault(), back()
    if (home === 'spool' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) e.preventDefault(), page(e.key === 'ArrowRight' ? 1 : -1)
    if (e.key === 'Delete' || e.key === 'Backspace') e.preventDefault(), away()
  }
  document.addEventListener('pointerdown', outside, true)
  sheet.addEventListener('keydown', keys)
  if (home === 'spool') sheet.addEventListener('wheel', (e) => {
    e.preventDefault()
    if (performance.now() - riffled < 200 || Math.abs(e.deltaY) < 4) return
    riffled = performance.now()
    page(e.deltaY > 0 ? 1 : -1)
  }, { passive: false })
  sheet.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    const r = sheet.getBoundingClientRect()
    grip = { x: e.clientX, y: e.clientY, ox: e.clientX - r.left, oy: e.clientY - r.top, touch: e.pointerType !== 'mouse' && narrow.matches }
    sheet.setPointerCapture(e.pointerId)
  })
  sheet.addEventListener('pointermove', (e) => {
    if (!grip) return
    if (!hand && Math.hypot(e.clientX - grip.x, e.clientY - grip.y) > 6) {
      sheet.classList.add('carried')
      hand = carry(sheet, grip, e.clientX, e.clientY, -0.6)
    }
    hand?.move(e.clientX, e.clientY)
    if (hand) mouth.classList.toggle('armed', overBar(e.clientX, e.clientY))
  })
  const release = (e) => {
    if (!grip) return
    if (!hand) return (grip = null), back()
    const let_go = hand.stop()
    const dx = e.clientX - grip.x
    const dy = e.clientY - grip.y
    const { touch } = grip
    const up = dy < -90
    const dropped = overBar(e.clientX, e.clientY)
    mouth.classList.remove('armed')
    grip = null
    hand = null
    if (dropped) return away({ ...let_go, thrown: false })
    // a sheet taken out of the fax and let go over the tray stays in the tray
    if (home === 'spool' && overTray(e.clientX, e.clientY)) {
      state.spool = state.spool.filter((x) => x !== c)
      state.log = [...state.log.filter((x) => x !== c), c]
      renderSpool()
      renderPile()
      tally()
      transport()
      $('#status').textContent = `${header(c)} back in the tray`
      home = 'tray'
      pc = $(`#pile [data-code="${c.code}"]`)
      if (!pc) return done(), sheet.remove()
      pc.style.visibility = 'hidden'
      return back({ ...let_go, thrown: false })
    }
    if (touch && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.2) return page(dx < 0 ? 1 : -1)
    if (let_go.thrown && !touch && let_go.dir < 0) return away(let_go)
    if (let_go.thrown && !touch && spoolOn()) return done(), pc.remove(), spool(sheet, c)
    if (let_go.thrown && !touch) return back(let_go)
    if (!up) return back(let_go)
    done()
    sheet.remove()
    pc.style.visibility = ''
    if (home === 'spool') (state.spool = state.spool.filter((x) => x !== c)), (state.log = [...state.log.filter((x) => x !== c), c]), renderSpool()
    recall(c, null)
  }
  sheet.addEventListener('pointerup', release)
  sheet.addEventListener('pointercancel', release)
  floating = { back, away }
  binKey()
}

// a binned sheet leaves the queue and goes through the shredder
function bin(sheet, c, rot) {
  binned = { c, at: state.log.includes(c) ? state.log.indexOf(c) : state.log.length }
  shredded.push(binned)
  while (shredded.length > 16) shredded.shift()
  state.log = state.log.filter((x) => x !== c)
  tally()
  transport()
  if (!state.hanging) display(''), ($('#sub').textContent = '')
  $('#status').textContent = narrow.matches ? `${header(c)} shredded, undo brings it back` : `${header(c)} shredded, click its scraps to bring it back`
  clearTimeout(undoing)
  undoing = setTimeout(() => {
    binned = null
    binKey()
  }, 4000)
  binKey()
  renderPile()
  return shred(sheet, rot)
}

// a shredder takes the sheet: it squares up over the slit, shrunk to fit it, and is drawn down through it at the
// blades' steady pace, the strips each tugged a little unevenly so the edge going in comes apart. on the desk the
// ribbons come out of the bottom of the unit, splay and fall away
function feedShredder(sheet, rot, slitEl, unit, catcher = null) {
  const N = 14
  const r = sheet.getBoundingClientRect()
  const slit = slitEl.getBoundingClientRect()
  const base = unit.getBoundingClientRect().bottom
  const pail = catcher?.getBoundingClientRect()
  const out = Boolean(pail)
  const s = Math.min(1, (slit.width - 10) / sheet.offsetWidth)
  const h = sheet.offsetHeight * s
  const tx = slit.left + slit.width / 2 - (r.left + r.width / 2)
  const ty = slit.top - 16 - h - r.top
  const travel = h + 22 + (out ? base - slit.top + pail.height * 0.7 : 0)
  const square = 260
  const run = Math.min(1500, Math.max(460, travel * 1.3))
  const all = square + run
  const at = (t) => t / all
  sound.shred(all / 1000)
  unit.animate([{ translate: '0 0' }, { translate: '.6px .6px' }, { translate: '0 0' }], { duration: 70, iterations: Math.ceil(run / 70), delay: square })
  unit.classList.add('eating')
  unit.querySelector('.led')?.classList.add('red')
  const pit = (cut) => {
    const p = document.createElement('div')
    p.className = 'pit'
    document.body.append(p)
    p.animate([{ clipPath: 'inset(0 0 0 0)', easing: 'cubic-bezier(.2, .7, .2, 1)' }, { clipPath: cut, offset: at(square) }, { clipPath: cut }], { duration: all, fill: 'forwards' })
    return p
  }
  const pits = [pit(`inset(0 0 ${innerHeight - slit.top - 2}px 0)`), ...(out ? [pit(`inset(${base}px ${innerWidth - pail.right + 2}px ${innerHeight - pail.bottom + 4}px ${pail.left + 2}px)`)] : [])]
  if (out) pits[1].classList.add('smoked')
  sheet.classList.remove('floating', 'carried')
  sheet.style.transformOrigin = '50% 0'
  const end = `translate(${tx}px, ${ty}px) scale(${s})`
  const strips = Array.from({ length: N }, (_, i) => {
    const lag = Math.random() * 0.06
    const wob = (Math.random() - 0.5) * 1.6
    const spread = (i - (N - 1) / 2) * (1.5 + Math.random() * 2.5) / s
    const down = (k) => `translate(${tx + wob * Math.min(1, k * 8) + spread * s * k * k}px, ${ty + travel * k}px) scale(${s}) rotate(${(spread / 40) * k * k}deg)`
    const frames = [
      { transform: `rotate(${rot}deg)`, easing: 'cubic-bezier(.2, .7, .2, 1)' },
      { transform: end, offset: at(square) },
      { transform: down(lag * 0.4), offset: at(square + run * lag) },
      { transform: down(0.5), offset: at(square + run * (0.5 + lag * 0.5)) },
      { transform: down(0.82), offset: at(square + run * 0.82), opacity: 1 },
      { transform: down(1), opacity: out ? 0 : 1 },
    ]
    return pits.map((p) => {
      const strip = sheet.cloneNode(true)
      strip.style.clipPath = `inset(0 calc(${100 - ((i + 1) * 100) / N}% - .5px) 0 calc(${(i * 100) / N}% - .5px))`
      strip.setAttribute('aria-hidden', 'true')
      p.append(strip)
      return strip.animate(frames, { duration: all, fill: 'forwards' }).finished
    })
  })
  sheet.remove()
  return Promise.all(strips.flat()).finally(() => {
    pits.forEach((p) => p.remove())
    unit.classList.remove('eating')
    unit.querySelector('.led')?.classList.remove('red')
    if (catcher) heap(catcher)
  })
}

// strip-cut: the sheet is fed down through the blades and comes apart into ribbons that splay, curl and drop away
function shred(sheet, rot) {
  if (reduced.matches) return sheet.remove()
  if (bar.classList.contains('up')) return feedShredder(sheet, rot, mouth.querySelector('.slit'), bar)
  const maw = $('#maw')
  if (maw?.offsetParent) return feedShredder(sheet, rot, maw.querySelector('.slit'), maw, $('#maw-bin'))
  const N = 14
  const r = sheet.getBoundingClientRect()
  const drop = innerHeight - r.top + 80
  const feed = 520
  sound.shred(feed / 1000 + 0.25)
  sheet.classList.remove('floating', 'carried')
  const base = `rotate(${rot}deg)`
  const strips = Array.from({ length: N }, (_, i) => {
    const strip = sheet.cloneNode(true)
    const l = (i * 100) / N
    const rr = 100 - ((i + 1) * 100) / N
    strip.style.clipPath = `inset(0 calc(${rr}% - .5px) 0 calc(${l}% - .5px))`
    strip.style.transformOrigin = `${l + 50 / N}% 0`
    strip.setAttribute('aria-hidden', 'true')
    sheet.after(strip)
    const spread = (i - (N - 1) / 2) * (2 + Math.random() * 2.5)
    const curl = (Math.random() - 0.5) * 22
    const lag = Math.random() * 60
    return strip.animate([
      { transform: base },
      { transform: `${base} translate(0, ${r.height * 0.55}px)`, offset: 0.45 },
      { transform: `${base} translate(${spread}px, ${r.height * 0.75}px) rotate(${curl * 0.3}deg)`, offset: 0.62, opacity: 1 },
      { transform: `${base} translate(${spread * 3.5}px, ${drop}px) rotate(${curl}deg)`, opacity: 0 },
    ], { duration: feed + 620, delay: lag, easing: 'cubic-bezier(.45, .05, .75, .6)', fill: 'forwards' }).finished.finally(() => strip.remove())
  })
  sheet.remove()
  return Promise.all(strips)
}

// the fax on the wall keeps the sheets worth printing: a sheet thrown right drops into its hopper, its keys print what
// is in it (or every sheet, while it is empty), and a sheet clicked in it opens to be read, kept, binned or trayed
const spoolOn = () => Boolean($('#spool')?.offsetParent) && !narrow.matches
function spool(sheet, c) {
  state.log = state.log.filter((x) => x !== c)
  state.spool = [...state.spool.filter((x) => x !== c), c]
  tally()
  transport()
  renderPile()
  $('#status').textContent = `${header(c)} queued in the fax`
  sound.slide()
  // the new sheet's place in the hopper is laid out first, hidden, so the sheet in the hand lands exactly there
  renderSpool()
  const slot = $('#spool-stack').lastElementChild
  const card = slot?.querySelector('.card')
  if (!card || reduced.matches) return sheet.remove(), sound.land()
  slot.style.visibility = 'hidden'
  post(sheet, card).finally(() => {
    slot.style.visibility = ''
    sheet.remove()
    sound.land()
  })
}

// a sheet goes into the hopper the way a letter goes into a mail slot: it rises clear of the hopper, shrinking to its
// width, then slides straight down into it, cut off at the smoked front's edge as it goes behind
function post(sheet, card) {
  const tab = card.parentElement
  const to = card.getBoundingClientRect()
  const lip = $('#spool .lip').getBoundingClientRect().top
  const r = sheet.getBoundingClientRect()
  const k = to.width / sheet.offsetWidth
  const over = lip - sheet.offsetHeight * k - 6
  const z = Number(getComputedStyle(document.documentElement).getPropertyValue('--rail-zoom')) || 1
  sheet.style.transformOrigin = '0 0'
  return sheet.animate([
    { transform: 'none', easing: 'cubic-bezier(.3, .6, .3, 1)' },
    { transform: `translate(${to.left - r.left}px, ${over - r.top}px) scale(${k})` },
  ], { duration: 380, fill: 'forwards' }).finished.then(() => {
    // over the hopper the sheet in the hand becomes the queued sheet itself, which drops behind the smoked front
    tab.style.visibility = ''
    sheet.style.visibility = 'hidden'
    return tab.animate([{ translate: `0 ${(over - to.top) / z}px` }, { translate: '0 0' }], { duration: 340, easing: 'cubic-bezier(.45, 0, .7, 1)' }).finished
  })
}

// the hopper shows the last few sheets in it as they are, the real sheet shrunk to the hopper's width, each one
// standing a little higher than the one in front of it
function renderSpool() {
  const stack = $('#spool-stack')
  if (!stack) return
  const shown = state.spool.slice(-5)
  stack.innerHTML = shown.map((c, i) => `<div class="tab" data-code="${c.code}" style="top:${404 - (shown.length - 1 - i) * 6}px"><div class="card"><pre class="sheet">${toHTML(compose(c, sheetWidth()), { interactive: false })}</pre></div></div>`).join('')
  for (const tab of stack.children) {
    const card = tab.firstChild
    const k = tab.clientWidth / card.offsetWidth
    card.style.transform = `scale(${k})`
    tab.style.height = `${card.offsetHeight * k}px`
  }
  $('#spool-n').textContent = String(state.spool.length).padStart(2, '0')
}

// a sheet in the hopper opens to be read like one from the tray, and goes back into the hopper after
$('#spool-stack')?.addEventListener('click', (e) => {
  const tab = e.target.closest('.tab')
  const c = tab && state.spool.find((x) => x.code === tab.dataset.code)
  if (c) float(c, tab, null, 'spool')
})

// the fax's queue riffles under the wheel like the tray: the front sheet goes to the back of the hopper, or the back
// one comes to the front, so every queued sheet takes its turn on top
let riffled = 0
$('#spool')?.addEventListener('wheel', (e) => {
  if (narrow.matches || state.spool.length < 2) return
  e.preventDefault()
  if (performance.now() - riffled < 160 || Math.abs(e.deltaY) < 4) return
  riffled = performance.now()
  const q = state.spool
  state.spool = e.deltaY > 0 ? [q.at(-1), ...q.slice(0, -1)] : [...q.slice(1), q[0]]
  renderSpool()
  const front = $('#spool-stack').lastElementChild
  if (!reduced.matches) front?.animate([{ translate: '0 -34px' }, { translate: '0 0' }], { duration: 220, easing: 'cubic-bezier(.2, .7, .3, 1)' })
  sound.slide()
  $('#status').textContent = `${header(state.spool.at(-1))} on top of the fax`
}, { passive: false })

function intoPocket(sheet, tab) {
  const card = tab.querySelector('.card')
  if (!card || reduced.matches) return sheet.remove(), (tab.style.visibility = '')
  post(sheet, card).finally(() => (sheet.remove(), (tab.style.visibility = ''), sound.land()))
}

// the fax keys send the spooled sheets (or every sheet, while none are spooled) to a printer in another world, ours: the rift opens behind the scan glass, each sheet
// is drawn down through the slot past the bar of light, and then the print dialog comes up. the sheets come back
// out into the tray afterwards, so nothing sent is lost
let faxing = false
async function fax(per) {
  if (faxing) return
  const sending = state.spool.length > 0
  const unit = $('#spool')
  const tabs = [...$('#spool-stack').children].reverse()
  const beam = $('#spool-beam')
  faxing = true
  unit.classList.add('sending')
  $('#spool-led').classList.add('green')
  const gap = 320
  const n = Math.max(1, tabs.length)
  sound.fax?.((gap * n + 600) / 1000)
  if (!reduced.matches) {
    tabs.forEach((t, i) => t.animate([{ transform: 'none' }, { transform: 'translateY(130px)' }], { duration: 480, delay: 200 + i * gap, easing: 'cubic-bezier(.5, 0, .8, .6)', fill: 'forwards' }))
    for (let i = 0; i < n; i++) beam.animate([{ left: '-24px', opacity: 1 }, { left: '100%', opacity: 1 }], { duration: 420, delay: 320 + i * gap, easing: 'cubic-bezier(.45, 0, .55, 1)' })
    await new Promise((r) => setTimeout(r, 200 + n * gap + 520))
  }
  printCards(per)
  if (sending) (state.log = [...state.log, ...state.spool]), (state.spool = [])
  unit.classList.remove('sending')
  $('#spool-led').classList.remove('green')
  faxing = false
  renderSpool()
  renderPile()
  tally()
  transport()
  $('#status').textContent = 'faxed to your printer'
}
renderSpool()

// shredded sheets stay in the shredder's bin, newest on top: on the wall a click on the scraps puts the newest back
// together, and on a phone the bar's undo brings back the last shred for a few seconds
let binned = null
let undoing = 0
const shredded = []
function binKey() {
  $('#reset').disabled = !resettable() || Boolean(floating)
  bar.classList.toggle('up', narrow.matches && Boolean(floating || binned))
  bar.classList.toggle('undoing', Boolean(binned))
}

// what the shredder has eaten settles in its smoked bin, a handful of ribbon ends per sheet, each handful kept with
// the sheet it came from
const heaps = []
// a strip cut through a printed line carries a few broken runs of ink, grey and now and then red, never evenly spaced
function scrap(len) {
  const runs = []
  for (let at = Math.random() * 14; at < len - 4; at += 6 + Math.random() * 22) {
    const end = Math.min(len, at + 3 + Math.random() * 16)
    const ink = Math.random() < 0.2 ? 'rgb(190 50 40 / .5)' : 'rgb(50 46 40 / .42)'
    runs.push(`transparent ${at.toFixed(1)}px, ${ink} ${at.toFixed(1)}px ${end.toFixed(1)}px, transparent ${end.toFixed(1)}px`)
    at = end
  }
  return runs.length ? `linear-gradient(90deg, ${runs.join(', ')})` : 'none'
}
function heap(catcher, entry = shredded.at(-1)) {
  const pile = catcher.querySelector('.heap')
  const level = Math.min(90, heaps.length * 7)
  const batch = Array.from({ length: 12 }, () => {
    const bit = document.createElement('i')
    const len = 80 + Math.random() * 90
    bit.style.cssText = `left:${Math.random() * 70 - 15}%;bottom:${Math.random() * (10 + level)}px;width:${len}px;height:${8 + Math.random() * 5}px;rotate:${(Math.random() - 0.5) * 150}deg`
    bit.style.setProperty('--ink', scrap(len))
    bit.style.animationDelay = `${(-Math.random()).toFixed(2)}s`
    pile.append(bit)
    return bit
  })
  heaps.push(batch)
  topmost()
  if (entry && !entry.batch) entry.batch = batch
  while (heaps.length > 16) heaps.shift().forEach((b) => b.remove())
  binKey()
}

// the newest sheet's scraps lift highest when the pointer is over the bin: they are the ones a click brings back
function topmost() {
  document.querySelectorAll('.heap i.top').forEach((b) => b.classList.remove('top'))
  heaps.at(-1)?.forEach((b) => b.classList.add('top'))
}

function unbin(entry = shredded.at(-1)) {
  if (!entry) return
  const { c, at, batch } = entry
  shredded.splice(shredded.indexOf(entry), 1)
  if (batch) heaps.splice(heaps.indexOf(batch), 1), topmost()
  if (binned === entry) (binned = null), clearTimeout(undoing)
  state.log.splice(Math.min(at, state.log.length), 0, c)
  renderPile()
  tally()
  transport()
  binKey()
  display(state.hanging ? tag(state.hanging) : '')
  $('#status').textContent = `${header(c)} back in the drawer`
  const maw = $('#maw')
  const pc = $(`#pile [data-code="${c.code}"]`)
  if (reduced.matches || !maw?.offsetParent || !pc) return batch?.forEach((b) => b.remove())
  respit(c, maw, pc, batch ?? [])
}

// the reset key takes everything back: the hanging sheet winds up into the slot, the tray's sheets rise into the
// machine, the shredder draws its scraps back up and the fax lets its queue go, and every count goes back to nothing
const resettable = () => Boolean(state.log.length || state.spool.length || heaps.length)
function reset() {
  if (floating || !resettable()) return
  press($('#reset'))
  // a roll still on its way in is called off, or its sheet would hang on a machine that has just been emptied
  rolling++
  const scraps = heaps.flat()
  const tabs = [...document.querySelectorAll('#spool-stack .tab')]
  const stubs = [...$('#pile').children]
  const el = $('#feed .card')
  state.log = []
  state.spool = []
  state.hanging = null
  state.cursor = null
  heaps.length = 0
  shredded.length = 0
  binned = null
  clearTimeout(undoing)
  tally()
  transport()
  binKey()
  clearInterval(scramble)
  $('#readout').textContent = ''
  $('#sub').textContent = ''
  $('#spool-n').textContent = '00'
  history.replaceState(null, '', location.pathname)
  $('#status').textContent = 'reset, the machine is empty'
  const clear = () => (scraps.forEach((b) => b.remove()), el?.remove(), renderPile(), renderSpool())
  if (reduced.matches) return clear()
  sound.reset(0.6)
  const out = { duration: 560, easing: 'cubic-bezier(.5, 0, .8, .4)', fill: 'forwards' }
  const slot = $('#feed').getBoundingClientRect().top
  const z = Number(getComputedStyle(document.documentElement).getPropertyValue('--cab-zoom')) || 1
  const slit = $('#maw .slit')?.getBoundingClientRect()
  const moves = [
    el?.animate([{ translate: '0 0' }, { translate: '0 -100%' }], out).finished,
    ...stubs.map((b, i) => b.animate([{ translate: '0 0', opacity: 1 }, { translate: `0 ${(slot - b.getBoundingClientRect().top) / z}px`, opacity: 0 }], { ...out, delay: i * 30 }).finished),
    ...tabs.map((t, i) => t.animate([{ translate: '0 0', opacity: 1 }, { translate: '0 -140px', opacity: 0 }], { ...out, delay: (tabs.length - 1 - i) * 40 }).finished),
    ...scraps.map((bit, i) => {
      const r = bit.getBoundingClientRect()
      const to = slit ? `${slit.left + slit.width / 2 - (r.left + r.width / 2)}px ${slit.top - (r.top + r.height / 2)}px` : '0 -60px'
      return bit.animate([{ translate: '0 0', opacity: 1 }, { translate: to, opacity: 0 }], { ...out, delay: (i % 24) * 8 }).finished
    }),
  ]
  Promise.all(moves).finally(clear)
}

// about as long as the shredder takes to eat a sheet, run the other way
const RISE = 260
const KNIT = 460
// the scraps fly back up out of the bin and into the shredder, and come out of the top of the slit as strips that
// close up into the whole sheet, which lifts into the hand, open to be read
function respit(c, maw, pc, batch) {
  const slit = maw.querySelector('.slit').getBoundingClientRect()
  const pail = $('#maw-bin').getBoundingClientRect()
  const led = maw.querySelector('.led')
  led?.classList.add('green')
  pc.style.visibility = 'hidden'
  const up = batch.map((bit, i) => {
    const r = bit.getBoundingClientRect()
    const dx = pail.left + pail.width / 2 - (r.left + r.width / 2) + (Math.random() - 0.5) * 40
    const dy = pail.top - (r.top + r.height / 2)
    return bit.animate([{ translate: '0 0', opacity: 1 }, { translate: `${dx * 0.6}px ${dy * 0.7}px`, opacity: 1, offset: 0.7 }, { translate: `${dx}px ${dy}px`, opacity: 0 }],
      { duration: RISE, delay: i * 8, easing: 'cubic-bezier(.45, 0, .8, .5)', fill: 'forwards' }).finished
  })
  const rise = (RISE + batch.length * 8) / 1000
  sound.unshred(rise, KNIT / 1000)
  maw.animate([{ translate: '0 0' }, { translate: '.6px .6px' }, { translate: '0 0' }], { duration: 70, iterations: Math.ceil((rise * 1000 + KNIT - 120) / 70), delay: 120 })
  Promise.all(up).then(() => {
    batch.forEach((b) => b.remove())
    const sheet = document.createElement('div')
    sheet.className = 'card loose'
    sheet.innerHTML = `<pre class="sheet">${toHTML(compose(c, sheetWidth()), { interactive: false })}</pre>`
    sheet.style.visibility = 'hidden'
    document.body.append(sheet)
    const s = Math.min(1, (slit.width - 10) / sheet.offsetWidth)
    const w = sheet.offsetWidth * s
    const h = sheet.offsetHeight * s
    const left = slit.left + slit.width / 2 - w / 2
    const top = slit.top - 8 - h
    Object.assign(sheet.style, { left: `${left}px`, top: `${top}px`, transformOrigin: '0 0', transform: `scale(${s})` })
    const pit = document.createElement('div')
    pit.className = 'pit'
    pit.style.clipPath = `inset(0 0 ${innerHeight - slit.top - 2}px 0)`
    document.body.append(pit)
    const N = 14
    const rise = h + 40
    const strips = Array.from({ length: N }, (_, i) => {
      const strip = sheet.cloneNode(true)
      strip.style.visibility = ''
      strip.style.clipPath = `inset(0 calc(${100 - ((i + 1) * 100) / N}% - .5px) 0 calc(${(i * 100) / N}% - .5px))`
      strip.setAttribute('aria-hidden', 'true')
      pit.append(strip)
      const spread = (i - (N - 1) / 2) * (3 + Math.random() * 3)
      const curl = (Math.random() - 0.5) * 10
      const lag = Math.random() * 0.12
      return strip.animate([
        { transform: `translate(${spread * 2}px, ${rise}px) scale(${s}) rotate(${curl}deg)` },
        { transform: `translate(${spread * 1.4}px, ${rise * 0.45}px) scale(${s}) rotate(${curl * 0.6}deg)`, offset: 0.35 + lag },
        { transform: `translate(${spread * 0.5}px, ${rise * 0.06}px) scale(${s}) rotate(${curl * 0.15}deg)`, offset: 0.75 },
        { transform: `scale(${s})` },
      ], { duration: KNIT, easing: 'cubic-bezier(.25, .6, .3, 1)', fill: 'forwards' }).finished
    })
    return Promise.all(strips).then(() => {
      led?.classList.remove('green')
      float(c, pc, null, 'tray', { left, top, width: w })
      pit.remove()
      sheet.remove()
    })
  })
}

// on a phone the loose sheet settles into the top of the list of earlier sheets
function intoList(sheet, c) {
  const before = new Map([...document.querySelectorAll('#pile .card')].map((b) => [b.dataset.code, b.getBoundingClientRect()]))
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
      const was = before.get(b.dataset.code)
      b.animate([{ transform: `translate(${was.left - to.left}px, ${was.top - to.top}px)` }, { transform: 'none' }], ease)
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
  const cards = (state.spool.length ? state.spool : state.log).filter((c) => c.system === state.system)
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
  else if (t.dataset.fax) fax(Number(t.dataset.fax))
})
$('#roll').addEventListener('click', () => roll())
$('#reset').addEventListener('click', reset)
$('#maw-bin').addEventListener('click', () => unbin())
// on a phone the view key slides the machine up out of the way so the sheet fills the screen, and back down again
const atSheet = () => scrollY > 40 && scrollY > (document.documentElement.scrollHeight - innerHeight) / 2
function viewKey() {
  const there = atSheet()
  $('#view').classList.toggle('down', there)
  $('#view').setAttribute('aria-label', there ? 'scroll back to the machine' : 'scroll to the sheet')
}
$('#view').addEventListener('click', () => {
  const to = atSheet() ? 0 : document.documentElement.scrollHeight
  scrollTo({ top: to, behavior: reduced.matches ? 'auto' : 'smooth' })
})
addEventListener('scroll', viewKey, { passive: true })
mouth.addEventListener('click', () => floating?.away())
$('#unshred').addEventListener('click', () => binned && unbin(binned))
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
  const c = state.hanging ?? tray().at(-1) ?? state.spool.at(-1)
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
  if (e.key === 'p') (e.preventDefault(), spoolOn() ? fax(2) : printCards(2))
})
let wheelAt = 0
$('.tray').addEventListener('wheel', (e) => {
  if (narrow.matches) return
  e.preventDefault()
  if (performance.now() - wheelAt < 160 || Math.abs(e.deltaY) < 4) return
  wheelAt = performance.now()
  flip(e.deltaY > 0 ? -1 : 1)
}, { passive: false })

// the phone drawer scrolls itself under a finger or a trackpad; a mouse drags it, and a drag is not a tap
let dragged = false
$('#pile').addEventListener('pointerdown', (e) => {
  const pile = e.currentTarget
  if (!narrow.matches || e.pointerType !== 'mouse' || e.button !== 0) return
  const x0 = e.clientX
  const left0 = pile.scrollLeft
  dragged = false
  const move = (m) => {
    if (Math.abs(m.clientX - x0) > 5) dragged = true
    if (dragged) pile.scrollLeft = left0 - (m.clientX - x0)
  }
  const up = () => {
    removeEventListener('pointermove', move)
    removeEventListener('pointerup', up)
    if (dragged) setTimeout(() => (dragged = false), 0)
  }
  addEventListener('pointermove', move)
  addEventListener('pointerup', up)
})
$('#pile').addEventListener('click', (e) => dragged && (e.stopPropagation(), e.preventDefault(), (dragged = false)), true)
narrow.addEventListener('change', () => (renderPile(), state.hanging && hang(state.hanging, false)))
addEventListener('popstate', () => {
  const c = byCode(new URLSearchParams(location.search).get('sheet') ?? '')
  if (!c || c === state.hanging || c.system !== state.system) return
  if (state.spool.includes(c)) (state.spool = state.spool.filter((x) => x !== c)), renderSpool()
  if (!state.log.includes(c)) state.log = [...state.log, c]
  recall(c, undefined, false)
})

// the tallest sheet in a sample of every class, plus the card's top and bottom padding in lines
const tallest = (width) => Math.max(...classes.flatMap((k) => Array.from({ length: 40 }, () => compose(generate(freshCode(k)), width).length)))
document.documentElement.style.setProperty('--rows', String(tallest(64) + 2.2))
document.documentElement.style.setProperty('--rows-n', String(tallest(40) + 1.5))
const sheetParam = byCode(new URLSearchParams(location.search).get('sheet') ?? '')
const fromURL = sheetParam?.system === state.system ? sheetParam : null
renderKeys()
const first = fromURL ?? pick()
state.log.push(first)
feed(first, false)
