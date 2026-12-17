// The desk around chargen: a Script Wizards cutting mat, the Knucklebones roller that shows the dice behind every
// score, and the Doom meter that guesses whether the character lives through a goblin. Both units listen for the sheet
// chargen hangs, so they only ever show what the generator actually rolled.
import { sound } from './sound.js'

const $ = (s) => document.querySelector(s)
const NS = 'http://www.w3.org/2000/svg'
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const wide = matchMedia('screen and (min-width: 1400px)')
const INK = '236 232 225'
const AMB = '255 154 60'

// ---- the mat ----
const MINOR = 24
const MAJOR = 96
const ink = (a) => `rgb(${INK} / ${a})`
const amb = (a) => `rgb(${AMB} / ${a})`

// ---- the pegboard: black-painted board, quarter-inch holes on inch centres, lit from above. the plate is screwed on
// over the holes, and each unit sits in black metal hooks: two under it, one each side, their lips turned up over its
// edges to hold it in place ----
const slotsNear = (x, y, keep) => {
  const out = []
  const i = Math.round((x - 12) / MINOR)
  const j = Math.round((y - 12) / MINOR)
  for (let di = -3; di <= 3; di++) for (let dj = -3; dj <= 3; dj++) out.push([12 + (i + di) * MINOR, 12 + (j + dj) * MINOR])
  return out.filter(keep).sort((a, b) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(b[0] - x, b[1] - y))[0]
}

// the maker's plate is screwed to the board under the power brick, lined up with the holes, as wide as the brick
// and scaled with the units; it is left off where the screen is too short for it
const PLATE = [240, 104]
// on the cutting mat the plate is printed in the corner, and only where no unit hangs over it
const clear = (x, y, w, h) => [...document.querySelectorAll('.rail .unit, .rail .catcher, #spool .hopper')].every((el) => {
  const r = el.getBoundingClientRect()
  return !r.width || r.right < x || r.left > x + w || r.bottom < y || r.top > y + h
})
function plateAt(H) {
  const b = $('#brick')?.getBoundingClientRect()
  if (!b?.width) return null
  const k = b.width / 248
  const x = Math.round((b.left + (b.width - PLATE[0] * k) / 2) / MINOR) * MINOR
  const y = Math.ceil((b.bottom + 60 * k) / MINOR) * MINOR
  return y + PLATE[1] * k <= H - 12 ? { x, y, k } : null
}

function pegboard(W, H, cab, mark) {
  const [P, Q] = PLATE
  const at = mark && W >= 1400 ? plateAt(H) : null
  const plate = Boolean(at)
  const o = MINOR / 2
  const board = `<defs>
    <filter id="fibre" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .05 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
    <radialGradient id="lamp" cx="50%" cy="-10%" r="120%"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".7" stop-color="#000" stop-opacity=".35"/><stop offset="1" stop-color="#000" stop-opacity=".62"/></radialGradient>
    <pattern id="holes" width="${MINOR}" height="${MINOR}" patternUnits="userSpaceOnUse">
      <circle cx="${o}" cy="${o + 0.8}" r="3.6" fill="rgb(255 255 255 / .07)"/>
      <circle cx="${o}" cy="${o}" r="3.4" fill="#020202"/>
      <path d="M${o - 3.4} ${o}A3.4 3.4 0 0 1 ${o + 3.4} ${o}" fill="none" stroke="#000" stroke-width="1.4" opacity=".7"/>
    </pattern>
    <mask id="knock"><rect width="100%" height="100%" fill="#fff"/>${plate ? `<rect x="${at.x - 8}" y="${at.y - 8}" width="${P * at.k + 16}" height="${Q * at.k + 16}" rx="8" fill="#000"/>` : ''}</mask>
  </defs>
  <rect width="100%" height="100%" fill="#1a1a1b"/>
  <rect width="100%" height="100%" fill="#1a1a1b" filter="url(#fibre)"/>
  <rect width="100%" height="100%" fill="url(#holes)" mask="url(#knock)"/>
  <rect width="100%" height="100%" fill="url(#lamp)"/>
  ${plate ? plaque(at.x, at.y, P, Q, mark, at.k) : ''}`

  // a hook: its tongue sits in the slot, its arm reaches out to the unit's edge and its lip turns up over the edge
  const metal = `<defs><linearGradient id="iron" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a3b3e"/><stop offset=".4" stop-color="#1b1c1e"/><stop offset="1" stop-color="#0b0b0c"/></linearGradient></defs>`
  const hook = (sx, sy, ex, ey, side) => {
    const flat = side === 'bottom'
    const tongue = `<circle cx="${sx}" cy="${sy}" r="4.6" fill="url(#iron)" stroke="#000" stroke-width=".7"/>`
    const arm = flat
      ? `<rect x="${sx - 3}" y="${ey}" width="6" height="${sy - ey}" fill="url(#iron)" stroke="#000" stroke-width=".7"/>`
      : `<rect x="${Math.min(sx, ex)}" y="${sy - 3}" width="${Math.abs(sx - ex)}" height="6" fill="url(#iron)" stroke="#000" stroke-width=".7"/>`
    const lip = flat
      ? `<rect x="${ex - 5.5}" y="${ey - 9}" width="11" height="12" rx="2.5" fill="url(#iron)" stroke="#000" stroke-width=".7"/><path d="M${ex - 4} ${ey - 8.2}h8" stroke="rgb(255 255 255 / .22)" stroke-width="1"/>`
      : `<rect x="${side === 'left' ? ex - 3 : ex - 9}" y="${ey - 5.5}" width="12" height="11" rx="2.5" fill="url(#iron)" stroke="#000" stroke-width=".7"/><path d="M${side === 'left' ? ex - 2 : ex - 8} ${ey - 4.7}h10" stroke="rgb(255 255 255 / .2)" stroke-width="1"/>`
    const shade = flat ? `<rect x="${ex - 4}" y="${ey - 6}" width="11" height="12" rx="3" fill="rgb(0 0 0 / .55)" style="filter: blur(2px)"/>` : `<rect x="${ex - 4}" y="${ey - 2}" width="12" height="11" rx="3" fill="rgb(0 0 0 / .5)" style="filter: blur(2px)"/>`
    return `<rect x="${Math.min(sx, ex) + 2}" y="${Math.min(sy, ey) + 4}" width="${Math.abs(sx - ex) + 6}" height="${Math.abs(sy - ey) + 10}" rx="3" fill="rgb(0 0 0 / .5)" style="filter: blur(3px)"/>${tongue}${arm}${shade}${lip}`
  }
  const hooks = [metal]
  for (const [top, bottom] of [['#kb'], ['#sm'], ['#maw', '#maw-bin'], ['#spool'], ['#brick']]) {
    const a = $(top)?.getBoundingClientRect()
    const z = $(bottom ?? top)?.getBoundingClientRect()
    if (!a?.width) continue
    const left = Math.min(a.left, z.left)
    const right = Math.max(a.right, z.right)
    const mid = (a.top + z.bottom) / 2
    for (const x of [left + 26, right - 26]) {
      const s = slotsNear(x, z.bottom + 24, ([sx, sy]) => sy > z.bottom + 12 && sx > left + 8 && sx < right - 8)
      if (s) hooks.push(hook(s[0], s[1], s[0], z.bottom, 'bottom'))
    }
    // the fax and the brick sit on their bottom hooks alone: their sides are where the power cable runs
    if (top === '#spool' || top === '#brick') continue
    const l = slotsNear(left - 22, mid, ([sx]) => sx < left - 10)
    const r = slotsNear(right + 22, mid, ([sx]) => sx > right + 10)
    if (l) hooks.push(hook(l[0], l[1], left, l[1], 'left'))
    if (r) hooks.push(hook(r[0], r[1], right, r[1], 'right'))
  }
  return { board, hooks: hooks.join('') }
}


function plaque(x, y, P, Q, mark, k = 1) {
  const screw = (sx, sy) => `<circle cx="${sx}" cy="${sy}" r="4" fill="#3a3b3e"/><path d="M${sx - 2.6} ${sy - 1.2}L${sx + 2.6} ${sy + 1.2}" stroke="#0b0b0c" stroke-width="1.3"/>`
  return `<g transform="translate(${x} ${y}) scale(${k})" font-family="unifont" font-size="16">
      <rect x="0" y="3" width="${P}" height="${Q}" rx="5" fill="rgb(0 0 0 / .45)"/>
      <rect width="${P}" height="${Q}" rx="5" fill="#1b1a19"/>
      <rect x=".5" y=".5" width="${P - 1}" height="${Q - 1}" rx="5" fill="none" stroke="${ink(0.1)}"/>
      <path d="${mark}" transform="translate(24 18) scale(${44 / 158})" fill="${ink(0.5)}"/>
      <text x="24" y="${Q - 16}" fill="${ink(0.3)}" letter-spacing=".5">1/4 IN HOLES / 1 IN O.C.</text>
      ${screw(12, 12)}${screw(P - 12, 12)}${screw(12, Q - 12)}${screw(P - 12, Q - 12)}
    </g>`
}

const WALLS = ['peg', 'mat']
let wall = WALLS.includes(localStorage.getItem('chargen:wall')) ? localStorage.getItem('chargen:wall') : 'peg'
addEventListener('keydown', (e) => {
  if (e.key !== 'w' || e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input, textarea')) return
  wall = WALLS[(WALLS.indexOf(wall) + 1) % WALLS.length]
  localStorage.setItem('chargen:wall', wall)
  mat()
})

function mat() {
  const W = innerWidth
  const H = innerHeight
  const cab = $('.cabinet').getBoundingClientRect()
  const PW = 312
  const PH = 132
  const X1 = Math.floor((W - 40) / MINOR) * MINOR
  const Y1 = Math.floor((H - 40) / MINOR) * MINOR
  const mark = $('.wordmark path')?.getAttribute('d')
  document.documentElement.dataset.wall = wall
  dispatchEvent(new Event('chargen:wall'))
  if (wall === 'peg') {
    const { board, hooks } = pegboard(W, H, cab, mark)
    return paint(W, H, board), overlay(W, H, hooks)
  }
  overlay(W, H, '')
  const plate = mark && W >= 1400 && H > 700 && X1 - PW >= cab.right + MINOR && clear(X1 - PW, Y1 - PH, PW, PH)
  // the plate is printed on bare mat: the grid stops at its edge
  const p = [`<defs>
    <pattern id="m1" width="${MINOR}" height="${MINOR}" patternUnits="userSpaceOnUse"><path d="M${MINOR} 0H0V${MINOR}" fill="none" stroke="${ink(0.035)}"/></pattern>
    <pattern id="m2" width="${MAJOR}" height="${MAJOR}" patternUnits="userSpaceOnUse"><path d="M${MAJOR} 0H0V${MAJOR}" fill="none" stroke="${ink(0.07)}"/></pattern>
    <mask id="knock"><rect width="100%" height="100%" fill="#fff"/>${plate ? `<rect x="${X1 - PW}" y="${Y1 - PH}" width="${PW}" height="${PH}" rx="6" fill="#000"/>` : ''}</mask>
  </defs><g mask="url(#knock)"><rect width="100%" height="100%" fill="url(#m1)"/><rect width="100%" height="100%" fill="url(#m2)"/>`]

  let ticks = ''
  for (let v = MINOR, n = 1; v < Math.max(W, H); v += MINOR, n++) {
    const major = v % MAJOR === 0
    const l = major ? 14 : n % 2 ? 6 : 9
    if (v < W) ticks += `<line x1="${v}" y1="0" x2="${v}" y2="${l}"/><line x1="${v}" y1="${H}" x2="${v}" y2="${H - l}"/>`
    if (v < H) ticks += `<line x1="0" y1="${v}" x2="${l}" y2="${v}"/><line x1="${W}" y1="${v}" x2="${W - l}" y2="${v}"/>`
    if (major && v < W) ticks += `<text x="${v + 3}" y="28">${v / MAJOR}</text>`
    if (major && v < H) ticks += `<text x="18" y="${v + 5}">${v / MAJOR}</text>`
  }
  p.push(`<g stroke="${ink(0.2)}" fill="${ink(0.26)}" font-family="unifont" font-size="16">${ticks}</g>`)

  // angle guides from the lower left corner, as on any cutting mat
  for (const deg of [30, 45, 60]) {
    const t = (deg * Math.PI) / 180
    const L = Math.hypot(W, H)
    p.push(`<line x1="0" y1="${H}" x2="${L * Math.cos(t)}" y2="${H - L * Math.sin(t)}" stroke="${ink(0.07)}" stroke-dasharray="10 8"/>`)
    p.push(`<text x="${448 * Math.cos(t) + 14}" y="${H - 448 * Math.sin(t) + 5}" fill="${ink(0.2)}" font-family="unifont" font-size="16">${deg}&#xb0;</text>`)
  }
  for (const r of [96, 192, 288]) p.push(`<path d="M${r} ${H}A${r} ${r} 0 0 0 0 ${H - r}" fill="none" stroke="${ink(0.08)}"/>`)
  p.push('</g>')

  if (plate) {
    p.push(`<g transform="translate(${X1 - PW} ${Y1 - PH})" font-family="unifont" font-size="16">
      <rect x=".5" y=".5" width="${PW - 1}" height="${PH - 1}" rx="6" fill="none" stroke="${ink(0.18)}"/>
      <path d="${mark}" transform="translate(20 20) scale(${56 / 158})" fill="${ink(0.34)}"/>
      <text x="20" y="108" fill="${ink(0.24)}" letter-spacing="1">SELF-HEALING / 24 MM</text>
      <text x="${PW - 20}" y="108" text-anchor="end" fill="${amb(0.36)}">A3</text>
    </g>`)
  }

  paint(W, H, p.join(''))
}

// the hooks hold the units from in front, so they are drawn over them
function overlay(W, H, inner) {
  let svg = $('svg.hooks')
  if (!svg) {
    svg = document.createElementNS(NS, 'svg')
    svg.setAttribute('class', 'hooks')
    svg.setAttribute('aria-hidden', 'true')
    $('.desk').append(svg)
  }
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`)
  svg.innerHTML = inner
}

function paint(W, H, inner) {
  let svg = $('svg.mat')
  if (!svg) {
    svg = document.createElementNS(NS, 'svg')
    svg.setAttribute('class', 'mat')
    svg.setAttribute('aria-hidden', 'true')
    document.body.prepend(svg)
  }
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`)
  svg.innerHTML = inner
}

// ---- KB-6: four dice per score, the lowest dropped ----
const SCORES = ['str', 'int', 'wis', 'dex', 'con', 'cha']
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }
const box = $('#dicebox')
const DIE = `<span class="die">${'<b></b>'.repeat(9)}</span>`
box.innerHTML =
  SCORES.map((k) => `<div class="drow" data-k="${k}"><i class="glass">${k}</i><span class="dice">${DIE.repeat(4)}</span><span class="sum"></span></div>`).join('')

const face = (die, n) => die.querySelectorAll('b').forEach((b, i) => b.classList.toggle('on', PIPS[n].includes(i)))
const d6 = () => 1 + Math.floor(Math.random() * 6)

function settleRow(row, rolls, score) {
  row.classList.remove('rolling')
  const dropAt = rolls.indexOf(Math.min(...rolls))
  row.querySelectorAll('.die').forEach((die, i) => (face(die, rolls[i]), die.classList.toggle('drop', i === dropAt)))
  row.querySelector('.sum').textContent = String(score).padStart(2)
}

let tumbling = 0
let lastSheet = null

function showDice(c, animate) {
  clearInterval(tumbling)
  const rows = [...box.querySelectorAll('.drow')]
  const dice = c.rolled?.dice
  const values = rows.map((row) => (dice ? dice[row.dataset.k] : [4, 3, 3, 3]))
  if (!animate || reduced.matches) return rows.forEach((row, i) => settleRow(row, values[i], c[row.dataset.k]))

  const lamp = $('#kb-in')
  lamp.classList.add('green')
  setTimeout(() => lamp.classList.remove('green'), 140)
  rows.forEach((row) => row.classList.add('rolling'))
  const start = performance.now()
  const settleAt = rows.map((_, i) => 110 + i * 62)
  sound.rattle(settleAt.at(-1) / 1000)
  const done = new Set()
  tumbling = setInterval(() => {
    const t = performance.now() - start
    rows.forEach((row, i) => {
      if (done.has(i)) return
      if (t >= settleAt[i]) {
        done.add(i)
        settleRow(row, values[i], c[row.dataset.k])
        sound.pip()
        return
      }
      row.querySelectorAll('.die').forEach((die) => (face(die, d6()), die.classList.remove('drop')))
      row.querySelector('.sum').textContent = String(3 + Math.floor(Math.random() * 16)).padStart(2)
    })
    if (done.size === rows.length) clearInterval(tumbling)
  }, 34)
}

box.addEventListener('click', () => lastSheet && showDice(lastSheet, true))

// ---- SM-1: a needle on a backlit scale ----
const SPAN = 50
const meter = $('#meter')
{
  const cx = 110
  const cy = 148
  const pt = (r, deg) => [cx + r * Math.sin((deg * Math.PI) / 180), cy - r * Math.cos((deg * Math.PI) / 180)]
  const arc = (r, a, b) => {
    const [x1, y1] = pt(r, a)
    const [x2, y2] = pt(r, b)
    return `M${x1.toFixed(1)} ${y1.toFixed(1)}A${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`
  }
  let s = `<defs>
    <radialGradient id="lit" cx="50%" cy="78%" r="80%"><stop offset="0" stop-color="#f6e4bd"/><stop offset=".55" stop-color="#e5c58c"/><stop offset="1" stop-color="#a8733a"/></radialGradient>
    <linearGradient id="bridge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c1c1c"/><stop offset="1" stop-color="#0c0c0c"/></linearGradient>
  </defs>
  <rect width="220" height="124" fill="url(#lit)"/>
  <path d="${arc(104, -SPAN, -SPAN + 0.3 * 2 * SPAN)}" fill="none" stroke="#c0392b" stroke-width="5"/>
  <path d="${arc(100, -SPAN, SPAN)}" fill="none" stroke="#2a2018" stroke-width="1.2"/>`
  for (let v = 0; v <= 100; v += 5) {
    const deg = -SPAN + (v / 100) * 2 * SPAN
    const major = v % 25 === 0
    const [x1, y1] = pt(100, deg)
    const [x2, y2] = pt(major ? 112 : 106, deg)
    s += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${v < 30 ? '#8e2418' : '#2a2018'}" stroke-width="${major ? 1.6 : 1}"/>`
  }
  const [lx, ly] = pt(126, -SPAN + 2)
  s += `<g transform="translate(${(lx - 8).toFixed(1)} ${(ly - 12).toFixed(1)})" fill="#8e2418"><path d="M8 1C4.1 1 1.5 3.6 1.5 7c0 2 .9 3.4 2.3 4.2V14h8.4v-2.8c1.4-.8 2.3-2.2 2.3-4.2C14.5 3.6 11.9 1 8 1Z"/><circle cx="5.3" cy="7.3" r="1.7" fill="#e5c58c"/><circle cx="10.7" cy="7.3" r="1.7" fill="#e5c58c"/><path d="M6 14v-2M8 14v-2M10 14v-2" stroke="#e5c58c" stroke-width=".9"/></g>
  <text class="doom" x="110" y="96" text-anchor="middle" fill="#2a2018">Doom</text>
  <g class="needle" id="needle"><path d="M110 148V36" stroke="#141210" stroke-width="1.6"/><path d="M110 148V128" stroke="#141210" stroke-width="3"/></g>
  <rect x="0" y="104" width="220" height="20" fill="url(#bridge)"/>
  <rect x="0" y="104" width="220" height="1" fill="rgb(255 255 255 / .08)"/>
  <rect width="220" height="124" fill="none" stroke="rgb(0 0 0 / .5)" stroke-width="2"/>`
  meter.innerHTML = s
}

// a 1 hit die monster hits on 19 minus armour class; a d6 averages 3.5. the odds are a story, the numbers are not
function survival(c) {
  const ac = c.ac.worn ?? c.ac.bare
  const need = Math.max(2, Math.min(20, 19 - ac))
  const p = Math.max(0.05, Math.min(0.95, (21 - need) / 20))
  const hits = Math.max(1, Math.ceil(c.hp / 3.5))
  return { need, hits, odds: 1 - Math.exp(-hits / p / 6) }
}

const needle = { el: $('#needle'), at: -SPAN, v: 0, to: -SPAN, raf: 0, jitter: 0 }
function swing() {
  const n = needle
  const target = n.to + n.jitter
  n.v += (target - n.at) * 0.06
  n.v *= 0.82
  n.at += n.v
  n.at = Math.max(-SPAN - 3, Math.min(SPAN + 3, n.at))
  n.el.style.transform = `rotate(${n.at.toFixed(2)}deg)`
  n.raf = Math.abs(n.v) > 0.005 || Math.abs(target - n.at) > 0.01 ? requestAnimationFrame(swing) : 0
}
const aim = (deg) => {
  needle.to = deg
  if (reduced.matches) return (needle.at = deg), (needle.el.style.transform = `rotate(${deg}deg)`)
  if (!needle.raf) needle.raf = requestAnimationFrame(swing)
}
setInterval(() => {
  if (reduced.matches || document.hidden || !wide.matches) return
  needle.jitter = (Math.random() - 0.5) * 0.9
  if (!needle.raf) needle.raf = requestAnimationFrame(swing)
}, 520)

let reading = 0
function showOdds(c, fresh) {
  const { need, hits, odds } = survival(c)
  // one word for how a first-level character fares against a goblin, worst to best
  const verdict = odds < 0.25 ? 'GOBLIN BAIT' : odds < 0.45 ? 'FRAGILE' : odds < 0.65 ? 'SHAKY' : odds < 0.85 ? 'STURDY' : 'IRONCLAD'
  $('#sm-verdict').textContent = verdict
  $('#sm').title = `a goblin hits on ${need}+, and ${hits === 1 ? 'one hit' : `${hits} hits`} would kill`
  const deg = -SPAN + odds * 2 * SPAN
  clearTimeout(reading)
  const doom = $('#sm-doom')
  if (fresh && !reduced.matches) {
    aim(-SPAN)
    doom.classList.remove('red')
    reading = setTimeout(() => (aim(deg), doom.classList.toggle('red', odds < 0.35)), 480)
  } else {
    aim(deg)
    doom.classList.toggle('red', odds < 0.35)
  }
}

document.addEventListener('chargen:sheet', (e) => {
  const { c, fresh } = e.detail
  if (c.system !== 'ose') return
  lastSheet = c
  showDice(c, fresh && wide.matches)
  showOdds(c, fresh && wide.matches)
})

document.fonts.ready.then(mat)
let t = 0
// on a short screen the cabinet and the wall's units shrink together to fit it, instead of the page scrolling: the
// cabinet is measured at full size and scaled to the screen's height, the units are laid out for about 900px
const roomy = matchMedia('(min-width: 900px)')
function fit() {
  const root = document.documentElement.style
  const cab = $('.cabinet')
  root.setProperty('--rail-zoom', String(Math.min(1, (innerHeight - 16) / 900)))
  root.setProperty('--cab-zoom', '1')
  if (!cab || !roomy.matches) return
  const z = String(Math.min(1, (innerHeight - 30) / cab.getBoundingClientRect().height))
  root.setProperty('--cab-zoom', z)
  // the cables plug into the cabinet's sides, so they follow it when it changes size
  if (z !== fit.last) (fit.last = z), mat()
}
fit()
let fitting = 0
addEventListener('resize', () => (cancelAnimationFrame(fitting), (fitting = requestAnimationFrame(fit))))
document.addEventListener('chargen:sheet', fit)
document.fonts.ready.then(fit)
addEventListener('resize', () => (clearTimeout(t), (t = setTimeout(mat, 120))))
