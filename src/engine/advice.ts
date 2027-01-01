// Conseil de jeu : une seule action à la fois, la plus utile maintenant. Ne lit que ce que le joueur peut voir.
import { BY_ID, COLS, MAX_LEVEL, XP_NEEDED, mergeNeed, type Role } from './data'
import { bestBoard, wants } from './ai'
import { traitCounts, traitLevel } from './combat'
import { interest, sellPrice, type Game, type Player, type Unit } from './game'

export type Advice = { text: string } & (
  | { do: 'place'; unit: Unit; out: Unit | null; cell: number }
  | { do: 'move'; unit: Unit; cell: number }
  | { do: 'buy'; slot: number }
  | { do: 'sell'; unit: Unit }
  | { do: 'level' | 'roll' | 'fight' })

const name = (u: { id: string; star?: number }) => BY_ID[u.id].names[(u.star ?? 1) - 1]
const pearls = (n: number) => `${n} perle${n > 1 ? 's' : ''}`
/** Niveau conseillé à chaque manche, calqué sur le rythme des IA. */
export const paceLevel = (round: number) => Math.min(MAX_LEVEL, 2 + Math.floor(round / 2.5))

/** Rangées préférées par rôle (0 = front) et ordre des colonnes. */
const SPOT: Record<Role, { rows: number[]; cols: number[] }> = {
  tank: { rows: [0, 1], cols: [3, 2, 4, 1, 5, 0, 6] }, melee: { rows: [0, 1], cols: [2, 4, 1, 5, 3, 0, 6] }, rodeur: { rows: [0, 1], cols: [1, 5, 0, 6, 2, 4, 3] },
  mage: { rows: [2, 3], cols: [3, 2, 4, 1, 5, 0, 6] }, tir: { rows: [3, 2], cols: [6, 5, 4, 3, 2, 1, 0] },
}
export function idealCell(p: Player, u: Unit): number | null {
  const s = SPOT[BY_ID[u.id].role]
  return s.rows.flatMap(r => s.cols.map(c => r * COLS + c)).find(c => !p.units.some(o => o !== u && o.cell === c)) ?? null
}
/** Une seule créature à déplacer, la plus mal placée. null si le placement convient. */
function misplaced(board: Unit[], p: Player): Advice | null {
  const leap = traitLevel('rodeur', traitCounts(board).rodeur) > 0
  const row = (u: Unit) => Math.floor(u.cell! / COLS), role = (u: Unit) => BY_ID[u.id].role
  const go = (u: Unit, text: string): Advice | null => { const cell = idealCell(p, u); return cell === null || cell === u.cell ? null : { do: 'move', unit: u, cell, text } }
  for (const u of board) {
    // Les bondisseurs actifs changent de place au début du combat : leur case compte peu.
    if (leap && BY_ID[u.id].traits.includes('rodeur')) continue
    const far = BY_ID[u.id].range > 1
    if (far && row(u) < 2) { const a = go(u, `Recule ${name(u)} : ${role(u) === 'mage' ? 'ce Mage' : 'ce Tireur'} attaque de loin et tient peu au contact.`); if (a) return a }
    if (!far && row(u) > 1) { const a = go(u, `Avance ${name(u)} : ${role(u) === 'tank' ? 'ce Tank doit encaisser à la place des autres' : 'il se bat au contact et perd du temps à marcher'}.`); if (a) return a }
  }
  // Un Tank derrière des combattants ne protège personne.
  const shy = board.find(u => role(u) === 'tank' && row(u) === 1)
  if (shy && board.some(u => row(u) === 0 && role(u) !== 'tank')) { const a = go(shy, `Mets ${name(shy)} au premier rang : ce Tank protégera mieux ton équipe.`); if (a && a.do === 'move' && a.cell < COLS) return a }
  return null
}

export function advise(g: Game, p: Player): Advice {
  const board = g.board(p), bench = p.units.filter(u => u.cell === null)
  const danger = p.hp < 35, late = paceLevel(g.round) - p.level
  const reserve = danger ? 0 : g.round >= 10 ? 20 : g.round >= 5 ? 10 : 0

  // 1. Une carte qui déclenche une mue passe avant tout.
  const ones = (id: string) => p.units.filter(u => u.id === id && u.star === 1).length
  const shop = p.shop.map((id, slot) => ({ id, slot })).filter((x): x is { id: string; slot: number } => !!x.id && g.canBuy(p, x.slot))
  const merge = shop.find(x => ones(x.id) >= mergeNeed(BY_ID[x.id].cost, 1) - 1)
  if (merge) return { do: 'buy', slot: merge.slot, text: `Achète ${name(merge)} : tu as déjà les deux autres, c’est une mue.` }

  // Banc : ce qui ne sert ni au plateau, ni à une mue, ni aux synergies.
  const keepers = bestBoard(p.units, p.level, 1.2)
  const spare = bench.filter(u => !keepers.includes(u) && !keepers.some(k => k.id === u.id && k.star < 3))
  const fit = (u: Unit) => { const n = traitCounts(p.units.filter(o => o.id !== u.id)); return BY_ID[u.id].traits.reduce((x, t) => x + Math.min(3, n[t] ?? 0), 0) }
  const lone = (u: Unit) => u.star === 1 && ones(u.id) < 2 && !p.units.some(o => o.id === u.id && o.star === 2)
  // En fin de partie, une petite créature seule n'a plus le temps de muer.
  const tooLate = (id: string) => g.round >= 14 && BY_ID[id].cost <= 2
  const junk = p.units.length > p.level + 1 ? spare.filter(u => lone(u) && (fit(u) < 2 || tooLate(u.id))).sort((a, b) => fit(a) - fit(b) || sellPrice(a) - sellPrice(b)) : []
  const sell = (unit: Unit, why: string): Advice => ({ do: 'sell', unit, text: `Vends ${name(unit)} : ${why}` })

  // Une mue est en boutique, mais il manque quelques perles.
  const wish = p.shop.find(id => id && p.gold < BY_ID[id].cost && ones(id) >= mergeNeed(BY_ID[id].cost, 1) - 1)
  if (wish) {
    const from = spare.filter(u => u.id !== wish && lone(u)).sort((a, b) => fit(a) - fit(b))
    if (from.length && p.gold + from.reduce((x, u) => x + sellPrice(u), 0) >= BY_ID[wish].cost) return sell(from[0], `de quoi te payer ${BY_ID[wish].names[0]}, qui déclenche une mue.`)
  }
  // Exemplaires devenus inutiles : forme finale déjà obtenue, ou plus assez de copies disponibles pour muer.
  const maxed = spare.find(u => u.star < 3 && p.units.some(o => o.id === u.id && o.star === 3))
  if (maxed) return sell(maxed, 'tu as déjà sa forme finale, les autres exemplaires ne servent plus.')
  const stuck = junk.find(u => g.available(p, u.id) < mergeNeed(BY_ID[u.id].cost, 1) - ones(u.id))
  if (stuck) return sell(stuck, 'il n’en reste plus assez pour le faire muer.')

  // 2. Le meilleur plateau possible avec ce qu'on a.
  const best = keepers
  // Deux exemplaires identiques se valent : on ne conseille jamais de les échanger.
  const outs = board.filter(u => !best.includes(u))
  const inn = best.filter(u => u.cell === null).find(u => { const k = outs.findIndex(o => o.id === u.id && o.star === u.star); if (k < 0) return true; outs.splice(k, 1); return false })
  if (inn && (board.length < p.level || outs.length)) {
    const out = board.length >= p.level ? outs[0] ?? null : null
    return { do: 'place', unit: inn, out, cell: out ? out.cell! : idealCell(p, inn) ?? 0, text: out ? `Mets ${name(inn)} à la place de ${name(out)} : ton équipe sera plus forte.` : `Place ${name(inn)} : il te reste une place sur le plateau.` }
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
  const good = rated.find(x => (p.units.some(u => u.id === x.id) || !tooLate(x.id)) && x.s >= (ones(x.id) ? 5 : 7) && (p.gold - BY_ID[x.id].cost >= reserve || danger))
  if (good && g.freeBench(p) >= 0) return { do: 'buy', slot: good.slot, text: ones(good.id) ? `Achète ${name(good)} : ça te rapproche d’une mue.` : `Achète ${name(good)} : il va bien avec ton équipe.` }
  if (g.freeBench(p) < 0) {
    const least = junk[0] ?? bench.filter(u => u.star === 1 && ones(u.id) < 2).sort((a, b) => wants(p, a.id, 1.2) - wants(p, b.id, 1.2))[0]
    if (least) return sell(least, 'ton banc est plein, et c’est la créature la moins utile.')
  }
  if (junk.length) {
    if (danger) return sell(junk[0], 'tu es en danger, transforme-la en perles pour relancer.')
    const total = p.gold + junk.reduce((x, u) => x + sellPrice(u), 0)
    if (interest(total) > interest(p.gold)) return sell(junk[0], `${tooLate(junk[0].id) ? 'il est trop tard pour la faire muer' : 'elle ne va pas avec ton équipe'}, et tu passes à ${interest(total)} d’intérêts.`)
  }
  // 6. Relancer, quand une mue est proche ou qu'il faut survivre.
  const pairs = new Set(p.units.filter(u => u.star === 1 && ones(u.id) === 2).map(u => u.id)).size
  const top = p.level >= MAX_LEVEL || late <= 0
  if (p.gold - 2 >= reserve + 1 && (danger || (pairs >= 2 && g.round >= 5) || (top && g.round >= 12))) {
    return { do: 'roll', text: danger ? 'Relance : tu es en danger, dépense tout pour te renforcer.' : pairs >= 2 ? `Relance : tu as ${pairs} paires, il ne manque qu’une carte à chacune.` : 'Relance : ton niveau est bon, cherche des mues.' }
  }
  // 7. Le placement, juste avant de combattre.
  const move = misplaced(board, p)
  if (move) return move

  // 8. Sinon, épargner.
  const miss = 10 - p.gold % 10
  const why = p.gold >= 50 ? 'tes intérêts sont au maximum' : interest(p.gold) ? `garde tes ${p.gold} perles, elles t’en rapportent ${interest(p.gold)}` : miss <= 5 ? `encore ${pearls(miss)} et tu touches des intérêts` : 'rien d’utile à acheter pour l’instant'
  return { do: 'fight', text: `Combats : ${why}.` }
}
