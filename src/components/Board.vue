<script setup lang="ts">
import { computed } from 'vue'
import Creature from './Creature.vue'
import { COLS, COST_COLORS, BY_ID } from '../engine/data'
import { ROWS, globalCell, type Combat } from '../engine/combat'
import type { Unit } from '../engine/game'
import type { Pop, Shot } from '../useGame'

const props = defineProps<{ units: Unit[]; combat: Combat | null; frame: number; pops: Pop[]; shots: Shot[]; speed: number; selected: number | null; drag: number | null; planning: boolean; watched: number | null; hint?: number | null; target?: number | null }>()
// Géométrie : hexagones pointe en haut, 7 colonnes et demie de large.
const W = 100 / (COLS + .5), H = W * 1.1547, RATIO = H * .75 * (ROWS - 1) + H
const xy = (p: number) => { const r = Math.floor(p / COLS), q = p % COLS; return { x: W * (q + .5 + (r & 1) * .5), y: H * (.5 + r * .75) } }
const cells = Array.from({ length: ROWS * COLS }, (_, p) => {
  const { x, y } = xy(p), w = W * .47, h = H * .47
  return { p, mine: p >= 28, pts: [[0, -h], [w, -h / 2], [w, h / 2], [0, h], [-w, h / 2], [-w, -h / 2]].map(([a, b]) => `${(x + a).toFixed(2)},${(y + b).toFixed(2)}`).join(' ') }
})
const at = (p: number) => { const { x, y } = xy(p); return { left: x + '%', top: y / RATIO * 100 + '%' } }
/** Une image fournie par un pack remplit l'hexagone ; un dessin garde sa silhouette. */
const framed = (id: string, star: number) => !!BY_ID[id].images?.[star - 1]
const list = computed(() => props.frame >= 0 && props.combat
  ? props.combat.units.map(u => ({ k: 'f' + u.key, uid: -1, fk: u.key, id: u.id, star: u.star, pos: u.pos, foe: u.side === 1, dead: u.dead, hp: u.hp / u.maxHp, sh: Math.min(1, u.shield / u.maxHp), mana: u.mana / u.maxMana, stun: u.stun > 0, hot: u.frenzyT > 0, beat: u.attacks % 2 }))
  : props.units.map(u => ({ k: 'u' + u.uid, uid: u.uid, fk: -1, id: u.id, star: u.star, pos: globalCell(u.cell!, 0), foe: false, dead: false, hp: 1, sh: 0, mana: -1, stun: false, hot: false, beat: -1 })))
</script>
<template>
  <div class="board" :style="{ aspectRatio: `100 / ${RATIO}`, '--w': W + '%', '--sp': speed }">
    <svg class="grid" :viewBox="`0 0 100 ${RATIO}`">
      <polygon v-for="c in cells" :key="c.p" :points="c.pts" :class="{ mine: c.mine, open: planning && c.mine && (selected !== null || drag !== null), target: c.mine && c.p - 28 === target }" :data-cell="c.mine ? c.p - 28 : undefined" />
    </svg>
    <div v-for="u in list" :key="u.k" class="u" :class="{ foe: u.foe, dead: u.dead, hex: framed(u.id, u.star), sel: u.uid >= 0 ? u.uid === selected : u.fk === watched, ghost: u.uid === drag, hint: u.uid >= 0 && u.uid === hint, stun: u.stun, hot: u.hot }" :style="{ ...at(u.pos), '--c': COST_COLORS[BY_ID[u.id].cost] }" :data-uid="u.uid >= 0 ? u.uid : undefined" :data-fk="u.fk >= 0 ? u.fk : undefined">
      <div class="body" :class="u.beat >= 0 && (u.beat ? 'b1' : 'b0')"><Creature :id="u.id" :star="u.star" :flip="u.foe" /></div>
      <div class="bars" v-if="u.mana >= 0"><i class="hp" :style="{ width: u.hp * 100 + '%' }" /><i class="sh" :style="{ width: u.sh * 100 + '%' }" /><i class="mp" :style="{ width: u.mana * 100 + '%' }" /></div>
      <div class="stars" :aria-label="`mue ${u.star}`"><b v-for="s in u.star" :key="s" /></div>
    </div>
    <svg class="fx" :viewBox="`0 0 100 ${RATIO}`">
      <line v-for="s in shots" :key="s.n" :x1="xy(s.from).x" :y1="xy(s.from).y" :x2="xy(s.to).x" :y2="xy(s.to).y" pathLength="1" :class="{ cast: s.cast }" />
    </svg>
    <span v-for="p in pops" :key="p.n" class="pop" :class="{ good: p.good }" :style="at(p.pos)">{{ p.text }}</span>
  </div>
</template>
<style scoped>
.board { position: relative; width: 100%; user-select: none; -webkit-user-select: none }
.grid, .fx { position: absolute; inset: 0; width: 100%; height: 100% }
.fx { pointer-events: none }
polygon { fill: #1b5561; stroke: #2a6c78; stroke-width: .35 }
polygon.mine { fill: #e5d8bd; stroke: #c9b88f }
polygon.open { fill: #f6e9b8; stroke: #d99a1c }
polygon.target { fill: #ffe08a; stroke: #b0521c; stroke-width: .9; animation: glow 1.2s ease-in-out infinite alternate } @keyframes glow { to { fill: #fff3c9 } }
.u { position: absolute; width: calc(var(--w) * 1.02); aspect-ratio: 1; transform: translate(-50%, -56%); transition: left calc(.38s / var(--sp)) linear, top calc(.38s / var(--sp)) linear, opacity .35s; touch-action: none }
.u[data-uid] { cursor: grab } .u[data-fk] { cursor: pointer }
.u::before { content: ''; position: absolute; left: 14%; right: 14%; bottom: 2%; height: 24%; border-radius: 50%; background: var(--c); opacity: .75 }
.body { position: relative; width: 100%; height: 100% }
.b0 { animation: bop0 calc(.25s / var(--sp)) } .b1 { animation: bop1 calc(.25s / var(--sp)) }
@keyframes bop0 { 40% { transform: translateY(-9%) scale(1.09) } }
@keyframes bop1 { 40% { transform: translateY(-9%) scale(1.09) } }
.dead { opacity: 0; pointer-events: none } .ghost { opacity: .3 }
.sel .body { filter: drop-shadow(0 0 5px #fff) drop-shadow(0 0 5px var(--gold)) }
.hint .body { filter: drop-shadow(0 0 4px var(--gold)) drop-shadow(0 0 3px var(--gold)) }
.stun .body { filter: grayscale(.8) brightness(1.15) } .hot .body { filter: drop-shadow(0 0 4px #ffb02e) }
.hex { width: calc(var(--w) * .95); aspect-ratio: 1 / 1.1547; transform: translate(-50%, -50%) } .hex::before { display: none }
.hex .body { clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%); background: var(--c); padding: 5% }
.hex .body :deep(.cr) { clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%); object-fit: cover; background: var(--c) }
.bars { position: absolute; left: 6%; right: 6%; top: -9%; height: 7px; background: var(--ink); border-radius: 2px; overflow: hidden }
.bars i { position: absolute; left: 0; height: 4px; top: 0 }
.hp { background: #5fcf86 } .foe .hp { background: #ff7d63 } .sh { background: #fff; opacity: .75 } .bars .mp { top: 5px; height: 2px; background: #7cc9ff }
.hex .bars { top: 10%; left: 10%; right: 10% }
.stars { position: absolute; left: 0; right: 0; bottom: -5%; display: flex; justify-content: center; gap: 2px }
.hex .stars { bottom: 5% }
.stars b { width: 6px; height: 6px; transform: rotate(45deg); background: var(--gold); border: 1px solid var(--ink) }
line { stroke: #fff6d8; stroke-width: .7; stroke-linecap: round; stroke-dasharray: .3 1; animation: shot calc(.25s / var(--sp)) linear forwards }
line.cast { stroke: var(--gold); stroke-width: 1.6 }
@keyframes shot { from { stroke-dashoffset: .3 } to { stroke-dashoffset: -.8 } }
.pop { position: absolute; transform: translate(-50%, -120%); font-weight: 750; font-size: 14px; color: #fff; text-shadow: 0 0 3px var(--ink), 0 1px 2px var(--ink), 0 0 3px var(--ink); animation: pop calc(.75s / var(--sp)) forwards; pointer-events: none }
.pop.good { color: #a8f5bf }
@keyframes pop { to { transform: translate(-50%, -230%); opacity: 0 } }
</style>
