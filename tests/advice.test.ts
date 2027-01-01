import { expect, it } from 'vitest'
import { Game } from '../src/engine/game'
import { advise } from '../src/engine/advice'

/** Suit les conseils à la lettre, comme un joueur débutant. */
export function follow(g: Game) {
  const p = g.players[0]
  for (let k = 0; k < 150; k++) {
    const a = advise(g, p)
    if (a.do === 'fight') return k
    if (a.do === 'buy') expect(g.buy(p, a.slot)).not.toBeNull()
    else if (a.do === 'sell') g.sell(p, a.unit)
    else if (a.do === 'level') expect(g.buyXp(p)).toBe(true)
    else if (a.do === 'roll') expect(g.reroll(p)).toBe(true)
    else expect(g.move(p, a.unit, { cell: a.cell })).toBe(true)
  }
  throw new Error('les conseils tournent en rond')
}
it('donne des conseils jouables qui battent la moyenne en Normal', () => {
  let sum = 0; const N = 60
  for (let s = 0; s < N; s++) {
    const g = new Game(s * 17 + 3, false, 'normal')
    while (!g.finished && g.players[0].hp > 0) { follow(g); g.runAis(); g.resolve(g.pairings().map(m => ({ m, c: g.combat(m).run() }))) }
    sum += g.players[0].place
  }
  expect(sum / N).toBeLessThan(4.5)
}, 60000)
it('conseille de vendre les exemplaires devenus inutiles', () => {
  const g = new Game(2), p = g.players[0]; p.level = 1; p.gold = 0; p.shop = [null, null, null, null, null]
  p.units = [{ uid: 1, id: 'pincou', star: 3, cell: 3, bench: -1 }, { uid: 2, id: 'pincou', star: 1, cell: null, bench: 0 }]
  const a = advise(g, p)
  expect(a.do).toBe('sell'); expect(a.do === 'sell' && a.unit.uid).toBe(2)
})
it('conseille d’avancer un Tank et de reculer un Tireur', () => {
  const g = new Game(2), p = g.players[0]; p.level = 2; p.gold = 0; p.shop = [null, null, null, null, null]
  p.units = [{ uid: 1, id: 'bernik', star: 1, cell: 24, bench: -1 }, { uid: 2, id: 'piafel', star: 1, cell: 3, bench: -1 }]
  for (let k = 0; k < 2; k++) { const a = advise(g, p); if (a.do !== 'move') throw new Error(a.text); g.move(p, a.unit, { cell: a.cell }) }
  expect(p.units[0].cell! < 7).toBe(true); expect(p.units[1].cell! >= 21).toBe(true); expect(advise(g, p).do).toBe('fight')
})
