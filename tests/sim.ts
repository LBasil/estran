// npm run sim : fait jouer des parties entre IA et affiche de quoi équilibrer.
import { readFileSync } from 'node:fs'
import { applyPack } from '../src/engine/pack'
import { Game } from '../src/engine/game'
import { BY_ID, CREATURES, TRAITS, type TraitId } from '../src/engine/data'
import { traitCounts, traitLevel } from '../src/engine/combat'
const N = Number(process.argv[2] ?? 200)
// npm run sim 300 pack : simule avec public/pack/pack.json
if (process.argv[3] === 'pack') console.log('pack :', applyPack(JSON.parse(readFileSync('public/pack/pack.json', 'utf8'))).join(' ; ') || 'chargé')
const style: Record<string, number[]> = {}, use: Record<string, [number, number]> = {}, tr: Record<string, [number, number]> = {}
let rounds = 0, time = 0, fights = 0, draws = 0, side = 0, lvl = 0
for (let s = 0; s < N; s++) {
  const g = new Game(s * 7919 + 1, true, 'coriace')
  while (!g.finished) {
    g.runAis()
    const res = g.pairings().map(m => ({ m, c: g.combat(m).run() }))
    for (const { m, c } of res) {
      fights++; time += c.time; if (c.winner === null) draws++; else side += c.winner === 0 ? 1 : 0
      if (g.round >= 6 && c.winner !== null) [m.a, m.b].forEach((i, k) => {
        const b = g.board(g.players[i]), w = c.winner === k ? 1 : 0
        for (const id of new Set(b.map(u => u.id))) { const e = use[id] ??= [0, 0]; e[0]++; e[1] += w }
        const n = traitCounts(b)
        for (const t of Object.keys(n) as TraitId[]) { const l = traitLevel(t, n[t]); if (l) { const e = tr[TRAITS[t].name + ' ' + TRAITS[t].steps[l - 1]] ??= [0, 0]; e[0]++; e[1] += w } }
      })
    }
    g.resolve(res)
  }
  rounds += g.round - 1; lvl += g.alive[0].level
  for (const p of g.players) (style[p.style!] ??= []).push(p.place)
}
const pct = (e: Record<string, [number, number]>) => Object.entries(e).sort((a, b) => b[1][1] / b[1][0] - a[1][1] / a[1][0]).map(([k, [n, w]]) => `${k} ${(100 * w / n).toFixed(0)}% (${n})`).join(' | ')
console.log(`manches/partie ${(rounds / N).toFixed(1)} · durée combat ${(time / fights).toFixed(1)}s · nuls ${(100 * draws / fights).toFixed(1)}% · camp bas gagne ${(100 * side / (fights - draws)).toFixed(1)}% · niveau final ${(lvl / N).toFixed(1)}`)
for (const [k, v] of Object.entries(style)) console.log(k, 'place moyenne', (v.reduce((a, b) => a + b, 0) / v.length).toFixed(2))
console.log('\nSYNERGIES', pct(tr)); console.log('\nCRÉATURES', pct(Object.fromEntries(Object.entries(use).map(([k, v]) => [`${BY_ID[k].names[0]}[${BY_ID[k].cost}]`, v]))))
console.log('jamais jouées :', CREATURES.filter(d => !use[d.id]).map(d => d.id).join(', ') || 'aucune')
