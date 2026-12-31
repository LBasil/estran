<script setup lang="ts">
import { computed, ref } from 'vue'
import Creature from './Creature.vue'
import { BY_ID, COST_COLORS, CREATURES, MAX_LEVEL, ODDS, POOL_SIZE, ROLES, TRAITS, effectsOf, type TraitId } from '../engine/data'
import { copies, type Game } from '../engine/game'

const props = defineProps<{ game: Game }>()
defineEmits<{ close: [] }>()
const me = props.game.players[0]
const tab = ref<'cout' | 'famille'>('cout')
const level = ref(me.level)
const levels = Array.from({ length: MAX_LEVEL - 1 }, (_, i) => i + 2)
const mine = (id: string) => me.units.filter(u => u.id === id).reduce((n, u) => n + copies(u), 0)
const placed = new Set(me.units.filter(u => u.cell !== null).map(u => u.id))
const pct = (v: number) => v === 0 ? '0 %' : v < .01 ? '< 1 %' : `${Math.round(v * 100)} %`
const tiers = computed(() => [1, 2, 3, 4, 5].map(cost => ({
  cost, odds: ODDS[level.value][cost - 1],
  list: CREATURES.filter(c => c.cost === cost).map(c => ({ c, p: props.game.shopChance(me, c.id, level.value), left: props.game.available(me, c.id), mine: mine(c.id) })),
})))
const families = (Object.keys(TRAITS) as TraitId[]).map(t => {
  const list = CREATURES.filter(c => c.traits.includes(t)).sort((a, b) => a.cost - b.cost)
  return { t: TRAITS[t], list, on: list.filter(c => placed.has(c.id)).length, effects: effectsOf(t) }
})
</script>
<template>
  <div class="veil" @click.self="$emit('close')">
    <div class="box" role="dialog" aria-label="Toutes les créatures">
      <div class="top">
        <div class="tabs"><button :aria-pressed="tab === 'cout'" @click="tab = 'cout'">Par coût</button><button :aria-pressed="tab === 'famille'" @click="tab = 'famille'">Par famille</button></div>
        <button class="x" aria-label="Fermer" @click="$emit('close')">×</button>
      </div>

      <template v-if="tab === 'cout'">
        <div class="lv" role="group" aria-label="Niveau"><span>Niveau</span><button v-for="l in levels" :key="l" :aria-pressed="level === l" @click="level = l">{{ l }}</button></div>
        <div class="scroll">
          <p class="note">Le pourcentage est la chance d’en voir au moins un à chaque nouvelle boutique.</p>
          <section v-for="g in tiers" :key="g.cost" :style="{ '--c': COST_COLORS[g.cost] }">
            <h3>{{ g.cost }} perle{{ g.cost > 1 ? 's' : '' }}<span>{{ g.odds }} % par carte</span></h3>
            <div class="grid">
              <div v-for="x in g.list" :key="x.c.id" :class="{ own: x.mine, off: !g.odds }">
                <div class="pic"><Creature :id="x.c.id" :star="1" /></div>
                <b>{{ x.c.names[0] }}</b><em>{{ pct(x.p) }}</em>
                <small>{{ ROLES[x.c.role].name }}</small><small>{{ x.left }}/{{ POOL_SIZE[g.cost] }} dispo</small><small v-if="x.mine" class="me">tu en as {{ x.mine }}</small>
              </div>
            </div>
          </section>
        </div>
      </template>

      <div v-else class="scroll">
        <p class="note">En surbrillance : les créatures que tu as placées.</p>
        <section v-for="f in families" :key="f.t.id" :style="{ '--c': f.t.color }">
          <h3>{{ f.t.name }}<span>{{ f.on }} placée{{ f.on > 1 ? 's' : '' }} sur {{ f.list.length }}</span></h3>
          <p class="fx">{{ f.t.text }} <span v-for="(s, i) in f.t.steps" :key="s" :class="{ lit: f.on >= s }">{{ s }} : {{ f.effects[i] }}</span></p>
          <div class="grid">
            <div v-for="c in f.list" :key="c.id" :class="{ own: placed.has(c.id) }">
              <div class="pic" :style="{ '--c': COST_COLORS[BY_ID[c.id].cost] }"><Creature :id="c.id" :star="1" /></div>
              <b>{{ c.names[0] }}</b><small>{{ c.cost }} perle{{ c.cost > 1 ? 's' : '' }}</small>
            </div>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>
<style scoped>
.veil { position: fixed; inset: 0; background: #0a262ecc; display: grid; place-items: center; padding: 10px; z-index: 8 }
.box { background: var(--sand); color: var(--ink); border-radius: 14px; width: min(760px, 100%); height: min(860px, 94dvh); display: flex; flex-direction: column; overflow: hidden }
.top { display: flex; gap: 8px; padding: 10px } .tabs { flex: 1; display: grid; grid-template-columns: 1fr 1fr; gap: 6px }
button { min-height: 44px; border-radius: 8px; background: var(--sand2); font-weight: 600 } [aria-pressed=true] { background: var(--ink); color: #fff } .x { width: 44px; font-size: 26px }
.lv { display: flex; align-items: center; gap: 5px; padding: 0 10px 8px; font-size: 14px } .lv button { flex: 1; min-height: 40px } .lv span { margin-right: 4px }
.scroll { overflow-y: auto; padding: 0 10px 14px; flex: 1 } .note { font-size: 13px; color: var(--mut) }
h3 { margin: 14px 0 6px; font-size: 17px; border-left: 8px solid var(--c); padding-left: 8px; display: flex; justify-content: space-between } h3 span { font-size: 13px; font-weight: 450; color: var(--mut) }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(98px, 1fr)); gap: 6px }
.grid > div { background: var(--card); border-radius: 8px; padding: 6px 3px; text-align: center; display: flex; flex-direction: column; align-items: center } .own { box-shadow: 0 0 0 2px var(--gold) } .off { opacity: .5 }
.pic { width: 48px; height: 48px; border-bottom: 3px solid var(--c); margin-bottom: 3px } b { font-size: 12px; max-width: 100%; overflow-wrap: anywhere; line-height: 1.15 } em { font-style: normal; font-weight: 750; font-size: 16px } small { font-size: 11px; color: var(--mut) } .me { color: #8a5a00; font-weight: 700 }
.fx { font-size: 13px; margin-bottom: 7px } .fx span { display: inline-block; background: var(--sand2); border-radius: 5px; padding: 1px 6px; margin: 2px 4px 0 0 } .fx .lit { background: var(--ink); color: #fff }
</style>
