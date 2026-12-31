import { expect, it } from 'vitest'
import { Game } from '../src/engine/game'
import { advise } from '../src/engine/advice'
import { arrange } from '../src/engine/ai'

/** Suit les conseils à la lettre, comme un joueur débutant. */
export function follow(g: Game) {
  const p = g.players[0]
  for (let k = 0; k < 150; k++) {
    const a = advise(g, p)
    if (a.do === 'fight') { arrange(p, 1.2); return k }
    if (a.do === 'buy') expect(g.buy(p, a.slot)).not.toBeNull()
    else if (a.do === 'sell') g.sell(p, a.unit)
    else if (a.do === 'level') expect(g.buyXp(p)).toBe(true)
    else if (a.do === 'roll') expect(g.reroll(p)).toBe(true)
    else if (a.out) expect(g.move(p, a.unit, { cell: a.out.cell! })).toBe(true)
    else { const cell = Array.from({ length: 28 }, (_, i) => i).find(i => !p.units.some(u => u.cell === i))!; expect(g.move(p, a.unit, { cell })).toBe(true) }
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
