import { describe, expect, it } from 'vitest'
import { Game, copies, interest } from '../src/engine/game'
import { Combat, hexDist } from '../src/engine/combat'
import { CREATURES, POOL_SIZE } from '../src/engine/data'

const give = (g: Game, id: string) => { const p = g.players[0]; p.gold = 99; g.pool[id]--; if (p.shop[0]) g.pool[p.shop[0]]++; p.shop[0] = id; return g.buy(p, 0) }

describe('mues', () => {
  it('fusionne 3 copies, puis 9 en cascade', () => {
    const g = new Game(1); g.sell(g.players[0], g.players[0].units[0])
    for (let k = 0; k < 9; k++) give(g, 'pincou')
    expect(g.players[0].units).toHaveLength(1)
    expect(g.players[0].units[0].star).toBe(3)
  })
  it('permet d’acheter la 3e copie avec un banc plein', () => {
    const g = new Game(1), p = g.players[0]; g.sell(p, p.units[0])
    for (const id of ['pincou', 'pincou', ...CREATURES.filter(c => c.id !== 'pincou').slice(0, 6).map(c => c.id)]) give(g, id)
    expect(g.freeBench(p)).toBe(-1)
    expect(give(g, 'pincou')?.star).toBe(2)
    expect(p.units.every(u => u.bench >= 0)).toBe(true)
  })
})
describe('placement', () => {
  it('respecte la limite de niveau et échange deux unités', () => {
    const g = new Game(1), p = g.players[0]
    give(g, 'pincou'); give(g, 'gelino'); give(g, 'piafel')
    const [a, b, c] = p.units
    expect(g.move(p, b, { cell: 0 })).toBe(true)
    expect(g.move(p, c, { cell: 1 })).toBe(false)
    expect(g.move(p, c, { cell: 0 })).toBe(true)
    expect(b.cell).toBe(null); expect(b.bench).toBeGreaterThanOrEqual(0); expect(a.cell).not.toBe(null)
  })
})
describe('combat', () => {
  it('est déterministe', () => {
    const t = [{ id: 'pincou', star: 1 as const, cell: 3 }, { id: 'piafel', star: 2 as const, cell: 24 }]
    const r = () => { const c = new Combat(t, t, 42).run(); return [c.winner, c.time, c.units.map(u => u.hp)] }
    expect(r()).toEqual(r())
  })
  it('gère un camp vide', () => {
    expect(new Combat([], [{ id: 'pincou', star: 1, cell: 0 }], 1).run().winner).toBe(1)
    expect(new Combat([], [], 1).run().winner).toBe(null)
  })
  it('mesure les distances hexagonales', () => { expect(hexDist(0, 1)).toBe(1); expect(hexDist(0, 7)).toBe(1); expect(hexDist(0, 14)).toBe(2) })
})
describe('partie', () => {
  it('va au bout, avec des places uniques et une réserve jamais perdue', () => {
    for (let s = 1; s <= 25; s++) {
      const g = new Game(s, true)
      while (!g.finished) {
        g.runAis()
        for (const p of g.alive) {
          expect(g.board(p).length).toBeLessThanOrEqual(p.level); expect(p.gold).toBeGreaterThanOrEqual(0)
          const spots = p.units.map(u => u.cell ?? `b${u.bench}`); expect(new Set(spots).size).toBe(spots.length)
        }
        for (const d of CREATURES) {
          const out = g.players.reduce((n, p) => n + p.units.filter(u => u.id === d.id).reduce((x, u) => x + copies(u), 0) + p.shop.filter(x => x === d.id).length, 0)
          expect(g.pool[d.id] + out).toBe(POOL_SIZE[d.cost])
        }
        g.resolve(g.pairings().map(m => ({ m, c: g.combat(m).run() })))
        expect(g.round).toBeLessThan(80)
      }
      expect(g.alive[0].place).toBe(1)
    }
  })
  it('se sauvegarde et se recharge', () => {
    const g = new Game(5), h = Game.load(JSON.parse(JSON.stringify(g.save())))
    g.runAis(); h.runAis(); expect(h.save()).toEqual(g.save())
  })
  it('plafonne les intérêts', () => { expect(interest(9)).toBe(0); expect(interest(99)).toBe(5) })
})
describe('fiche', () => {
  it('une créature seule n’a aucun bonus de synergie', () => {
    for (const d of CREATURES) {
      const f = new Combat([{ id: d.id, star: 1, cell: 0 }], [], 1).units[0]
      expect([f.maxHp, f.ad, f.as, f.armor, f.crit]).toEqual([d.hp, d.ad, d.as, d.armor, 0])
    }
  })
})
describe('troisième forme', () => {
  it('demande 9 copies à 1 perle et 6 au-delà', () => {
    for (const [id, n] of [['pincou', 9], ['encrelet', 6], ['baleor', 6]] as const) {
      const g = new Game(3), p = g.players[0]; g.sell(p, p.units[0])
      for (let k = 0; k < n; k++) give(g, id)
      expect(p.units).toHaveLength(1); expect(p.units[0].star).toBe(3); expect(copies(p.units[0])).toBe(n)
    }
  })
})
describe('difficulté', () => {
  it('se sauvegarde, et une ancienne partie passe en normal', () => {
    const g = new Game(4, false, 'tranquille'), s = JSON.parse(JSON.stringify(g.save()))
    expect(Game.load(s).difficulty).toBe('tranquille')
    delete s.difficulty; expect(Game.load(s).difficulty).toBe('normal')
  })
})
describe('chances en boutique', () => {
  it('annonce ce que la boutique tire vraiment', () => {
    const g = new Game(9), p = g.players[0]; p.level = 6
    const want = g.shopChance(p, 'encrelet'); let hit = 0; const N = 20000
    for (let k = 0; k < N; k++) { g.fillShop(p); if (p.shop.includes('encrelet')) hit++ }
    expect(Math.abs(hit / N - want)).toBeLessThan(.015)
    expect(g.shopChance(p, 'baleor', 2)).toBe(0)
  })
})
