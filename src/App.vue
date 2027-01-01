<script setup lang="ts">
import { computed, customRef, onMounted, onUnmounted, ref, watch } from 'vue'
import Board from './components/Board.vue'
import Creature from './components/Creature.vue'
import Codex from './components/Codex.vue'
import RoundDamage from './components/RoundDamage.vue'
import Stats from './components/Stats.vue'
import Sheet from './components/Sheet.vue'
import { Combat, type Fighter } from './engine/combat'
import { useGame } from './useGame'
import { BENCH, BY_ID, COST_COLORS, CREATURES, DIFFICULTIES, effectsOf, MAX_LEVEL, ODDS, ROLES, TRAITS, XP_NEEDED, type Star, type TraitId } from './engine/data'
import { advise } from './engine/advice'
import { interest, sellPrice, streakGold, type Unit } from './engine/game'

const { game, me, phase, combat, frame, match, speed, pops, shots, report, traits, act, fight, skip, next, restart, setDifficulty, journal, games, lastRound, clearHistory, resumed } = useGame()
// Le joueur est modifié sur place : ce ref suit « me », recréé à chaque action.
const p = customRef(() => ({ get: () => me.value.p, set: () => {} }))
const sel = ref<number | null>(null)
const trait = ref<TraitId | null>(null)
const help = ref(!resumed)
const quit = ref(false)
const codex = ref(false)
const stats = ref(false)
// ---- Conseils, désactivables ----
const AIDE = 'estran-aide'
const aide = ref((() => { try { return localStorage.getItem(AIDE) !== 'non' } catch { return true } })())
function setAide(v: boolean) { aide.value = v; try { localStorage.setItem(AIDE, v ? 'oui' : 'non') } catch { /* stockage indisponible */ } }
const tip = computed(() => aide.value && phase.value === 'prep' && !game.value.finished ? advise(game.value, p.value) : null)
const ranking = ref(false)
const bench = computed(() => Array.from({ length: BENCH }, (_, b) => p.value.units.find(u => u.cell === null && u.bench === b)))
const board = computed(() => p.value.units.filter(u => u.cell !== null))
const unit = computed(() => p.value.units.find(u => u.uid === sel.value))
const rank = computed(() => [...game.value.players].sort((a, b) => b.hp - a.hp || a.place - b.place))
const foe = computed(() => match.value && phase.value !== 'prep' ? game.value.players[match.value.b] : null)
const owned = (id: string | null) => id ? p.value.units.filter(u => u.id === id && u.star === 1).length : 0

// ---- Fiche : unité choisie, carte de boutique, ou créature suivie en combat ----
const infos = ref(false)
const peek = ref<number | null>(null)
const watched = ref<number | null>(null)
const closeSheet = () => { sel.value = null; peek.value = null; watched.value = null }
const alone = (id: string, star: Star): Fighter => new Combat([{ id, star, cell: 0 }], [], 1).units[0]
/** « now » compte les synergies actives, « base » non : la fiche affiche l’écart. */
const sheet = computed(() => {
  const u = unit.value
  if (u) {
    const base = alone(u.id, u.star), k = board.value.findIndex(o => o.uid === u.uid)
    return { base, now: k < 0 ? base : new Combat(game.value.placed(p.value), [], 1).units[k] }
  }
  const id = peek.value === null ? null : p.value.shop[peek.value]
  if (!id) return null
  const f = alone(id, 1)
  return { base: f, now: f }
})
const fighter = computed(() => watched.value === null ? null : combat.value?.units[watched.value] ?? null)
function buyPeek() { const k = peek.value!; infos.value = false; peek.value = null; buy(k) }

// ---- Toucher pour choisir puis placer, ou glisser-déposer ----
const drag = ref<{ uid: number; x: number; y: number; on: boolean } | null>(null)
let start = { x: 0, y: 0 }
const uidAt = (el: Element | null) => { const v = el?.closest('[data-uid]')?.getAttribute('data-uid'); return v ? Number(v) : null }
function dropOn(u: Unit, el: Element | null) {
  if (el?.closest('[data-sell]')) { act(() => game.value.sell(p.value, u)); return true }
  const cell = el?.closest('[data-cell]')?.getAttribute('data-cell'), slot = el?.closest('[data-bench]')?.getAttribute('data-bench')
  const other = p.value.units.find(o => o.uid === uidAt(el))
  const to = other ? (other.cell !== null ? { cell: other.cell } : { bench: other.bench }) : cell ? { cell: +cell } : slot ? { bench: +slot } : null
  if (!to || other === u) return false
  let ok = false
  act(() => { ok = game.value.move(p.value, u, to) })
  if (!ok) say(`Plateau plein : niveau ${p.value.level}, ${p.value.level} créatures.`)
  return ok
}
function down(e: PointerEvent) {
  if (phase.value !== 'prep') return
  const uid = uidAt(e.target as Element)
  if (uid === null) return
  start = { x: e.clientX, y: e.clientY }; drag.value = { uid, x: e.clientX, y: e.clientY, on: false }
}
function moveP(e: PointerEvent) {
  const d = drag.value; if (!d) return
  if (!d.on && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 8) return
  drag.value = { ...d, x: e.clientX, y: e.clientY, on: true }
}
function up(e: PointerEvent) {
  const d = drag.value; drag.value = null
  const el = document.elementFromPoint(e.clientX, e.clientY)
  if (d?.on) { const u = p.value.units.find(x => x.uid === d.uid); if (u) dropOn(u, el); sel.value = null; return }
  if (phase.value !== 'prep') {
    const fk = el?.closest('[data-fk]')?.getAttribute('data-fk')
    if (fk) watched.value = watched.value === +fk ? null : +fk
    return
  }
  const hit = d?.uid ?? null, cur = unit.value
  if (cur && hit !== cur.uid && el?.closest('[data-cell],[data-bench],[data-uid]')) { dropOn(cur, el); sel.value = null }
  else if (hit !== null) { peek.value = null; sel.value = sel.value === hit ? null : hit }
}
const cancel = () => { drag.value = null }
const dragged = computed(() => drag.value?.on ? p.value.units.find(u => u.uid === drag.value!.uid) : undefined)
onMounted(() => { addEventListener('pointermove', moveP); addEventListener('pointerup', up); addEventListener('pointercancel', cancel) })
onUnmounted(() => { removeEventListener('pointermove', moveP); removeEventListener('pointerup', up); removeEventListener('pointercancel', cancel) })

const toast = ref(''); let tt = 0
function say(s: string) { toast.value = s; clearTimeout(tt); tt = window.setTimeout(() => { toast.value = '' }, 2200) }
function buy(k: number) {
  const id = p.value.shop[k]; if (!id) return
  if (infos.value) { sel.value = null; peek.value = k; return }
  if (!game.value.canBuy(p.value, k)) return say(p.value.gold < BY_ID[id].cost ? 'Pas assez de perles.' : 'Banc plein : vends ou place une créature.')
  act(() => { const u = game.value.buy(p.value, k); if (u && u.star > 1) say(`Mue ! Voici ${BY_ID[u.id].names[u.star - 1]}.`) })
}
function sellSel() { const u = unit.value; if (u) act(() => game.value.sell(p.value, u)); sel.value = null }
function go() { closeSheet(); infos.value = false; fight() }
function again() { closeSheet(); trait.value = null; restart() }
/** La difficulté choisie ici ne s'applique qu'à la nouvelle partie. */
const nextDiff = ref(game.value.difficulty)
watch(quit, q => { if (q) nextDiff.value = game.value.difficulty })
function giveUp() { quit.value = false; setDifficulty(nextDiff.value); again() }
const place = (n: number) => n === 1 ? '1re' : `${n}e`
</script>

<template>
  <main @pointerdown="down">
    <header>
      <button class="hp" @click="ranking = !ranking" :aria-expanded="ranking"><b>{{ p.hp }}</b> PV</button>
      <div class="mid"><b>Manche {{ phase === 'bilan' || phase === 'fin' ? game.round - 1 : game.round }}</b><span v-if="foe">contre {{ foe.name }}{{ match?.ghost ? ' (reflet)' : '' }}</span><span v-else>{{ game.alive.length }} joueurs en lice</span></div>
      <div class="tools">
        <button class="q" @click="stats = true" aria-label="Historique et statistiques"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M5 20v-7M12 20V4M19 20v-11" /></svg></button>
        <button v-if="phase !== 'fin'" class="q" @click="quit = true" aria-label="Abandonner la partie"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M6 21V4M6 4h12l-3 4 3 4H6" /></svg></button>
        <button class="q" @click="help = true" aria-label="Règles">?</button>
      </div>
    </header>

    <div class="lives" aria-label="Classement">
      <div v-for="o in rank" :key="o.i" :class="{ me: o.i === 0, out: o.hp <= 0, vs: foe?.i === o.i }"><i :style="{ height: o.hp + '%' }" /><span>{{ o.i ? o.name.slice(0, 3) : 'Toi' }}</span></div>
    </div>
    <ol v-if="ranking" class="rank"><li v-for="o in rank" :key="o.i" :class="{ me: o.i === 0 }"><span>{{ o.name }}</span><span>{{ o.hp > 0 ? `niv. ${o.level} · ${o.hp} PV` : place(o.place) }}</span></li></ol>

    <div class="cols">
      <section class="left">
        <Board :units="board" :combat="combat" :frame="frame" :pops="pops" :shots="shots" :speed="speed" :selected="sel" :drag="dragged?.uid ?? null" :planning="phase === 'prep'" :watched="watched" :hint="tip?.do === 'place' ? tip.out?.uid : tip?.do === 'move' ? tip.unit.uid : null" :target="tip?.do === 'place' || tip?.do === 'move' ? tip.cell : null" />
        <div class="bench"><div v-for="(u, b) in bench" :key="b" class="slot" :data-bench="b" :class="{ sel: u && u.uid === sel, tip: u && (tip?.do === 'place' || tip?.do === 'sell') && tip.unit.uid === u.uid }">
          <div v-if="u" class="bu" :data-uid="u.uid" :style="{ '--c': COST_COLORS[BY_ID[u.id].cost], opacity: dragged === u ? .3 : 1 }"><Creature :id="u.id" :star="u.star" /><span class="st"><b v-for="s in u.star" :key="s" /></span></div>
        </div></div>
      </section>

      <section class="right">
        <div class="traits">
          <button v-for="t in traits" :key="t.id" :class="{ on: t.lvl }" :style="{ '--c': t.color }" @click="trait = trait === t.id ? null : t.id">{{ t.name }} <b>{{ t.n }}/{{ t.steps.find(s => s > t.n) ?? t.steps[t.steps.length - 1] }}</b></button>
          <p v-if="!traits.length">Place des créatures pour former des synergies.</p>
        </div>
        <div v-if="trait" class="info"><p><b>{{ TRAITS[trait].name }}.</b> {{ TRAITS[trait].text }}</p><p>{{ TRAITS[trait].steps.map((s, i) => `${s} : ${effectsOf(trait!)[i]}`).join(' · ') }}</p>
          <div class="members"><div v-for="c in CREATURES.filter(c => c.traits.includes(trait!)).sort((a, b) => a.cost - b.cost)" :key="c.id" :class="{ on: board.some(u => u.id === c.id) }" :style="{ '--c': COST_COLORS[c.cost] }"><Creature :id="c.id" :star="1" /><small>{{ c.names[0] }}</small></div></div></div>

        <Sheet v-if="phase === 'prep' && sheet && !dragged" :fighter="sheet.now" :base="sheet.base" @close="closeSheet">
          <button v-if="unit" class="btn" @click="sellSel">Vendre<small>{{ sellPrice(unit) }} {{ sellPrice(unit) > 1 ? 'perles' : 'perle' }}</small></button>
          <button v-else class="btn go" :disabled="!game.canBuy(p, peek!)" @click="buyPeek">Acheter<small>{{ BY_ID[sheet.now.id].cost }} {{ BY_ID[sheet.now.id].cost > 1 ? 'perles' : 'perle' }}</small></button>
        </Sheet>
        <Sheet v-if="phase !== 'prep' && fighter" :key="fighter.key" :fighter="fighter" :frame="frame" live @close="watched = null" />

        <div v-if="phase === 'prep' && (!sheet || dragged)" class="shop">
          <div class="bar">
            <span class="gold"><b>{{ p.gold }}</b> perles</span>
            <span class="more">+{{ interest(p.gold) }} intérêts<template v-if="streakGold(p.streak)">, +{{ streakGold(p.streak) }} série</template></span>
            <button class="lock" :aria-pressed="infos" @click="infos = !infos">Infos</button>
            <button class="lock" :aria-pressed="p.locked" @click="act(() => p.locked = !p.locked)">{{ p.locked ? 'Gardée' : 'Garder' }}</button>
          </div>
          <p v-if="infos && !dragged" class="hint">Touche une créature pour voir sa fiche, sans l’acheter.</p>
          <div v-if="dragged" class="sellzone" data-sell>Lâche ici pour vendre {{ sellPrice(dragged) }} perles</div>
          <div v-else class="cards">
            <button v-for="(id, k) in p.shop" :key="k" class="card" :class="{ empty: !id, poor: id && p.gold < BY_ID[id].cost, dup: owned(id), tip: tip?.do === 'buy' && tip.slot === k }" :disabled="!id" :style="id ? { '--c': COST_COLORS[BY_ID[id].cost] } : {}" @click="buy(k)">
              <template v-if="id"><span class="cost">{{ BY_ID[id].cost }}</span><span v-if="owned(id)" class="own">{{ owned(id) }}/3</span><div class="pic"><Creature :id="id" :star="1" /></div><b>{{ BY_ID[id].names[0] }}</b><em :style="{ color: ROLES[BY_ID[id].role].color }">{{ ROLES[BY_ID[id].role].name }}</em><small v-for="t in BY_ID[id].traits" :key="t">{{ TRAITS[t].name }}</small></template>
            </button>
          </div>
          <div v-if="tip && !dragged" class="advice" role="status"><b>Conseil</b><span>{{ tip.text }}</span><button aria-label="Désactiver les conseils" @click="setAide(false); say('Conseils désactivés. Tu peux les remettre dans « ? ».')">×</button></div>
          <div class="acts">
            <button class="btn" :class="{ tip: tip?.do === 'roll' }" :disabled="p.gold < 2" @click="act(() => game.reroll(p))">Relancer<small>2 perles</small></button>
            <button class="btn" :class="{ tip: tip?.do === 'level' }" :disabled="p.gold < 4 || p.level >= MAX_LEVEL" @click="act(() => game.buyXp(p))">Niveau {{ p.level }}<small>{{ p.level >= MAX_LEVEL ? 'maximum' : `${p.xp}/${XP_NEEDED[p.level]} XP · 4 perles` }}</small></button>
            <button class="btn go" @click="go">Combattre<small>{{ board.length }}/{{ p.level }} placées</small></button>
          </div>
          <button class="btn codex" @click="codex = true">Toutes les créatures et leurs chances</button>
          <p class="odds">Chances au niveau {{ p.level }} : <span v-for="(o, i) in ODDS[p.level]" :key="i"><i :style="{ background: COST_COLORS[i + 1] }" />{{ o }} %</span></p>
        </div>

        <div v-if="phase === 'combat'" class="panel">
          <p v-if="!fighter" class="hint">Touche une créature, alliée ou ennemie, pour suivre ses stats.</p>
          <div class="acts"><button v-for="s in [1, 2, 4]" :key="s" class="btn" :class="{ go: speed === s }" @click="speed = s">×{{ s }}</button><button class="btn" @click="skip">Passer</button></div>
        </div>

        <div v-else-if="phase === 'bilan' && report" class="panel">
          <h2>{{ report.result === 'win' ? `Victoire contre ${report.foe}` : report.result === 'loss' ? `Défaite contre ${report.foe}` : 'Égalité' }}</h2>
          <p v-if="report.lost">Tu perds {{ report.lost }} PV.</p>
          <p>Perles : +{{ report.income.base }} de base<template v-if="report.result === 'win'">, +1 victoire</template><template v-if="report.income.interest">, +{{ report.income.interest }} intérêts</template><template v-if="report.income.streak">, +{{ report.income.streak }} série</template></p>
          <button class="btn go" @click="watched = null; next()">Manche suivante</button>
          <RoundDamage v-if="lastRound" :round="lastRound" />
        </div>

        <div v-else-if="phase === 'fin'" class="panel">
          <h2>{{ p.hp > 0 ? 'La marée est à toi !' : `Tu finis à la ${place(p.place)} place` }}</h2>
          <p>{{ p.hp > 0 ? 'Les sept autres sont repartis au large.' : `Tu as tenu ${game.round - 1} manches.` }}</p>
          <div class="diff" role="group" aria-label="Difficulté"><button v-for="(d, k) in DIFFICULTIES" :key="k" :aria-pressed="game.difficulty === k" @click="setDifficulty(k)">{{ d.name }}</button></div>
          <button class="btn go" @click="again">Nouvelle partie</button>
          <button class="btn" @click="stats = true">Voir les stats de la partie</button>
          <RoundDamage v-if="lastRound" :round="lastRound" />
        </div>
      </section>
    </div>

    <div v-if="dragged && drag" class="fly" :style="{ left: drag.x + 'px', top: drag.y + 'px' }"><Creature :id="dragged.id" :star="dragged.star" /></div>
    <div v-if="toast" class="toast" role="status">{{ toast }}</div>

    <Stats v-if="stats" :journal="journal" :games="games" @close="stats = false" @clear="clearHistory" />
    <Codex v-if="codex" :game="game" @close="codex = false" />
    <div v-if="quit" class="veil" @click.self="quit = false"><div class="modal" role="dialog" aria-label="Abandonner la partie">
      <h2 class="small">Abandonner la partie ?</h2>
      <p>Ta partie en cours sera perdue, et une nouvelle commencera aussitôt.</p>
      <div class="diff" role="group" aria-label="Difficulté"><button v-for="(d, k) in DIFFICULTIES" :key="k" :aria-pressed="nextDiff === k" @click="nextDiff = k">{{ d.name }}</button></div>
      <button class="btn go" @click="giveUp">Abandonner et rejouer</button>
      <button class="btn" @click="quit = false">Continuer ma partie</button>
    </div></div>

    <div v-if="help" class="veil" @click.self="help = false"><div class="modal" role="dialog" aria-label="Règles">
      <h2>Estran</h2>
      <p>La mer s’est retirée. Sept rivaux, un seul rocher : reste le dernier en vie.</p>
      <ul><li><b>Achète</b> des créatures, puis touche-les et touche une case pour les placer. Tu peux aussi les glisser.</li><li><b>Trois identiques</b> fusionnent : c’est la mue. Pour la forme finale, il faut 3 deuxièmes formes à 1 perle, et 2 seulement à partir de 2 perles.</li><li><b>Touche une créature</b> pour voir son rôle, ses stats et son pouvoir, même pendant un combat.</li><li><b>Combine les familles</b> pour activer les synergies.</li><li><b>Épargne</b> : chaque dizaine de perles en rapporte une par manche, jusqu’à 5.</li><li><b>Monte de niveau</b> pour placer plus de créatures et en voir de plus rares.</li></ul>
      <div class="diff" role="group" aria-label="Difficulté"><button v-for="(d, k) in DIFFICULTIES" :key="k" :aria-pressed="game.difficulty === k" @click="setDifficulty(k)">{{ d.name }}</button></div>
      <p class="hint">{{ DIFFICULTIES[game.difficulty].text }}</p>
      <label class="aide"><input type="checkbox" :checked="aide" @change="setAide(($event.target as HTMLInputElement).checked)" /> Me conseiller quoi faire pendant la partie</label>
      <button class="btn go" @click="help = false">Jouer</button>
    </div></div>
  </main>
</template>

<style scoped>
main { max-width: 1060px; margin: 0 auto; min-height: 100dvh; padding: max(8px, env(safe-area-inset-top)) 10px max(12px, env(safe-area-inset-bottom)); color: var(--foam) }
header { display: flex; align-items: center; justify-content: space-between; gap: 10px }
.hp { background: var(--coral); color: #fff; border-radius: 8px; padding: 0 12px; height: 40px; min-width: 76px } .hp b { font-size: 20px }
.mid { text-align: center; display: grid; font-size: 13px } .mid b { font-size: 16px; color: #fff }
.q { width: 40px; height: 40px; border-radius: 8px; background: var(--sea2); font-weight: 700; display: grid; place-items: center } .tools { display: flex; gap: 6px }
.lives { display: flex; gap: 4px; margin: 8px 0 }
.lives div { flex: 1; height: 24px; position: relative; background: #0c3039; border-radius: 4px; overflow: hidden; text-align: center; font-size: 11px; line-height: 24px }
.lives i { position: absolute; left: 0; right: 0; bottom: 0; background: #2d7480 } .lives .me i { background: var(--coral) } .lives span { position: relative; color: #fff }
.lives .out { opacity: .4 } .lives .vs { box-shadow: 0 0 0 2px var(--gold) }
.rank { list-style: none; margin: 0 0 8px; padding: 8px 12px; background: var(--sea2); border-radius: 8px; font-size: 14px } .rank li { display: flex; justify-content: space-between; padding: 3px 0 } .rank .me { color: var(--gold); font-weight: 650 }
.left { max-width: 520px; margin: 0 auto; width: 100% }
.bench { display: grid; grid-template-columns: repeat(8, 1fr); gap: 4px; margin: 8px 0 }
.slot { aspect-ratio: 1; background: #0c3039; border-radius: 7px } .slot.sel { box-shadow: 0 0 0 2px var(--gold) }
.bu { width: 100%; height: 100%; padding: 3px; position: relative; touch-action: none; cursor: grab; border-bottom: 3px solid var(--c); border-radius: 7px; user-select: none; -webkit-user-select: none }
.st { position: absolute; left: 0; right: 0; bottom: 0; display: flex; justify-content: center; gap: 2px } .st b { width: 6px; height: 6px; transform: rotate(45deg); background: var(--gold); border: 1px solid var(--ink) }
.traits { display: flex; overflow-x: auto; scrollbar-width: none; gap: 5px; margin-bottom: 8px; font-size: 13px; min-height: 30px; align-items: center }
.traits button { flex: none; height: 30px; padding: 0 9px; border-radius: 6px; background: #0c3039; color: #b9d0cd } .traits .on { background: var(--sand); color: var(--ink); box-shadow: inset 5px 0 0 var(--c); padding-left: 13px }
.info { background: var(--sand); color: var(--ink); border-radius: 8px; padding: 9px 11px; font-size: 13px; margin-bottom: 8px }
.shop, .panel { background: var(--sand); color: var(--ink); border-radius: 12px; padding: 10px }
.panel { display: grid; gap: 8px } .panel h2 { font-size: 20px }
.bar { display: flex; align-items: center; gap: 10px; margin-bottom: 8px } .gold b { font-size: 21px } .more { font-size: 13px; color: var(--mut); flex: 1 }
.lock { font-size: 13px; height: 34px; padding: 0 12px; border-radius: 6px; background: var(--sand2) } .lock[aria-pressed=true] { background: var(--ink); color: #fff }
.cards { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 5px; height: 146px }
.card { position: relative; background: var(--card); border-radius: 8px; border-top: 5px solid var(--c); padding: 3px 1px 5px; display: flex; flex-direction: column; align-items: center; overflow: hidden }
.card .pic { width: 52px; height: 52px; margin: 2px 0 } .card b { font-size: 12px; font-stretch: 85%; white-space: nowrap } .card em { font-style: normal; font-size: 11px; font-weight: 700 } .hint { font-size: 13px; color: var(--mut); margin-bottom: 6px } .card small { font-size: 11px; color: var(--mut); line-height: 1.25 }
.card.empty { background: var(--sand2); border-color: transparent; opacity: .6 } .card.poor .pic, .card.poor b { opacity: .45 } .card.dup { box-shadow: 0 0 0 2px var(--gold) }
.cost { position: absolute; z-index: 1; left: 2px; top: 1px; min-width: 18px; text-align: center; border-radius: 5px; background: var(--card); font-weight: 700; font-size: 13px } .own { position: absolute; z-index: 1; right: 2px; top: 1px; padding: 0 3px; border-radius: 5px; background: var(--card); font-size: 11px; font-weight: 700; color: #8a5a00 }
.sellzone { height: 146px; border: 2px dashed var(--coral); border-radius: 8px; display: grid; place-items: center; font-weight: 650; color: #a5341c }
.acts { display: flex; gap: 6px } .cards + .acts, .sellzone + .acts { margin-top: 8px } .acts .btn { flex: 1 }
.btn { min-height: 46px; border-radius: 8px; background: var(--sand2); font-weight: 650; font-size: 15px; line-height: 1.15; padding: 4px 8px } .btn small { display: block; font-weight: 450; font-size: 11px }
.btn:disabled { opacity: .5 } .btn.go { background: var(--coral); color: #fff }
.advice { display: grid; grid-template-columns: auto 1fr 40px; gap: 8px; align-items: center; background: var(--ink); color: #fff; border-radius: 8px; padding: 4px 4px 4px 10px; margin: 8px 0; font-size: 13px; min-height: 48px } .advice b { color: var(--gold) } .advice button { width: 40px; height: 40px; font-size: 20px; color: #fff }
.tip { outline: 3px solid var(--gold); outline-offset: 1px }
.aide { display: flex; gap: 10px; align-items: center; min-height: 44px; font-size: 15px } .aide input { width: 22px; height: 22px; accent-color: var(--coral) }
.codex { width: 100%; margin-top: 6px; min-height: 40px; font-size: 14px }
.members { display: flex; gap: 6px; overflow-x: auto; margin-top: 7px; padding: 2px } .members div { flex: none; width: 58px; text-align: center; opacity: .5 } .members .on { opacity: 1 } .members .cr { height: 40px; border-bottom: 3px solid var(--c) } .members small { font-size: 11px; display: block; overflow: hidden; text-overflow: ellipsis }
.odds { font-size: 11px; color: var(--mut); margin-top: 8px; display: flex; flex-wrap: wrap; gap: 3px 8px } .odds i { display: inline-block; width: 8px; height: 8px; border-radius: 2px; margin-right: 3px }
.fly { position: fixed; width: 64px; height: 64px; transform: translate(-50%, -70%); pointer-events: none; z-index: 5 }
.toast { position: fixed; left: 50%; top: 40%; transform: translate(-50%, -50%); background: var(--ink); color: #fff; padding: 10px 16px; border-radius: 8px; z-index: 6; width: max-content; max-width: 88vw; pointer-events: none }
.veil { position: fixed; inset: 0; background: #0a262ecc; display: grid; place-items: center; padding: 16px; z-index: 9 }
.modal { background: var(--sand); color: var(--ink); border-radius: 14px; padding: 20px; max-width: 420px; display: grid; gap: 10px; max-height: 92dvh; overflow: auto } .modal h2 { font-size: 30px; line-height: 1 } .modal h2.small { font-size: 22px } .modal ul { margin: 0; padding-left: 18px; display: grid; gap: 6px; font-size: 15px }
.diff { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px } .diff button { min-height: 44px; border-radius: 8px; background: var(--sand2); font-weight: 600; font-size: 15px } .diff [aria-pressed=true] { background: var(--ink); color: #fff }
.link { text-decoration: underline; font-size: 14px; min-height: 40px }
@media (min-width: 860px) { .traits { flex-wrap: wrap } .cols { display: grid; grid-template-columns: minmax(0, 1fr) 420px; gap: 20px; align-items: start } .left { max-width: 600px } }
</style>
