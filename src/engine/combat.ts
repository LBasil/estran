// Combat automatique, déterministe et indépendant de l'affichage.
import { BY_ID, COLS, HALF_ROWS, TRAITS, type Star, type TraitId } from './data'
import { Rng } from './rng'

export const ROWS = HALF_ROWS * 2
export const DT = 0.1
const MOVE_TIME = 0.4
const OVERTIME = 25
const TIME_LIMIT = 45

/** cell : 0-27 dans la moitié du joueur, rangée 0 = ligne de front. */
export interface Placed { id: string; star: Star; cell: number }
export interface Fighter {
  key: number; side: 0 | 1; id: string; star: Star; pos: number
  hp: number; maxHp: number; shield: number; ad: number; as: number; armor: number; mr: number; range: number
  mana: number; maxMana: number; ap: number; crit: number; regen: number; vamp: number; salt: number
  cd: number; stun: number; moving: number; frenzy: number; frenzyT: number; target: number; dead: boolean
  attacks: number; dealt: number
}
export interface Fx { t: 'hit' | 'cast' | 'dmg' | 'heal'; from: number; to: number; v: number; ranged?: boolean }

export function traitCounts(units: { id: string }[]) {
  const n = {} as Record<TraitId, number>
  for (const id of new Set(units.map(u => u.id))) for (const t of BY_ID[id].traits) n[t] = (n[t] ?? 0) + 1
  return n
}
export const traitLevel = (t: TraitId, n = 0) => TRAITS[t].steps.filter(s => n >= s).length

export function hexDist(a: number, b: number) {
  const ar = Math.floor(a / COLS), br = Math.floor(b / COLS)
  const aq = (a % COLS) - ((ar - (ar & 1)) >> 1), bq = (b % COLS) - ((br - (br & 1)) >> 1)
  const dq = aq - bq, dr = ar - br
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2
}
const NEIGH: number[][] = Array.from({ length: ROWS * COLS }, (_, a) =>
  Array.from({ length: ROWS * COLS }, (_, b) => b).filter(b => hexDist(a, b) === 1))

/** Case globale : camp 0 en bas, camp 1 en haut (retourné). */
export const globalCell = (cell: number, side: 0 | 1) => side === 0 ? HALF_ROWS * COLS + cell : HALF_ROWS * COLS - 1 - cell

const pick = (lvl: number, ...v: number[]) => lvl ? v[lvl - 1] : 0

export class Combat {
  units: Fighter[] = []
  fx: Fx[] = []
  time = 0
  over = false
  winner: 0 | 1 | null = null
  private rng: Rng

  constructor(a: Placed[], b: Placed[], seed: number) {
    this.rng = new Rng(seed)
    this.build(a, 0); this.build(b, 1)
    this.leap()
    this.check()
  }

  private build(team: Placed[], side: 0 | 1) {
    const n = traitCounts(team)
    const L = (t: TraitId) => traitLevel(t, n[t])
    for (const p of team) {
      const d = BY_ID[p.id], has = (t: TraitId) => d.traits.includes(t)
      const m = Math.pow(1.8, p.star - 1)
      const maxHp = Math.round(d.hp * m + (has('rempart') ? pick(L('rempart'), 180, 400, 700) : 0))
      const res = has('roche') ? pick(L('roche'), 30, 75) : 0
      this.units.push({
        key: this.units.length, side, id: p.id, star: p.star, pos: globalCell(p.cell, side),
        hp: maxHp, maxHp, shield: 0,
        ad: d.ad * Math.pow(1.55, p.star - 1) * (1 + (has('cracheur') ? pick(L('cracheur'), .35, .8) : 0)),
        as: d.as * (1 + pick(L('vent'), .12, .3) + (has('pince') ? pick(L('pince'), .3, .75) : 0)),
        armor: d.armor + res, mr: d.mr + res, range: d.range,
        mana: Math.min(d.mana[1], d.mana[0] + pick(L('phare'), 20, 50)), maxMana: d.mana[1],
        ap: [1, 1.5, 2.4][p.star - 1] * (1 + (has('songeur') ? pick(L('songeur'), .3, .75) : 0)),
        crit: has('rodeur') ? pick(L('rodeur'), .25, .5) : 0,
        regen: has('ecume') ? pick(L('ecume'), .025, .05) : 0,
        vamp: has('abysse') ? pick(L('abysse'), .25, .6) : 0,
        salt: has('sel') ? pick(L('sel'), .012, .035) : 0,
        cd: this.rng.next() * .3, stun: 0, moving: 0, frenzy: 0, frenzyT: 0, target: -1, dead: false, attacks: 0, dealt: 0,
      })
    }
  }

  /** Les Rôdeurs actifs démarrent derrière les lignes adverses. */
  private leap() {
    for (const u of this.units) if (u.crit) {
      const rows = u.side === 0 ? [0, 1, 2] : [7, 6, 5]
      for (const r of rows) {
        const free = Array.from({ length: COLS }, (_, c) => r * COLS + c).filter(p => !this.at(p))
        if (!free.length) continue
        free.sort((a, b) => Math.abs(a % COLS - u.pos % COLS) - Math.abs(b % COLS - u.pos % COLS))
        u.pos = free[0]; break
      }
    }
  }

  private at(p: number) { return this.units.find(u => !u.dead && u.pos === p) }
  private foes(u: Fighter) { return this.units.filter(o => !o.dead && o.side !== u.side) }
  private nearest(u: Fighter) { return this.foes(u).sort((a, b) => hexDist(u.pos, a.pos) - hexDist(u.pos, b.pos) || a.hp - b.hp || a.key - b.key) }

  private hurt(from: Fighter, to: Fighter, raw: number, type: 'ad' | 'ap' | 'brut') {
    if (to.dead) return
    const def = type === 'ad' ? to.armor : type === 'ap' ? to.mr : 0
    let d = raw * 100 / (100 + def) * (this.time > OVERTIME ? 1 + (this.time - OVERTIME) * .25 : 1)
    from.dealt += d
    if (from.vamp && !from.dead) from.hp = Math.min(from.maxHp, from.hp + d * from.vamp)
    const s = Math.min(to.shield, d); to.shield -= s; d -= s
    to.hp -= d
    if (type !== 'brut') to.mana = Math.min(to.maxMana, to.mana + Math.min(12, d / to.maxHp * 60))
    if (to.hp <= 0) { to.hp = 0; to.dead = true }
  }

  private cast(u: Fighter, t: Fighter) {
    const { kind, power } = BY_ID[u.id].ability, v = power * u.ap
    u.mana = 0
    this.fx.push({ t: 'cast', from: u.key, to: t.key, v })
    const magic = (o: Fighter, x: number) => { this.hurt(u, o, x, 'ap'); this.fx.push({ t: 'dmg', from: u.key, to: o.key, v: Math.round(x) }) }
    if (kind === 'frappe') magic(t, v)
    else if (kind === 'vague') for (const o of this.foes(u)) { if (hexDist(o.pos, t.pos) <= 1) magic(o, v) }
    else if (kind === 'salve') for (const o of this.nearest(u).slice(0, 3)) magic(o, v)
    else if (kind === 'etourdit') { magic(t, v); t.stun = Math.max(t.stun, 1.2 + u.star * .3) }
    else if (kind === 'bouclier') { u.shield += v; this.fx.push({ t: 'heal', from: u.key, to: u.key, v: Math.round(v) }) }
    else if (kind === 'frenesie') { u.frenzy = power / 100 * (1 + (u.ap - 1) * .5); u.frenzyT = 4 }
    else if (kind === 'soin') {
      const a = this.units.filter(o => !o.dead && o.side === u.side).sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp)[0]
      a.hp = Math.min(a.maxHp, a.hp + v); this.fx.push({ t: 'heal', from: u.key, to: a.key, v: Math.round(v) })
    }
  }

  private step(u: Fighter, t: Fighter) {
    const occ = new Set(this.units.filter(o => !o.dead).map(o => o.pos))
    const prev = new Map<number, number>([[u.pos, -1]]), q = [u.pos]
    for (let i = 0; i < q.length; i++) {
      const p = q[i]
      if (p !== u.pos && hexDist(p, t.pos) <= u.range) {
        let s = p; while (prev.get(s) !== u.pos) s = prev.get(s)!
        u.pos = s; u.moving = MOVE_TIME; return
      }
      for (const n of NEIGH[p].slice().sort((a, b) => hexDist(a, t.pos) - hexDist(b, t.pos))) if (!prev.has(n) && !occ.has(n)) { prev.set(n, p); q.push(n) }
    }
    u.moving = .2
  }

  private check() {
    const a = this.units.some(u => !u.dead && u.side === 0), b = this.units.some(u => !u.dead && u.side === 1)
    if (a && b && this.time < TIME_LIMIT) return
    this.over = true
    this.winner = a === b ? null : a ? 0 : 1
  }

  tick() {
    if (this.over) return
    this.fx = []
    this.time += DT
    // L'ordre alterne pour qu'aucun camp ne soit avantagé.
    const order = this.rng.shuffle(this.units.filter(u => !u.dead))
    for (const u of order) {
      if (u.dead) continue
      if (u.regen) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * u.regen * DT)
      if (u.frenzyT > 0) { u.frenzyT -= DT; if (u.frenzyT <= 0) u.frenzy = 0 }
      if (u.stun > 0) { u.stun -= DT; continue }
      u.cd -= DT
      if (u.moving > 0) { u.moving -= DT; if (u.moving > 1e-6) continue }
      let t = this.units[u.target]
      if (!t || t.dead || hexDist(u.pos, t.pos) > u.range) t = this.nearest(u)[0]
      if (!t) break
      u.target = t.key
      if (hexDist(u.pos, t.pos) > u.range) { this.step(u, t); continue }
      if (u.mana >= u.maxMana) { this.cast(u, t); u.cd = Math.max(u.cd, .4); continue }
      if (u.cd <= 0) {
        const crit = this.rng.next() < u.crit
        this.hurt(u, t, u.ad * (crit ? 1.6 : 1), 'ad')
        if (u.salt) this.hurt(u, t, t.maxHp * u.salt, 'brut')
        u.mana = Math.min(u.maxMana, u.mana + 10); u.attacks++
        u.cd = 1 / Math.min(4, u.as * (1 + u.frenzy))
        this.fx.push({ t: 'hit', from: u.key, to: t.key, v: 0, ranged: u.range > 1 })
      }
    }
    this.check()
  }

  run() { while (!this.over) this.tick(); return this }
  survivors(side: 0 | 1) { return this.units.filter(u => !u.dead && u.side === side) }
}
