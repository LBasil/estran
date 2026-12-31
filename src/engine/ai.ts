// Quatre styles d'IA. Elles jouent avec les mêmes règles et le même or que le joueur.
import { BY_ID, DIFFICULTIES, MAX_LEVEL, TRAITS, type TraitId } from './data'
import { traitCounts, traitLevel } from './combat'
import { copies, copiesFor, type Game, type Player, type Unit } from './game'

/** fidele : suit ses synergies · econome : garde ses intérêts · presse : monte de niveau · chercheur : relance pour ses mues */
export type Style = 'fidele' | 'econome' | 'presse' | 'chercheur'

const value = (u: Unit) => (BY_ID[u.id].cost + 2) * Math.pow(2.1, u.star - 1)

function synergy(units: { id: string }[]) {
  const n = traitCounts(units)
  return (Object.keys(n) as TraitId[]).reduce((s, t) => s + traitLevel(t, n[t]) * 3 + (n[t] / TRAITS[t].steps[0]) * .4, 0)
}

export function bestBoard(units: Unit[], size: number, love: number) {
  const chosen: Unit[] = [], rest = [...units]
  while (chosen.length < size && rest.length) {
    const base = synergy(chosen)
    let k = 0, best = -Infinity
    rest.forEach((u, i) => {
      const s = value(u) * (chosen.some(c => c.id === u.id) ? .75 : 1) + (synergy([...chosen, u]) - base) * love
      if (s > best) { best = s; k = i }
    })
    chosen.push(...rest.splice(k, 1))
  }
  return chosen
}

export function wants(p: Player, id: string, love: number) {
  const own = p.units.filter(u => u.id === id).reduce((s, u) => s + copies(u), 0)
  if (own >= copiesFor(id, 3)) return -1
  const n = traitCounts(p.units)
  const fit = BY_ID[id].traits.reduce((s, t) => s + Math.min(3, n[t] ?? 0), 0)
  return own * 3 + fit * love + BY_ID[id].cost * .8 + (p.units.length < p.level + 1 ? 5 : 0)
}

export function aiTurn(g: Game, p: Player) {
  const st = p.style!
  // Le joueur 0 n'est piloté par une IA qu'en simulation : il sert alors de repère, sans handicap.
  const h = DIFFICULTIES[p.i === 0 ? 'coriace' : g.difficulty]
  const love = st === 'fidele' ? 1.6 : 1
  const danger = p.hp < 35
  const late = g.round > 14
  const reserve = danger || late ? 0 : st === 'econome' ? Math.min(50, g.round * 5) : st === 'chercheur' ? Math.min(20, g.round * 2) : Math.min(30, g.round * 2.5)

  const shopping = () => {
    const order = p.shop.map((id, k) => ({ k, s: id ? wants(p, id, love) : -1 })).filter(x => x.s >= 4).sort((a, b) => b.s - a.s)
    for (const { k, s } of order) {
      const id = p.shop[k]; if (!id) continue
      if (h.miss && g.rng.next() < h.miss) continue
      const pair = p.units.filter(u => u.id === id && u.star === 1).length >= 2
      if (p.gold - BY_ID[id].cost < reserve && !pair && s < 9 && p.units.length > p.level) continue
      if (g.freeBench(p) < 0 && !pair) {
        const keep = new Set(bestBoard(p.units, p.level, love))
        const junk = p.units.filter(u => !keep.has(u)).sort((a, b) => wants(p, a.id, love) + value(a) - wants(p, b.id, love) - value(b))[0]
        if (!junk || junk.star > 1 || wants(p, junk.id, love) >= s + 3) continue
        g.sell(p, junk)
      }
      g.buy(p, k)
    }
  }

  shopping()
  const goal = Math.min(MAX_LEVEL, 2 - (g.round > 3 ? h.level : 0) + Math.floor(g.round / (st === 'presse' ? 2 : st === 'chercheur' ? 3.2 : 2.5)))
  while (p.level < goal && p.gold - 4 >= reserve && g.buyXp(p));
  let rolls = st === 'chercheur' ? 6 : danger ? 12 : late ? 8 : 2
  rolls = Math.round(rolls * h.rolls)
  while (rolls-- > 0 && p.gold - 2 >= reserve + 2 && g.reroll(p)) shopping()
  if (late) while (p.level < MAX_LEVEL && p.gold >= 24 && g.buyXp(p));
  arrange(p, love)
}

export function arrange(p: Player, love = 1) {
  const team = bestBoard(p.units, p.level, love)
  const used = new Set<number>()
  let b = 0
  for (const u of p.units) { u.cell = null; u.bench = -1 }
  const weight = (u: Unit) => BY_ID[u.id].hp + BY_ID[u.id].armor * 5
  const put = (u: Unit, cells: number[]) => { const c = cells.find(x => !used.has(x)); if (c !== undefined) { used.add(c); u.cell = c } }
  const row = (r: number, order: number[]) => order.map(x => r * 7 + x)
  // Décale la formation d'un joueur et d'une manche à l'autre.
  const mid = p.i % 2 ? [3, 4, 2, 5, 1, 6, 0] : [3, 2, 4, 1, 5, 0, 6]
  const side = p.i % 2 ? [0, 1, 2, 3, 4, 5, 6] : [6, 5, 4, 3, 2, 1, 0]
  for (const u of [...team].sort((a, b) => weight(b) - weight(a))) {
    const d = BY_ID[u.id]
    if (d.range >= 4) put(u, [...row(3, side), ...row(2, side)])
    else if (d.range > 1) put(u, [...row(2, mid), ...row(3, mid)])
    else if (d.traits.includes('rempart')) put(u, [...row(0, mid), ...row(1, mid)])
    else put(u, [...row(0, mid), ...row(1, mid)])
  }
  for (const u of p.units) if (u.cell === null) u.bench = b++
}
