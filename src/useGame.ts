import { computed, ref, shallowRef, triggerRef } from 'vue'
import { Game, type Income, type Match } from './engine/game'
import { Combat, DT, traitCounts, traitLevel, type Fx } from './engine/combat'
import { TRAITS, type Difficulty, type TraitId } from './engine/data'

const KEY = 'estran-partie'
export interface Pop { n: number; text: string; pos: number; good: boolean }
export interface Shot { n: number; from: number; to: number; cast: boolean }

export function useGame() {
  const load = () => { try { const s = localStorage.getItem(KEY); return s ? Game.load(JSON.parse(s)) : null } catch { return null } }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(game.value.save())) } catch { /* stockage indisponible */ } }
  const saved = load()
  const game = shallowRef(saved ?? new Game(Date.now() | 0))
  const phase = ref<'prep' | 'combat' | 'bilan' | 'fin'>('prep')
  const combat = shallowRef<Combat | null>(null)
  const match = ref<Match | null>(null)
  /** Avance à chaque pas de combat, pour rafraîchir le plateau. */
  const frame = ref(0)
  const speed = ref(1)
  const pops = ref<Pop[]>([]), shots = ref<Shot[]>([])
  const report = ref<{ result: 'win' | 'loss' | 'draw'; lost: number; income: Income; foe: string } | null>(null)
  const touch = () => triggerRef(game)
  const me = computed(() => ({ p: game.value.players[0] }))
  let n = 0, raf = 0, others: { m: Match; c: Combat }[] = []
  if (game.value.finished || game.value.players[0].hp <= 0) phase.value = 'fin'

  const act = (f: () => unknown) => { if (phase.value !== 'prep') return; f(); touch(); store() }
  const traits = computed(() => {
    const c = traitCounts(game.value.board(game.value.players[0]))
    return (Object.keys(c) as TraitId[]).map(t => ({ ...TRAITS[t], n: c[t], lvl: traitLevel(t, c[t]) })).sort((a, b) => b.lvl - a.lvl || b.n - a.n)
  })

  function later(ms: number, f: () => void) { setTimeout(f, ms / speed.value) }
  function show(c: Combat, fx: Fx[]) {
    for (const f of fx) {
      const a = c.units[f.from], b = c.units[f.to]
      if ((f.t === 'hit' && f.ranged) || f.t === 'cast') {
        const s = { n: n++, from: a.pos, to: b.pos, cast: f.t === 'cast' }
        shots.value.push(s); later(260, () => { shots.value = shots.value.filter(x => x !== s && x.n !== s.n) })
      }
      if (f.t === 'dmg' || f.t === 'heal') {
        const p = { n: n++, text: (f.t === 'heal' ? '+' : '') + f.v, pos: b.pos, good: f.t === 'heal' }
        pops.value.push(p); later(750, () => { pops.value = pops.value.filter(x => x.n !== p.n) })
      }
    }
  }

  function fight() {
    if (phase.value !== 'prep') return
    const g = game.value
    g.autoFill(g.players[0]); g.runAis()
    const ms = g.pairings(), mine = ms.find(m => m.a === 0)!
    others = ms.filter(m => m !== mine).map(m => ({ m, c: g.combat(m).run() }))
    match.value = mine; combat.value = g.combat(mine); phase.value = 'combat'; touch()
    const mineFight = combat.value
    let last = performance.now(), acc = -.6
    const loop = (t: number) => {
      const c = combat.value
      if (!c || c !== mineFight) return
      acc += Math.min(.25, (t - last) / 1000) * speed.value; last = t
      let moved = false
      while (acc >= DT && !c.over) { acc -= DT; c.tick(); show(c, c.fx); moved = true }
      if (moved) frame.value++
      if (c.over) { later(900, () => { if (combat.value === c) end() }); return }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
  }
  function skip() { const c = combat.value; if (phase.value !== 'combat' || !c || c.over) return; cancelAnimationFrame(raf); c.run(); frame.value++; end() }

  function end() {
    if (phase.value !== 'combat') return
    const g = game.value, p = g.players[0], hp = p.hp, foe = g.players[match.value!.b].name
    const income = g.resolve([{ m: match.value!, c: combat.value! }, ...others])
    report.value = { result: p.last!, lost: hp - p.hp, income, foe }
    phase.value = p.hp <= 0 || g.finished ? 'fin' : 'bilan'
    touch(); store()
  }
  function next() { phase.value = 'prep'; combat.value = null; pops.value = []; shots.value = [] }
  function setDifficulty(d: Difficulty) { game.value.difficulty = d; touch(); store() }
  function restart() { cancelAnimationFrame(raf); game.value = new Game(Date.now() | 0, false, game.value.difficulty); next(); report.value = null; store() }

  return { game, me, phase, combat, frame, match, speed, pops, shots, report, traits, act, fight, skip, next, restart, setDifficulty, resumed: !!saved }
}
