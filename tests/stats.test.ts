import { expect, it } from 'vitest'
import { Combat } from '../src/engine/combat'
import { Game } from '../src/engine/game'
import { advise } from '../src/engine/advice'
import { byComp, byCreature, byTrait, logRound, overall, summary, type GameLog } from '../src/engine/stats'

const team = [{ id: 'pincou', star: 1 as const, cell: 3 }, { id: 'pincou', star: 1 as const, cell: 4 }, { id: 'crevix', star: 2 as const, cell: 2 }]
const round = (r: number, res: 'win' | 'loss') => logRound(new Combat(team, [{ id: 'gelino', star: 1, cell: 24 }, { id: 'piafel', star: 1, cell: 25 }], r).run(), { r, foe: 'X', res, lost: res === 'loss' ? 5 : 0 })
it('compte dégâts, K.-O. et synergies', () => {
  const x = round(1, 'win')
  expect(x.dealt).toBeGreaterThan(0); expect(Math.abs(x.dealt - x.units.reduce((s, u) => s + u.dealt, 0))).toBeLessThanOrEqual(3)
  expect(x.units.reduce((s, u) => s + u.kills, 0)).toBe(2); expect(x.traits.map(t => t.id)).toEqual(['pince'])
})
it('agrège parties, créatures et compositions', () => {
  const rounds = [round(1, 'win'), round(2, 'win'), round(3, 'loss')], g = (place: number | null, end: number): GameLog => ({ start: 0, end, place, level: 4, last: 3, difficulty: 'normal', rounds })
  const games = [g(1, 1), g(5, 2), g(null, 3)]
  expect(summary(rounds)).toMatchObject({ fights: 3, wins: 2, bestStreak: 2, lost: 5 })
  expect(byCreature(rounds).find(c => c.id === 'pincou')).toMatchObject({ fights: 3, wins: 2 })
  expect(byTrait(rounds)[0]).toMatchObject({ id: 'pince', fights: 3, wins: 2 })
  expect(byComp(games)[0]).toMatchObject({ games: 2, first: 1, top4: 1, fights: 6, wins: 4 })
  expect(overall(games)).toMatchObject({ games: 2, dropped: 1, place: 3, first: 1 })
})
it('ne conseille jamais d’échanger deux créatures identiques', () => {
  for (let s = 0; s < 40; s++) {
    const g = new Game(s), p = g.players[0]; p.level = 1; p.gold = 0
    const [u] = p.units; u.star = 2; p.units.unshift({ uid: 999, id: u.id, star: 2, cell: null, bench: 0 })
    expect(advise(g, p).do).not.toBe('place')
  }
})
