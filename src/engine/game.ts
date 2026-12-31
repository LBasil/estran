// Partie complète : économie, boutique, mues, appariements, vies.
import { BENCH, BY_ID, CREATURES, DIFFICULTIES, MAX_LEVEL, mergeNeed, ODDS, POOL_SIZE, SHOP, START_HP, XP_NEEDED, type Cost, type Difficulty, type Star } from './data'
import { Combat, type Placed } from './combat'
import { Rng } from './rng'
import { aiTurn, type Style } from './ai'

export interface Unit { uid: number; id: string; star: Star; /** case du plateau, ou null si sur le banc */ cell: number | null; bench: number }
export interface Player {
  i: number; name: string; style: Style | null; hp: number; gold: number; level: number; xp: number
  streak: number; units: Unit[]; shop: (string | null)[]; locked: boolean; place: number; last: 'win' | 'loss' | 'draw' | null
}
export interface Income { base: number; interest: number; streak: number }
export interface Match { a: number; b: number; ghost: boolean; seed: number }
export interface Snapshot { v: 1; round: number; nextUid: number; rng: number; pool: Record<string, number>; players: Player[]; difficulty?: Difficulty }

const AIS: [string, Style][] = [
  ['Maëlle', 'fidele'], ['Gaspard', 'econome'], ['Ondine', 'presse'], ['Corentin', 'chercheur'],
  ['Azilis', 'fidele'], ['Tanguy', 'econome'], ['Nolwenn', 'presse'],
]
export const interest = (g: number) => Math.min(5, Math.floor(g / 10))
export const streakGold = (s: number) => { const n = Math.abs(s); return n >= 5 ? 3 : n >= 4 ? 2 : n >= 2 ? 1 : 0 }
/** Nombre d'exemplaires de base que contient une forme. */
export const copiesFor = (id: string, star: number) => { let n = 1; for (let s = 1; s < star; s++) n *= mergeNeed(BY_ID[id].cost, s); return n }
export const copies = (u: Unit) => copiesFor(u.id, u.star)
export const sellPrice = (u: Unit) => { const c = BY_ID[u.id].cost; return u.star === 1 ? c : Math.max(1, c * copies(u) - 1) }

export class Game {
  round = 1
  players: Player[] = []
  pool: Record<string, number> = {}
  rng: Rng
  nextUid = 1

  constructor(seed: number, allAi = false, public difficulty: Difficulty = 'normal') {
    this.rng = new Rng(seed)
    for (const d of CREATURES) this.pool[d.id] = POOL_SIZE[d.cost]
    const mk = (i: number, name: string, style: Style | null): Player =>
      ({ i, name, style, hp: START_HP, gold: 5, level: 2, xp: 0, streak: 0, units: [], shop: [], locked: false, place: 0, last: null })
    this.players = [mk(0, 'Toi', allAi ? 'fidele' : null), ...AIS.map(([n, s], k) => mk(k + 1, n, s))]
    const starters = CREATURES.filter(d => d.cost === 1)
    for (const p of this.players) {
      const d = starters[this.rng.int(starters.length)]
      this.pool[d.id]--
      p.units.push({ uid: this.nextUid++, id: d.id, star: 1, cell: d.range > 1 ? 24 : 3, bench: -1 })
      this.fillShop(p)
    }
  }

  get alive() { return this.players.filter(p => p.hp > 0) }
  get finished() { return this.alive.length <= 1 }

  // ---- Boutique ----
  private draw(level: number): string {
    const odds = ODDS[level]
    let r = this.rng.next() * 100, cost = 1
    for (let k = 0; k < 5; k++) { if (r < odds[k]) { cost = k + 1; break } r -= odds[k] }
    for (const co of [cost, 1, 2, 3, 4, 5]) {
      const list = CREATURES.filter(d => d.cost === (co as Cost) && this.pool[d.id] > 0)
      const total = list.reduce((s, d) => s + this.pool[d.id], 0)
      if (!total) continue
      let x = this.rng.int(total)
      for (const d of list) { if (x < this.pool[d.id]) { this.pool[d.id]--; return d.id } x -= this.pool[d.id] }
    }
    return CREATURES[0].id
  }
  /** Exemplaires encore à tirer. Ceux de la boutique affichée y retournent à la relance. */
  available(p: Player, id: string) { return this.pool[id] + p.shop.filter(s => s === id).length }
  /** Chance de voir au moins un exemplaire dans une nouvelle boutique, au niveau donné. */
  shopChance(p: Player, id: string, level = p.level) {
    const cost = BY_ID[id].cost
    const total = CREATURES.filter(d => d.cost === cost).reduce((n, d) => n + this.available(p, d.id), 0)
    const one = total ? ODDS[level][cost - 1] / 100 * this.available(p, id) / total : 0
    return 1 - Math.pow(1 - one, SHOP)
  }
  fillShop(p: Player) {
    for (const s of p.shop) if (s) this.pool[s]++
    p.shop = Array.from({ length: SHOP }, () => this.draw(p.level))
  }
  reroll(p: Player) { if (p.gold < 2) return false; p.gold -= 2; p.locked = false; this.fillShop(p); return true }

  freeBench(p: Player) { for (let b = 0; b < BENCH; b++) if (!p.units.some(u => u.cell === null && u.bench === b)) return b; return -1 }
  canBuy(p: Player, k: number) {
    const id = p.shop[k]
    if (!id || p.gold < BY_ID[id].cost) return false
    return this.freeBench(p) >= 0 || p.units.filter(u => u.id === id && u.star === 1).length >= 2
  }
  buy(p: Player, k: number): Unit | null {
    if (!this.canBuy(p, k)) return null
    const id = p.shop[k]!
    p.gold -= BY_ID[id].cost; p.shop[k] = null
    const u: Unit = { uid: this.nextUid++, id, star: 1, cell: null, bench: this.freeBench(p) }
    p.units.push(u)
    return this.merge(p, u)
  }
  /** Trois copies de même mue fusionnent, en cascade. */
  private merge(p: Player, u: Unit): Unit {
    if (u.star === 3) return u
    const same = p.units.filter(o => o.id === u.id && o.star === u.star)
    const need = mergeNeed(BY_ID[u.id].cost, u.star)
    if (same.length < need) return u
    const keep = same.find(o => o.cell !== null) ?? same[0]
    p.units = p.units.filter(o => o === keep || !same.includes(o))
    keep.star = (keep.star + 1) as Star
    return this.merge(p, keep)
  }
  sell(p: Player, u: Unit) {
    p.gold += sellPrice(u); this.pool[u.id] += copies(u)
    p.units = p.units.filter(o => o !== u)
  }

  // ---- Niveaux ----
  addXp(p: Player, n: number) {
    if (p.level >= MAX_LEVEL) return
    p.xp += n
    while (p.level < MAX_LEVEL && p.xp >= XP_NEEDED[p.level]) { p.xp -= XP_NEEDED[p.level]; p.level++ }
    if (p.level >= MAX_LEVEL) p.xp = 0
  }
  buyXp(p: Player) { if (p.gold < 4 || p.level >= MAX_LEVEL) return false; p.gold -= 4; this.addXp(p, 4); return true }

  // ---- Placement ----
  board(p: Player) { return p.units.filter(u => u.cell !== null) }
  move(p: Player, u: Unit, to: { cell: number } | { bench: number }): boolean {
    const isCell = 'cell' in to
    const other = p.units.find(o => o !== u && (isCell ? o.cell === to.cell : o.cell === null && o.bench === to.bench))
    if (isCell && u.cell === null && !other && this.board(p).length >= p.level) return false
    const from = { cell: u.cell, bench: u.bench }
    if (isCell) { u.cell = to.cell; u.bench = -1 } else { u.cell = null; u.bench = to.bench }
    if (other) { other.cell = from.cell; other.bench = from.bench }
    return true
  }
  /** Complète le plateau avec le banc, les coûts les plus forts d'abord. */
  autoFill(p: Player) {
    const bench = p.units.filter(u => u.cell === null).sort((a, b) => BY_ID[b.id].cost * copies(b) - BY_ID[a.id].cost * copies(a))
    for (const u of bench) {
      if (this.board(p).length >= p.level) break
      const front = BY_ID[u.id].range === 1
      const rows = front ? [0, 1, 2, 3] : [3, 2, 1, 0]
      const cell = rows.flatMap(r => [3, 2, 4, 1, 5, 0, 6].map(c => r * 7 + c)).find(c => !p.units.some(o => o.cell === c))
      if (cell !== undefined) { u.cell = cell; u.bench = -1 }
    }
  }
  placed(p: Player): Placed[] { return this.board(p).map(u => ({ id: u.id, star: u.star, cell: u.cell! })) }

  // ---- Manche ----
  runAis() { for (const p of this.alive) if (p.style) aiTurn(this, p) }

  pairings(): Match[] {
    const ids = this.rng.shuffle(this.alive.map(p => p.i)), out: Match[] = []
    // Le joueur 0 est toujours « a » : son camp s'affiche en bas.
    const z = ids.indexOf(0); if (z > 0) { ids.splice(z, 1); ids.unshift(0) }
    for (let k = 0; k + 1 < ids.length; k += 2) out.push({ a: ids[k], b: ids[k + 1], ghost: false, seed: this.rng.int(2 ** 31) })
    if (ids.length % 2) out.push({ a: ids[ids.length - 1], b: ids[this.rng.int(ids.length - 1)], ghost: true, seed: this.rng.int(2 ** 31) })
    return out
  }
  combat(m: Match) { return new Combat(this.placed(this.players[m.a]), this.placed(this.players[m.b]), m.seed) }

  damage(c: Combat, winner: 0 | 1) {
    // Les premières manches coûtent peu, pour laisser le temps d'épargner.
    return 1 + Math.max(0, Math.floor((this.round - 3) / 2)) + c.survivors(winner).reduce((s, u) => s + u.star, 0)
  }
  /** Applique les résultats, puis verse les revenus et ouvre la manche suivante. */
  resolve(results: { m: Match; c: Combat }[]): Income {
    const before = this.alive
    const set = (p: Player, r: 'win' | 'loss' | 'draw', dmg: number) => {
      if (p.i === 0) dmg = Math.ceil(dmg * DIFFICULTIES[this.difficulty].damage)
      p.last = r; p.hp = Math.max(0, p.hp - dmg)
      if (r === 'win') { p.streak = p.streak > 0 ? p.streak + 1 : 1; p.gold++ }
      else if (r === 'loss') p.streak = p.streak < 0 ? p.streak - 1 : -1
      else p.streak = 0
    }
    for (const { m, c } of results) {
      const a = this.players[m.a], b = this.players[m.b]
      if (c.winner === null) { set(a, 'draw', 2); if (!m.ghost) set(b, 'draw', 2) }
      else {
        const d = this.damage(c, c.winner)
        set(a, c.winner === 0 ? 'win' : 'loss', c.winner === 0 ? 0 : d)
        if (!m.ghost) set(b, c.winner === 1 ? 'win' : 'loss', c.winner === 1 ? 0 : d)
      }
    }
    // Il reste toujours un vainqueur, même en cas d'élimination simultanée.
    if (!this.alive.length) before.sort((a, b) => b.gold + b.level * 10 - a.gold - a.level * 10)[0].hp = 1
    const out = before.filter(p => p.hp <= 0)
    for (const p of out) {
      p.place = this.alive.length + 1
      for (const u of p.units) this.pool[u.id] += copies(u)
      for (const s of p.shop) if (s) this.pool[s]++
      p.units = []; p.shop = []
    }
    if (this.finished) this.alive[0].place = 1
    this.round++
    let mine: Income = { base: 0, interest: 0, streak: 0 }
    for (const p of this.alive) {
      const inc = { base: Math.min(5, this.round + 1), interest: interest(p.gold), streak: streakGold(p.streak) }
      p.gold += inc.base + inc.interest + inc.streak
      this.addXp(p, 2)
      if (p.locked) p.locked = false; else this.fillShop(p)
      if (p.i === 0) mine = inc
    }
    return mine
  }

  save(): Snapshot { return { v: 1, round: this.round, nextUid: this.nextUid, rng: this.rng.s, pool: this.pool, players: this.players, difficulty: this.difficulty } }
  static load(s: Snapshot) {
    const g = new Game(1, false, s.difficulty)
    g.round = s.round; g.nextUid = s.nextUid; g.rng.s = s.rng; g.pool = s.pool; g.players = s.players
    return g
  }
}
