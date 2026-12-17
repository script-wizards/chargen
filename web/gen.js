// Old-School Essentials level 1 characters from a six-character code.
// The code is 30 bits in Crockford base32: the top 3 bits name the class key that was lit
// (0 means the machine chose), and all 30 bits seed the dice, so a code always rebuilds the same character.

export const classes = ['cleric', 'dwarf', 'elf', 'fighter', 'halfling', 'magic-user', 'thief']

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

export function encode(n) {
  let s = ''
  for (let i = 0; i < 6; i++) s = ALPHABET[(n >>> (5 * i)) & 31] + s
  return s
}

export function decode(text) {
  const s = String(text).toUpperCase().replace(/[\s-]/g, '').replace(/[IL]/g, '1').replace(/O/g, '0')
  if (!/^[0-9A-HJKMNP-TV-Z]{6}$/.test(s)) return null
  return [...s].reduce((n, ch) => n * 32 + ALPHABET.indexOf(ch), 0)
}

export const display = (code) => `${code.slice(0, 3)}-${code.slice(3)}`

export function freshCode(cls = 'random') {
  const k = classes.indexOf(cls) + 1
  const low = crypto.getRandomValues(new Uint32Array(1))[0] & (2 ** 27 - 1)
  return encode(k * 2 ** 27 + low)
}

function dice(seed) {
  let a = seed >>> 0
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const d = (n) => 1 + Math.floor(next() * n)
  const pick = (list) => list[Math.floor(next() * list.length)]
  return { d, pick }
}

const SCORES = ['str', 'int', 'wis', 'dex', 'con', 'cha']

const mod = (s) => (s <= 3 ? -3 : s <= 5 ? -2 : s <= 8 ? -1 : s <= 12 ? 0 : s <= 15 ? 1 : s <= 17 ? 2 : 3)
const doors = (s) => (s <= 8 ? 1 : s <= 12 ? 2 : s <= 15 ? 3 : s <= 17 ? 4 : 5)
const literacy = (s) => (s <= 5 ? 'illiterate' : s <= 8 ? 'basic literacy' : 'literate')
const extraTongues = (s) => (s <= 12 ? 0 : s <= 15 ? 1 : s <= 17 ? 2 : 3)
const retainers = (s) => (s <= 3 ? [1, 4] : s <= 5 ? [2, 5] : s <= 8 ? [3, 6] : s <= 12 ? [4, 7] : s <= 15 ? [5, 8] : s <= 17 ? [6, 9] : [7, 10])

const single = (s) => (s <= 5 ? -20 : s <= 8 ? -10 : s <= 12 ? 0 : s <= 15 ? 5 : 10)
const prime = {
  cleric: (c) => single(c.wis),
  dwarf: (c) => single(c.str),
  elf: (c) => (c.int >= 13 && c.str >= 13 ? (c.int >= 16 ? 10 : 5) : 0),
  fighter: (c) => single(c.str),
  halfling: (c) => (c.dex >= 13 && c.str >= 13 ? 10 : c.dex >= 13 || c.str >= 13 ? 5 : 0),
  'magic-user': (c) => single(c.int),
  thief: (c) => single(c.dex),
}
const allowed = {
  dwarf: (c) => c.con >= 9,
  elf: (c) => c.int >= 9,
  halfling: (c) => c.con >= 9 && c.dex >= 9,
}

const CLASS = {
  cleric: { hd: 6, xp: 1500, title: 'Acolyte', saves: [11, 12, 14, 16, 15] },
  dwarf: { hd: 8, xp: 2200, title: 'Dwarven Veteran', saves: [8, 9, 10, 13, 12] },
  elf: { hd: 6, xp: 4000, title: 'Veteran-Medium', saves: [12, 13, 13, 15, 15] },
  fighter: { hd: 8, xp: 2000, title: 'Veteran', saves: [12, 13, 14, 15, 16] },
  halfling: { hd: 6, xp: 2000, title: 'Halfling Veteran', saves: [8, 9, 10, 13, 12] },
  'magic-user': { hd: 4, xp: 2500, title: 'Medium', saves: [13, 14, 13, 16, 15] },
  thief: { hd: 4, xp: 1200, title: 'Apprentice', saves: [13, 14, 13, 16, 15] },
}

const ABILITIES = {
  cleric: ['turns undead: skeleton 7, zombie 9, ghoul 11. blunt weapons only. spells from level 2.'],
  dwarf: ["finds construction tricks and room traps 2-in-6, listens at doors 2-in-6, infravision 60'.", 'languages: alignment, common, dwarvish, gnomish, goblin, kobold.'],
  elf: ["casts arcane spells. finds secret doors 2-in-6, listens at doors 2-in-6, infravision 60'. immune to ghoul paralysis.", 'languages: alignment, common, elvish, gnoll, hobgoblin, orcish.'],
  fighter: ['uses any weapon, armor and shield.'],
  halfling: ['-2 ac against large foes, +1 missile, +1 initiative. hides 90% in woods, 2-in-6 indoors. listens at doors 2-in-6.'],
  'magic-user': ['casts arcane spells. dagger and staff only, no armor or shields.'],
  thief: ['climb 87%  traps 10%  hear 2-in-6  hide 10%', 'move silently 20%  open locks 15%  pick pockets 20%', 'leather armor only, no shields.'],
}

const ARMOR = [
  { kit: 'leather armor', what: 'leather', ac: 7 },
  { kit: 'leather armor, shield', what: 'leather, shield', ac: 6 },
  { kit: 'chain mail', what: 'chain', ac: 5 },
  { kit: 'chain mail, shield', what: 'chain, shield', ac: 4 },
  { kit: 'plate mail', what: 'plate', ac: 3 },
  { kit: 'plate mail, shield', what: 'plate, shield', ac: 2 },
]

const WEAPONS = [
  { kit: 'battle axe 1d8', large: true },
  { kit: 'crossbow 1d4', ammo: ['bolts', 20] },
  { kit: 'hand axe 1d6' },
  { kit: 'mace 1d6' },
  { kit: 'pole arm 1d10', large: true },
  { kit: 'short bow 1d6', ammo: ['arrows', 20] },
  { kit: 'short sword 1d6' },
  { kit: 'silver dagger 1d4' },
  { kit: 'sling 1d4', ammo: ['stones', 20] },
  { kit: 'spear 1d6' },
  { kit: 'sword 1d8' },
  { kit: 'war hammer 1d6' },
]
const BLUNT = [{ kit: 'mace 1d6' }, { kit: 'sling 1d4', ammo: ['stones', 20] }, { kit: 'staff 1d4' }, { kit: 'war hammer 1d6' }]

const GEAR = [
  { kit: ['crowbar'] },
  { kit: ['hammer'], used: ['iron spikes', 12] },
  { kit: ['holy water'] },
  { kit: ['lantern'], used: ['oil', 3] },
  { kit: ['steel mirror'] },
  { kit: ["10' pole"] },
  { kit: ["50' rope"] },
  { kit: ["50' rope", 'grappling hook'] },
  { kit: ['large sack'] },
  { kit: ['small sack'] },
  { kit: ['mallet'], used: ['stakes', 3] },
  { kit: ['wolfsbane'] },
]

const SPELLS = ['charm person', 'detect magic', 'floating disc', 'hold portal', 'light', 'magic missile', 'protection from evil', 'read languages', 'read magic', 'shield', 'sleep', 'ventriloquism']

function draw(r, list, n) {
  const pool = [...list]
  return Array.from({ length: n }, () => pool.splice(Math.floor((r.d(pool.length) - 1)), 1)[0])
}

export function generate(code) {
  const n = decode(code)
  if (n === null) return null
  const r = dice(n)
  const wanted = classes[(n >>> 27) - 1]
  let thrown = null
  const roll = () => {
    thrown = Object.fromEntries(SCORES.map((k) => [k, [r.d(6), r.d(6), r.d(6), r.d(6)]]))
    return Object.fromEntries(SCORES.map((k) => [k, [...thrown[k]].sort((a, b) => a - b).slice(1).reduce((a, b) => a + b)]))
  }

  let s = roll()
  let rerolls = 0
  if (wanted) for (; rerolls < 20 && allowed[wanted] && !allowed[wanted](s); rerolls++) s = roll()
  if (wanted && allowed[wanted] && !allowed[wanted](s)) (s = Object.fromEntries(SCORES.map((k) => [k, 13]))), (thrown = null)
  const open = classes.filter((k) => !allowed[k] || allowed[k](s))
  const best = Math.max(...open.map((k) => prime[k](s)))
  const cls = wanted ?? r.pick(open.filter((k) => prime[k](s) === best))
  const spec = CLASS[cls]
  const m = Object.fromEntries(SCORES.map((k) => [k, mod(s[k])]))
  const [retain, loyal] = retainers(s.cha)

  const kit = []
  const used = []
  const take = (item) => (kit.push(item.kit), item.ammo && used.push(item.ammo))

  let armor = cls === 'magic-user' ? null : cls === 'thief' ? ARMOR[0] : ARMOR[r.d(6) - 1]
  if (cls === 'magic-user') kit.push('dagger 1d4')
  else draw(r, cls === 'cleric' ? BLUNT : WEAPONS.filter((w) => !(cls === 'halfling' && w.large)), 2).forEach(take)
  if (armor) kit.push(armor.kit)
  for (const g of draw(r, GEAR, 2)) kit.push(...g.kit), g.used && used.push(g.used)
  if (cls === 'cleric') kit.push('holy symbol')
  if (cls === 'thief') kit.push("thieves' tools")
  const casts = cls === 'magic-user' || cls === 'elf'
  if (casts) kit.push('spellbook')

  const tongues = extraTongues(s.int)
  const bare = 9 - m.dex
  return {
    system: 'ose',
    code: encode(n),
    cls,
    level: 1,
    title: spec.title,
    alignment: r.pick(['Lawful', 'Neutral', 'Chaotic']),
    ...s,
    mods: m,
    notes: {
      str: `melee, doors ${doors(s.str)}-in-6`,
      int: tongues ? `${literacy(s.int)}, +${tongues} ${tongues > 1 ? 'tongues' : 'tongue'}` : literacy(s.int),
      wis: 'magic saves',
      dex: 'ac, missile, init',
      con: 'hit points',
      cha: `retain ${retain}, loyal ${loyal}`,
    },
    hp: Math.max(1, r.d(spec.hd) + m.con),
    hd: spec.hd,
    ac: armor ? { bare, worn: armor.ac - m.dex, what: armor.what } : { bare },
    saves: Object.fromEntries(['d', 'w', 'p', 'b', 's'].map((k, i) => [k, spec.saves[i]])),
    ...(cls === 'thief' && { attackNote: 'backstab +4, double damage' }),
    abilities: ABILITIES[cls],
    ...(casts && { spells: { slots: 1, book: r.pick(SPELLS) } }),
    xpNext: spec.xp,
    xpBonus: `${prime[cls](s) >= 0 ? '+' : ''}${prime[cls](s)}%`,
    gold: r.d(6) + r.d(6) + r.d(6),
    kit,
    used,
    rolled: { dice: thrown, rerolls },
  }
}

