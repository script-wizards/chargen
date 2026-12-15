const MARKS = /[«»‹›¦]/g

const visible = (s) => s.replace(MARKS, '').length

function pad(s, w) {
  const n = visible(s)
  if (n > w) throw new Error(`${n} > ${w}: ${s}`)
  return s + ' '.repeat(w - n)
}

function rule(width, above, below, kind, titles = {}) {
  const corners = { top: ['┌', '┐'], mid: ['├', '┤'], bot: ['└', '┘'] }[kind]
  let line = ''
  for (let p = 0; p < width; p++) {
    if (p === 0) line += corners[0]
    else if (p === width - 1) line += corners[1]
    else {
      const a = above.includes(p)
      const b = below.includes(p)
      line += a && b ? '┼' : a ? '┴' : b ? '┬' : '─'
    }
  }
  for (const [p, t] of Object.entries(titles)) {
    const at = Number(p) < 0 ? width + Number(p) - t.length - 4 : Number(p) + 2
    line = line.slice(0, at) + ` ${t} ` + line.slice(at + t.length + 2)
  }
  return line
}

function row(bars, cells) {
  let s = '│'
  for (let i = 0; i < bars.length - 1; i++) s += pad(' ' + (cells[i] ?? ''), bars[i + 1] - bars[i] - 1) + '│'
  return s
}

function wrap(text, w) {
  const lines = []
  let line = ''
  for (const word of text.split(' ')) {
    if (line && visible(line) + 1 + visible(word) > w) {
      lines.push(line)
      line = word
    } else line = line ? `${line} ${word}` : word
  }
  if (line) lines.push(line)
  return balance(lines.map((l) => l.trim()))
}

const PAIRS = [['«', '»'], ['‹', '›']]

function balance(lines) {
  let carry = []
  return lines.map((l) => {
    let out = carry.join('') + l
    carry = []
    for (const [o, c] of PAIRS) if (out.lastIndexOf(o) > out.lastIndexOf(c)) (out += c), carry.push(o)
    if ((out.match(/¦/g) ?? []).length % 2) (out += '¦'), carry.push('¦')
    return out
  })
}

class Sheet {
  constructor(width) {
    this.w = width
    this.lines = []
    this.bars = []
    this.edge = [0, width - 1]
  }
  open(bars, titles, kind = 'mid') {
    this.lines.push(rule(this.w, kind === 'top' ? [] : this.bars, bars, kind, titles))
    this.bars = bars
    return this
  }
  rows(...rs) {
    for (const r of rs) this.lines.push(row(this.bars, r))
    return this
  }
  text(s, inset = 1) {
    const span = this.w - 4
    for (const l of wrap(s, span - inset + 1)) this.rows([' '.repeat(inset - 1) + l])
    return this
  }
  close(titles) {
    this.lines.push(rule(this.w, this.bars, [], 'bot', titles))
    return this.lines
  }
}

const MARK = { [-1]: 'scriptwizards.org/chargen' }

const clause = (s) => s.replace(/\.$/, '').replace(/\.\s+/g, '  ')
const trail = (s) => s.replace(/\.$/, '')
const sign = (n) => (n >= 0 ? `+${n}` : `${n}`)
const ticks = (n) => '‹' + Array(n).fill('□').join(' ') + '›'
const v = (x) => `«${x}»`
const sc = (n) => v(String(n).padStart(2))

function tracks(name, n, width) {
  const inline = `${name.padEnd(7)} ${ticks(n)}`
  if (visible(inline) <= width) return [inline]
  const groups = []
  for (let i = 0; i < n; i += 5) groups.push('□'.repeat(Math.min(5, n - i)))
  const out = [name]
  let line = ''
  for (const g of groups) {
    if (line && line.length + 1 + g.length > width - 2) {
      out.push(`  ‹${line}›`)
      line = g
    } else line = line ? `${line} ${g}` : g
  }
  out.push(`  ‹${line}›`)
  return out
}

function oseWide(c) {
  const w = 64
  const s = new Sheet(w)
  const e = s.edge
  s.open(e, { 0: `${c.cls.toUpperCase()} ${c.level}`, [c.cls.length + 6]: c.title, [-1]: tag(c) }, 'top')
  s.rows([''], [`NAME ${'_'.repeat(45)}   ${v(c.alignment.toLowerCase().padStart(7))}`])
  const ab = [0, 33, 46, w - 1]
  s.open(ab, { 0: 'ABILITIES', 33: 'HP', 46: 'AC' })
  const m = c.mods
  s.rows(
    [`STR ${sc(c.str)} ${v(sign(m.str))}  ${c.notes.str}`, `max ${v(c.hp)}`, `bare ${v(c.ac.bare)}`],
    [`INT ${sc(c.int)} ${v(sign(m.int))}  ${c.notes.int}`, `¦1d${c.hd}${sign(m.con)}¦`, c.ac.worn ? `worn ${v(c.ac.worn)}` : 'worn ____'],
    [`WIS ${sc(c.wis)} ${v(sign(m.wis))}  ${c.notes.wis}`, '', c.ac.worn ? `¦${c.ac.what}¦` : ''],
    [`DEX ${sc(c.dex)} ${v(sign(m.dex))}  ${c.notes.dex}`, '', ''],
    [`CON ${sc(c.con)} ${v(sign(m.con))}  ${c.notes.con}`, 'now _______', `init ${v(sign(m.dex + quick(c)))}`],
    [`CHA ${sc(c.cha)} ${v(sign(m.cha))}  ${c.notes.cha}`, '', ''],
  )
  s.open(e, { 0: 'SAVES' })
  const sv = c.saves
  s.rows([`death ${v(sv.d)}  wands ${v(sv.w)}  paralysis ${v(sv.p)}  breath ${v(sv.b)}  spells ${v(sv.s)}`])
  const at = [0, 33, w - 1]
  s.open(at, { 0: 'ATTACK', 33: 'MOVE' })
  s.rows(
    [`THAC0 ${v(19)}  melee ${v(sign(m.str))}  missile ${v(sign(m.dex + quick(c)))}`, `${v(move(c))}'  encounter ${move(c) / 3}'`],
    [c.attackNote ?? '', `${move(c) / 5} miles a day`],
  )
  s.open(e, { 0: c.cls.toUpperCase() })
  for (const a of c.abilities) s.text(clause(a))
  if (c.spells) {
    const sp = [0, 39, w - 1]
    s.open(sp, { 0: 'SPELLS', 39: 'XP' })
    s.rows([`slots ${ticks(c.spells.slots)}  book: ${v(c.spells.book)}`, `bonus ${v(c.xpBonus)}`], ['', ''], ['memorized _______________', `__________ / ${c.xpNext}`])
  } else {
    s.open([0, 39, w - 1], { 0: 'XP', 39: 'LEVEL 2' })
    s.rows([`bonus ${v(c.xpBonus)}`, ''], ['', ''], [`__________ / ${c.xpNext}`, 'hp ____  date ______'])
  }
  const kt = [0, 39, w - 1]
  s.open(kt, { 0: 'KIT', 39: 'USED UP' })
  const used = [
    `torches ${ticks(6)}`,
    `rations ${ticks(7)}`,
    ...c.used.flatMap(([n, k]) => tracks(n, k, 22)),
    '',
    `gold _______ ¦start ${c.gold}¦`,
  ]
  const kit = [...c.kit.map(v), 'backpack, tinder box, waterskin']
  for (let i = 0; i < Math.max(kit.length, used.length); i++) s.rows([kit[i] ?? '', used[i] ?? ''])
  return s.close(MARK)
}

function oseNarrow(c) {
  const w = 40
  const s = new Sheet(w)
  const e = s.edge
  s.open(e, { 0: `${c.cls.toUpperCase()} ${c.level}`, [-1]: tag(c) }, 'top')
  s.rows([`${c.title}, ${v(c.alignment.toLowerCase())}`], [''], [`NAME ${'_'.repeat(31)}`])
  const b = [0, 20, w - 1]
  s.open(b, { 0: 'HP', 20: 'AC' })
  s.rows([`max ${v(c.hp)}  ¦1d${c.hd}${sign(c.mods.con)}¦`, `bare ${v(c.ac.bare)}`], ['', c.ac.worn ? `worn ${v(c.ac.worn)}` : 'worn ____'], ['now __________', ''])
  const a2 = [0, 20, w - 1]
  s.open(a2, { 0: 'ABILITIES' })
  const m = c.mods
  s.rows(
    [`STR ${sc(c.str)} ${v(sign(m.str))}`, `INT ${sc(c.int)} ${v(sign(m.int))}`],
    [`WIS ${sc(c.wis)} ${v(sign(m.wis))}`, `DEX ${sc(c.dex)} ${v(sign(m.dex))}`],
    [`CON ${sc(c.con)} ${v(sign(m.con))}`, `CHA ${sc(c.cha)} ${v(sign(m.cha))}`],
  )
  s.open(b, { 0: 'SAVES', 20: 'ATTACK' })
  const sv = c.saves
  s.rows(
    [`death ${v(sv.d)}  wand ${v(sv.w)}`, `THAC0 ${v(19)}`],
    [`para ${v(sv.p)}  breath ${v(sv.b)}`, `melee ${v(sign(m.str))}`],
    [`spells ${v(sv.s)}`, `missile ${v(sign(m.dex + quick(c)))}`],
  )
  s.open(e, { 0: c.cls.toUpperCase() })
  for (const a of c.abilities) s.text(clause(a))
  if (c.spells) s.text(`book: ${v(c.spells.book)}  slots ${ticks(c.spells.slots)}`).rows([''], ['memorized ____________________'])
  s.open(e, { 0: 'KIT' })
  for (const k of c.kit) s.text(v(k))
  s.rows([`torches ${ticks(6)}`], [`rations ${ticks(7)}`])
  for (const [n, k] of c.used) for (const l of tracks(n, k, 37)) s.rows([l])
  s.rows([''], [`gold __________ ¦start ${c.gold}¦`], [''], [`xp ____________ / ${c.xpNext}`])
  return s.close(MARK)
}

function cairn(c, w) {
  const s = new Sheet(w)
  const e = s.edge
  s.open(e, { 0: c.name.toUpperCase(), [c.name.length + 5]: c.background, [-1]: tag(c) }, 'top')
  const nums = w === 64 ? [0, 12, 24, 36, 47, w - 1] : [0, 12, 24, w - 1]
  if (w === 64) {
    s.open(nums, { 0: 'STR', 12: 'DEX', 24: 'WIL', 36: 'HP', 47: 'ARMOR' })
    s.rows([sc(c.str), sc(c.dex), v(c.wil), v(c.hp), v(c.armor)], ['___', '___', '___', '___', `gold ${v(c.gold)}`])
  } else {
    s.open(nums, { 0: 'STR', 12: 'DEX', 24: 'WIL' })
    s.rows([sc(c.str), sc(c.dex), v(c.wil)], ['___', '___', '___'])
    s.open([0, 12, 24, w - 1], { 0: 'HP', 12: 'ARMOR', 24: 'GOLD' })
    s.rows([v(c.hp), v(c.armor), v(c.gold)])
  }
  s.open(e, { 0: 'TRAITS' })
  s.text(`age ${v(c.age)}, ${c.traits.map(([k, t]) => `${k} ${v(t)}`).join(', ')}`)
  s.open(e, { 0: 'BOND' })
  s.text(trail(c.bond))
  s.open(e, { 0: 'OMEN' })
  s.text(trail(c.omen))
  s.open(e, { 0: c.background.toUpperCase() })
  for (const [q, a] of c.questions) {
    s.text(`¦${q}¦`)
    s.text(trail(a), 3)
  }
  s.open(e, { 0: 'GEAR' })
  s.text(c.gear.map(v).join(', '))
  s.rows(['deprived ‹□›   fatigue ‹□ □ □ □ □›'])
  return s.close({ [-1]: 'cairn 2e, yochai gal, cc-by-sa' })
}

export const tag = (c) => (/^[0-9A-Z]{6}$/.test(c.code) ? `${c.code.slice(0, 3)}-${c.code.slice(3)}` : c.code)

const quick = (c) => (c.cls === 'halfling' ? 1 : 0)

export function move(c) {
  const what = c.ac?.worn ? c.ac.what : ''
  if (/chain|plate|banded|scale/.test(what)) return 60
  if (/leather/.test(what)) return 90
  return 120
}

export function compose(c, width) {
  if (c.system === 'cairn') return cairn(c, width)
  return width >= 64 ? oseWide(c) : oseNarrow(c)
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const lastWord = (t) => t.replace(MARKS, '').trim().split(/\s+/).at(-1) ?? ''

function trackLabels(lines) {
  const seen = []
  const remembered = {}
  for (const l of lines) {
    const labels = []
    l.split('│').forEach((cell, idx) => {
      const parts = cell.split('‹')
      if (parts.length === 1) {
        if (cell.trim()) remembered[idx] = lastWord(cell)
        return
      }
      parts.slice(0, -1).forEach((before) => {
        const word = lastWord(before.split('›').at(-1)) || remembered[idx] || 'used'
        remembered[idx] = word
        labels.push(word)
      })
    })
    seen.push(labels)
  }
  return seen
}

export function toHTML(lines, { interactive = true } = {}) {
  const labels = trackLabels(lines)
  const totals = {}
  lines.forEach((l, i) => (l.match(/‹.*?›/g) ?? []).forEach((run, k) => (totals[labels[i][k]] = (totals[labels[i][k]] ?? 0) + (run.match(/□/g) ?? []).length)))
  const count = {}
  const box = (label) => {
    if (!interactive) return '<span class="box">□</span>'
    count[label] = (count[label] ?? 0) + 1
    return `<span class="box" role="checkbox" aria-checked="false" tabindex="-1" data-track="${label}" aria-label="${label} ${count[label]} of ${totals[label]}">□</span>`
  }
  return lines
    .map((l, i) => {
      let k = 0
      return `<span class="ln" style="--i:${i}">${esc(l)
        .replace(/«(.*?)»/g, '<b class="v">$1</b>')
        .replace(/‹(.*?)›/g, (_, t) => {
          const label = labels[i][k++]
          return `<span class="tick"${interactive ? ` role="group" aria-label="${label}"` : ''}>${t.replace(/□/g, () => box(label))}</span>`
        })
        .replace(/¦(.*?)¦/g, '<span class="mut">$1</span>')}</span>`
    })
    .join('\n')
}

export function header(c) {
  return c.system === 'cairn' ? `${c.name}, ${c.background}` : `${c.cls} ${c.level}, ${c.title}`
}
