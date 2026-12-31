<script setup lang="ts">
import { computed, ref } from 'vue'
import Creature from './Creature.vue'
import RoundDamage from './RoundDamage.vue'
import { BY_ID, DIFFICULTIES, TRAITS, type Difficulty } from '../engine/data'
import { byComp, byCreature, byTrait, overall, summary, type GameLog, type Journal, type RoundLog } from '../engine/stats'

const props = defineProps<{ journal: Journal; games: GameLog[] }>()
const emit = defineEmits<{ close: []; clear: [] }>()
const tab = ref<'partie' | 'histo' | 'stats'>(props.journal.rounds.length ? 'partie' : props.games.length ? 'histo' : 'partie')
const open = ref<number | null>(null), game = ref<GameLog | null>(null)
const diff = ref<Difficulty | 'tout'>('tout')
const n = (v: number) => Math.round(v).toLocaleString('fr-FR')
const pct = (a: number, b: number) => b ? `${Math.round(100 * a / b)} %` : '–'
const rank = (p: number | null) => p === null ? 'Abandon' : p === 1 ? '1re place' : `${p}e place`
const RES = { win: 'Victoire', loss: 'Défaite', draw: 'Égalité' }
const shown = computed(() => game.value ?? props.journal)
const now = computed(() => summary(shown.value.rounds))
const rows = computed<RoundLog[]>(() => [...shown.value.rounds].reverse())
const max = computed(() => Math.max(1, ...rows.value.flatMap(x => [x.dealt, x.taken])))
const all = computed(() => [...props.games].reverse())
const kept = computed(() => props.games.filter(g => diff.value === 'tout' || g.difficulty === diff.value))
const o = computed(() => overall(kept.value))
const rounds = computed(() => kept.value.flatMap(g => g.rounds))
const comps = computed(() => byComp(kept.value).slice(0, 12)), traits = computed(() => byTrait(rounds.value)), crea = computed(() => byCreature(rounds.value).filter(c => BY_ID[c.id]))
const crea1 = computed(() => byCreature(shown.value.rounds).filter(c => BY_ID[c.id]))
const date = (t: number) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const last = (g: GameLog) => g.rounds[g.rounds.length - 1]
function go(t: typeof tab.value) { tab.value = t; game.value = null; open.value = null }
const sure = ref(false)
function clear() { if (!sure.value) { sure.value = true; setTimeout(() => { sure.value = false }, 3000); return } sure.value = false; emit('clear') }
</script>
<template>
  <div class="veil" @click.self="$emit('close')"><div class="box" role="dialog" aria-label="Historique et statistiques">
    <div class="top"><div class="tabs">
      <button :aria-pressed="tab === 'partie'" @click="go('partie')">Partie</button><button :aria-pressed="tab === 'histo'" @click="go('histo')">Historique</button><button :aria-pressed="tab === 'stats'" @click="go('stats')">Stats</button>
    </div><button class="x" aria-label="Fermer" @click="$emit('close')">×</button></div>

    <div v-if="tab === 'partie' || game" class="scroll">
      <button v-if="game" class="back" @click="game = null">‹ Retour à l’historique</button>
      <h3 v-if="game">{{ rank(game.place) }} · {{ DIFFICULTIES[game.difficulty]?.name }}</h3>
      <p v-if="!rows.length" class="note">Joue une manche, et ses chiffres apparaîtront ici.</p>
      <template v-else>
        <dl><div><dt>Dégâts infligés</dt><dd>{{ n(now.dealt) }}</dd></div><div><dt>Par manche</dt><dd>{{ n(now.perRound) }}</dd></div><div><dt>Dégâts reçus</dt><dd>{{ n(now.taken) }}</dd></div>
          <div><dt>Victoires</dt><dd>{{ now.wins }}/{{ now.fights }}</dd></div><div><dt>Meilleure série</dt><dd>{{ now.bestStreak }}</dd></div><div><dt>PV perdus</dt><dd>{{ now.lost }}</dd></div></dl>
        <h3>Manche par manche</h3>
        <p class="note"><i class="k a" /> infligés <i class="k b" /> reçus. Touche une manche pour le détail.</p>
        <template v-for="x in rows" :key="x.r">
          <button class="round" :aria-expanded="open === x.r" @click="open = open === x.r ? null : x.r">
            <b>{{ x.r }}</b><span><em :class="x.res">{{ RES[x.res] }}</em> contre {{ x.foe }}<template v-if="x.lost">, −{{ x.lost }} PV</template></span>
            <span class="bars"><span><i class="a" :style="{ width: x.dealt / max * 100 + '%' }" /></span><u>{{ n(x.dealt) }}</u><span><i class="b" :style="{ width: x.taken / max * 100 + '%' }" /></span><u>{{ n(x.taken) }}</u></span>
          </button>
          <div v-if="open === x.r" class="detail"><p class="note">{{ x.traits.map(t => `${TRAITS[t.id].name} ${t.n}`).join(', ') || 'Aucune synergie active' }}</p><RoundDamage :round="x" /></div>
        </template>
        <h3>Tes créatures</h3>
        <table><thead><tr><th>Créature</th><th>Total</th><th>Par manche</th><th>K.-O.</th></tr></thead><tbody><tr v-for="c in crea1" :key="c.id"><td><span class="pic"><Creature :id="c.id" :star="1" /></span>{{ BY_ID[c.id].names[0] }}</td><td>{{ n(c.dealt) }}</td><td>{{ n(c.dealt / c.fights) }}</td><td>{{ c.kills }}</td></tr></tbody></table>
      </template>
    </div>

    <div v-else-if="tab === 'histo'" class="scroll">
      <p v-if="!all.length" class="note">Aucune partie terminée pour l’instant. La première s’ajoutera ici à la fin.</p>
      <button v-for="g in all" :key="g.end" class="game" @click="game = g; open = null">
        <span class="line"><b :class="{ gold: g.place === 1 }">{{ rank(g.place) }}</b><small>{{ date(g.end) }}</small></span>
        <small>{{ DIFFICULTIES[g.difficulty]?.name }} · {{ g.last }} manches · niveau {{ g.level }} · {{ n(summary(g.rounds).dealt) }} dégâts</small>
        <span class="team"><span v-for="(u, i) in last(g)?.units.filter(u => BY_ID[u.id])" :key="i" class="pic"><Creature :id="u.id" :star="u.star" /></span></span>
      </button>
      <button v-if="all.length" class="back" @click="clear">{{ sure ? 'Confirmer : tout effacer ?' : 'Effacer l’historique' }}</button>
    </div>

    <div v-else class="scroll">
      <div class="filter" role="group" aria-label="Difficulté"><button :aria-pressed="diff === 'tout'" @click="diff = 'tout'">Tout</button><button v-for="(d, k) in DIFFICULTIES" :key="k" :aria-pressed="diff === k" @click="diff = k">{{ d.name }}</button></div>
      <p v-if="!kept.length" class="note">Aucune partie à ce niveau pour l’instant.</p>
      <template v-else>
        <dl><div><dt>Parties</dt><dd>{{ o.games }}</dd></div><div><dt>Place moyenne</dt><dd>{{ o.games ? o.place.toFixed(1).replace('.', ',') : '–' }}</dd></div><div><dt>Parties gagnées</dt><dd>{{ pct(o.first, o.games) }}</dd></div>
          <div><dt>Top 4</dt><dd>{{ pct(o.top4, o.games) }}</dd></div><div><dt>Combats gagnés</dt><dd>{{ pct(o.all.wins, o.all.fights) }}</dd></div><div><dt>Meilleure place</dt><dd>{{ o.best || '–' }}</dd></div>
          <div><dt>Dégâts au total</dt><dd>{{ n(o.all.dealt) }}</dd></div><div><dt>Par manche</dt><dd>{{ n(o.all.perRound) }}</dd></div><div><dt>Record d’une manche</dt><dd>{{ n(o.all.record) }}</dd></div></dl>
        <p v-if="o.dropped" class="note">{{ o.dropped }} partie{{ o.dropped > 1 ? 's' : '' }} abandonnée{{ o.dropped > 1 ? 's' : '' }} : comptée{{ o.dropped > 1 ? 's' : '' }} dans les combats, pas dans les places.</p>
        <h3>Compositions</h3><p class="note">Les deux synergies principales de ton équipe finale.</p>
        <table><thead><tr><th>Composition</th><th>Parties</th><th>Place</th><th>Combats gagnés</th></tr></thead><tbody><tr v-for="c in comps" :key="c.ids.join()"><td>{{ c.ids.map(i => TRAITS[i].name).join(' + ') || 'Sans synergie' }}</td><td>{{ c.games }}</td><td>{{ (c.places / c.games).toFixed(1).replace('.', ',') }}</td><td>{{ pct(c.wins, c.fights) }}</td></tr></tbody></table>
        <h3>Synergies</h3>
        <table><thead><tr><th>Synergie</th><th>Combats</th><th>Gagnés</th></tr></thead><tbody><tr v-for="t in traits" :key="t.id + t.lvl"><td>{{ TRAITS[t.id].name }}, palier {{ t.lvl }}</td><td>{{ t.fights }}</td><td>{{ pct(t.wins, t.fights) }}</td></tr></tbody></table>
        <h3>Créatures</h3>
        <table><thead><tr><th>Créature</th><th>Combats</th><th>Gagnés</th><th>Dégâts/manche</th></tr></thead><tbody><tr v-for="c in crea" :key="c.id"><td><span class="pic"><Creature :id="c.id" :star="1" /></span>{{ BY_ID[c.id].names[0] }}</td><td>{{ c.fights }}</td><td>{{ pct(c.wins, c.fights) }}</td><td>{{ n(c.dealt / c.fights) }}</td></tr></tbody></table>
      </template>
    </div>
  </div></div>
</template>
<style scoped>
.veil { position: fixed; inset: 0; background: #0a262ecc; display: grid; place-items: center; padding: 10px; z-index: 8 }
.box { background: var(--sand); color: var(--ink); border-radius: 14px; width: min(760px, 100%); height: min(860px, 94dvh); display: flex; flex-direction: column; overflow: hidden }
.top { display: flex; gap: 6px; padding: 10px } .tabs { flex: 1; display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px }
button { min-height: 44px; border-radius: 8px; background: var(--sand2); font-weight: 600; font-size: 15px } [aria-pressed=true] { background: var(--ink); color: #fff } .x { width: 44px; font-size: 26px }
.scroll { overflow-y: auto; padding: 0 10px 16px; flex: 1 } .note { font-size: 13px; color: var(--mut); margin: 4px 0 8px } h3 { margin: 18px 0 4px; font-size: 18px }
dl { margin: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px } dl div { background: var(--card); border-radius: 8px; padding: 7px 8px } dt { font-size: 12px; color: var(--mut); line-height: 1.15 } dd { margin: 2px 0 0; font-weight: 700; font-size: 19px }
.k { display: inline-block; width: 10px; height: 10px; border-radius: 2px } i.a { background: var(--coral) } i.b { background: #3f7f8e }
.round { width: 100%; background: var(--card); display: grid; grid-template-columns: 26px 1fr; gap: 2px 6px; padding: 7px 9px; margin-top: 5px; text-align: left; font-weight: 450; font-size: 14px } .round em { font-style: normal; font-weight: 700 } .win { color: #2c7a45 } .loss { color: #a5341c }
.bars { grid-column: 2; display: grid; grid-template-columns: 1fr 52px; gap: 2px 8px; align-items: center } .bars i { display: block; height: 7px; border-radius: 0 3px 3px 0; min-width: 2px } .bars u { text-decoration: none; font-size: 12px; text-align: right; font-variant-numeric: tabular-nums }
.detail { background: var(--card); border-radius: 8px; padding: 6px 10px 10px; margin-top: 2px }
.game { width: 100%; background: var(--card); padding: 9px 11px; margin-bottom: 6px; text-align: left; display: grid; gap: 4px; font-weight: 450 } .line { display: flex; justify-content: space-between; align-items: baseline } .line b { font-size: 17px } .gold { color: #8a5a00 } small { font-size: 12.5px; color: var(--mut) } .team { display: flex; flex-wrap: wrap; gap: 3px }
.pic { display: inline-block; width: 30px; height: 30px; vertical-align: middle; margin-right: 6px } .team .pic { margin: 0 }
.back { width: 100%; margin-top: 6px } .filter { display: grid; grid-template-columns: repeat(4, 1fr); gap: 5px; margin-bottom: 10px } .filter button { font-size: 13px }
table { width: 100%; border-collapse: collapse; font-size: 13.5px } th { text-align: right; font-weight: 500; font-size: 12px; color: var(--mut); vertical-align: bottom } td { text-align: right; padding: 5px 0 5px 6px; border-top: 1px solid var(--sand2); font-variant-numeric: tabular-nums } th:first-child, td:first-child { text-align: left; padding-left: 0 }
</style>
