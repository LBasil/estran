// Journal des parties et statistiques. Aucune dépendance à l'affichage ni au stockage.
import { TRAITS, type Difficulty, type Star, type TraitId } from './data'
import { traitCounts, traitLevel, type Combat } from './combat'

export type Result = 'win' | 'loss' | 'draw'
export interface UnitLog { id: string; star: Star; dealt: number; kills: number }
export interface RoundLog { r: number; foe: string; res: Result; lost: number; dealt: number; taken: number; units: UnitLog[]; traits: { id: TraitId; n: number; lvl: number }[] }
export interface Journal { start: number; difficulty: Difficulty; rounds: RoundLog[] }
export interface GameLog extends Journal { end: number; /** null : partie abandonnée */ place: number | null; level: number; last: number }

export const emptyJournal = (difficulty: Difficulty): Journal => ({ start: Date.now(), difficulty, rounds: [] })

export function logRound(c: Combat, info: { r: number; foe: string; res: Result; lost: number }): RoundLog {
  const units = c.units.filter(u => u.side === 0), n = traitCounts(units)
  return {
    ...info,
    dealt: Math.round(units.reduce((s, u) => s + u.dealt, 0)),
    taken: Math.round(c.units.filter(u => u.side === 1).reduce((s, u) => s + u.dealt, 0)),
    units: units.map(u => ({ id: u.id, star: u.star, dealt: Math.round(u.dealt), kills: u.kills })).sort((a, b) => b.dealt - a.dealt),
    traits: (Object.keys(n) as TraitId[]).map(id => ({ id, n: n[id], lvl: traitLevel(id, n[id]) })).filter(t => t.lvl).sort((a, b) => b.lvl - a.lvl || b.n - a.n || a.id.localeCompare(b.id)),
  }
}

export interface Line { fights: number; wins: number; dealt: number; kills: number; best: number }
const line = (): Line => ({ fights: 0, wins: 0, dealt: 0, kills: 0, best: 0 })

export function summary(rounds: RoundLog[]) {
  let streak = 0, bestStreak = 0
  for (const x of rounds) { streak = x.res === 'win' ? streak + 1 : 0; bestStreak = Math.max(bestStreak, streak) }
  const dealt = rounds.reduce((s, x) => s + x.dealt, 0), wins = rounds.filter(x => x.res === 'win').length
  return {
    fights: rounds.length, wins, losses: rounds.filter(x => x.res === 'loss').length, dealt, bestStreak,
    taken: rounds.reduce((s, x) => s + x.taken, 0), lost: rounds.reduce((s, x) => s + x.lost, 0),
    perRound: rounds.length ? dealt / rounds.length : 0, record: rounds.reduce((m, x) => Math.max(m, x.dealt), 0),
    kills: rounds.reduce((s, x) => s + x.units.reduce((k, u) => k + u.kills, 0), 0),
  }
}
/** Une créature présente en double dans une manche ne compte qu'un combat. */
export function byCreature(rounds: RoundLog[]) {
  const out: Record<string, Line> = {}
  for (const x of rounds) {
    for (const id of new Set(x.units.map(u => u.id))) { const l = out[id] ??= line(); l.fights++; if (x.res === 'win') l.wins++ }
    for (const u of x.units) { const l = out[u.id]; l.dealt += u.dealt; l.kills += u.kills; l.best = Math.max(l.best, u.dealt) }
  }
  return Object.entries(out).map(([id, l]) => ({ id, ...l })).sort((a, b) => b.dealt - a.dealt)
}
export function byTrait(rounds: RoundLog[]) {
  const out: Record<string, { id: TraitId; lvl: number; fights: number; wins: number }> = {}
  for (const x of rounds) for (const t of x.traits) { const l = out[t.id + t.lvl] ??= { id: t.id, lvl: t.lvl, fights: 0, wins: 0 }; l.fights++; if (x.res === 'win') l.wins++ }
  return Object.values(out).sort((a, b) => b.fights - a.fights)
}
/** Composition : les deux synergies les plus avancées de l'équipe finale. */
export const compKey = (x?: RoundLog) => (x?.traits.slice(0, 2).map(t => t.id) ?? []).sort()
export function byComp(games: GameLog[]) {
  const out: Record<string, { ids: TraitId[]; games: number; first: number; top4: number; places: number; fights: number; wins: number }> = {}
  for (const g of games) {
    if (g.place === null || !g.rounds.length) continue
    const ids = compKey(g.rounds[g.rounds.length - 1]), l = out[ids.join('+')] ??= { ids, games: 0, first: 0, top4: 0, places: 0, fights: 0, wins: 0 }
    l.games++; l.places += g.place; if (g.place === 1) l.first++; if (g.place <= 4) l.top4++
    for (const x of g.rounds) if (compKey(x).join() === ids.join()) { l.fights++; if (x.res === 'win') l.wins++ }
  }
  return Object.values(out).sort((a, b) => b.games - a.games || a.places / a.games - b.places / b.games)
}
export function overall(games: GameLog[]) {
  const f = games.filter(g => g.place !== null) as (GameLog & { place: number })[], n = f.length
  return { games: n, dropped: games.length - n, first: f.filter(g => g.place === 1).length, top4: f.filter(g => g.place <= 4).length, place: n ? f.reduce((s, g) => s + g.place, 0) / n : 0, best: n ? Math.min(...f.map(g => g.place)) : 0, ...{ all: summary(games.flatMap(g => g.rounds)) } }
}
/** Écarte ce qui viendrait d'une version différente ou d'un stockage abîmé. */
export const cleanRounds = (v: unknown): RoundLog[] => Array.isArray(v) ? v.filter(x => x && Array.isArray(x.units) && Array.isArray(x.traits)).map(x => ({ ...x, traits: x.traits.filter((t: { id: string }) => t.id in TRAITS) })) : []
