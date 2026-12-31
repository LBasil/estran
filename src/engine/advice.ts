// Conseil de jeu : une seule action à la fois, la plus utile maintenant. Ne lit que ce que le joueur peut voir.
import { BY_ID, MAX_LEVEL, XP_NEEDED, mergeNeed } from './data'
import { bestBoard, wants } from './ai'
import { interest, type Game, type Player, type Unit } from './game'

export type Advice = { text: string } & (
  | { do: 'place'; unit: Unit; out: Unit | null }
  | { do: 'buy'; slot: number }
  | { do: 'sell'; unit: Unit }
  | { do: 'level' | 'roll' | 'fight' })

const name = (u: { id: string; star?: number }) => BY_ID[u.id].names[(u.star ?? 1) - 1]
const pearls = (n: number) => `${n} perle${n > 1 ? 's' : ''}`
/** Niveau conseillé à chaque manche, calqué sur le rythme des IA. */
export const paceLevel = (round: number) => Math.min(MAX_LEVEL, 2 + Math.floor(round / 2.5))

export function advise(g: Game, p: Player): Advice {
  const board = g.board(p), bench = p.units.filter(u => u.cell === null)
  const danger = p.hp < 35, late = paceLevel(g.round) - p.level
  const reserve = danger ? 0 : g.round >= 10 ? 20 : g.round >= 5 ? 10 : 0

  // 1. Une carte qui déclenche une mue passe avant tout.
  const ones = (id: string) => p.units.filter(u => u.id === id && u.star === 1).length
  const shop = p.shop.map((id, slot) => ({ id, slot })).filter((x): x is { id: string; slot: number } => !!x.id && g.canBuy(p, x.slot))
  const merge = shop.find(x => ones(x.id) >= mergeNeed(BY_ID[x.id].cost, 1) - 1)
  if (merge) return { do: 'buy', slot: merge.slot, text: `Achète ${name(merge)} : tu as déjà les deux autres, c’est une mue.` }

  // 2. Le meilleur plateau possible avec ce qu'on a.
  const best = bestBoard(p.units, p.level, 1.2)
  // Deux exemplaires identiques se valent : on ne conseille jamais de les échanger.
  const outs = board.filter(u => !best.includes(u))
  const inn = best.filter(u => u.cell === null).find(u => { const k = outs.findIndex(o => o.id === u.id && o.star === u.star); if (k < 0) return true; outs.splice(k, 1); return false })
  if (inn && (board.length < p.level || outs.length)) {
    const out = board.length >= p.level ? outs[0] ?? null : null
    return { do: 'place', unit: inn, out, text: out ? `Mets ${name(inn)} à la place de ${name(out)} : ton équipe sera plus forte.` : `Place ${name(inn)} : il te reste une place sur le plateau.` }
  }
  // 3. Remplir le plateau.
  const rated = shop.map(x => ({ ...x, s: wants(p, x.id, 1.2) })).sort((a, b) => b.s - a.s)
  if (p.units.length < p.level && rated[0]) return { do: 'buy', slot: rated[0].slot, text: `Achète ${name(rated[0])} : il te faut du monde sur le plateau.` }

  // 4. Monter de niveau, si on est en retard ou tout près du but.
  if (p.level < MAX_LEVEL) {
    const need = XP_NEEDED[p.level] - p.xp, cost = Math.ceil(need / 4) * 4, keep = late >= 2 ? Math.min(reserve, 10) : reserve
    if (late >= 1 && p.gold - cost >= keep) return { do: 'level', text: `Monte au niveau ${p.level + 1} (${pearls(cost)}) : à la manche ${g.round}, une créature de plus fait la différence.` }
    if (late >= 0 && need <= 4 && bench.length && p.gold - 4 >= reserve) return { do: 'level', text: `Monte au niveau ${p.level + 1} : il ne te manque que ${need} XP, et ton banc est prêt.` }
  }
  // 5. Compléter une paire ou une synergie, sans casser les intérêts.
  const good = rated.find(x => x.s >= (ones(x.id) ? 5 : 7) && (p.gold - BY_ID[x.id].cost >= reserve || danger))
  if (good && g.freeBench(p) >= 0) return { do: 'buy', slot: good.slot, text: ones(good.id) ? `Achète ${name(good)} : ça te rapproche d’une mue.` : `Achète ${name(good)} : il va bien avec ton équipe.` }
  if (g.freeBench(p) < 0) {
    const junk = bench.filter(u => u.star === 1 && ones(u.id) < 2).sort((a, b) => wants(p, a.id, 1.2) - wants(p, b.id, 1.2))[0]
    if (junk) return { do: 'sell', unit: junk, text: `Vends ${name(junk)} : ton banc est plein, et c’est la créature la moins utile.` }
  }
  // 6. Relancer, quand une mue est proche ou qu'il faut survivre.
  const pairs = new Set(p.units.filter(u => u.star === 1 && ones(u.id) === 2).map(u => u.id)).size
  const top = p.level >= MAX_LEVEL || late <= 0
  if (p.gold - 2 >= reserve + 1 && (danger || (pairs >= 2 && g.round >= 5) || (top && g.round >= 12))) {
    return { do: 'roll', text: danger ? 'Relance : tu es en danger, dépense tout pour te renforcer.' : pairs >= 2 ? `Relance : tu as ${pairs} paires, il ne manque qu’une carte à chacune.` : 'Relance : ton niveau est bon, cherche des mues.' }
  }
  // 7. Sinon, épargner.
  const miss = 10 - p.gold % 10
  const why = p.gold >= 50 ? 'tes intérêts sont au maximum' : interest(p.gold) ? `garde tes ${p.gold} perles, elles t’en rapportent ${interest(p.gold)}` : miss <= 5 ? `encore ${pearls(miss)} et tu touches des intérêts` : 'rien d’utile à acheter pour l’instant'
  return { do: 'fight', text: `Combats : ${why}.` }
}
