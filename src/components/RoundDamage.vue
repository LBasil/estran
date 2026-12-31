<script setup lang="ts">
import { computed } from 'vue'
import Creature from './Creature.vue'
import { BY_ID } from '../engine/data'
import type { RoundLog } from '../engine/stats'
const props = defineProps<{ round: RoundLog }>()
const list = computed(() => props.round.units.filter(u => BY_ID[u.id]))
const max = computed(() => Math.max(1, ...list.value.map(u => u.dealt)))
const n = (v: number) => v.toLocaleString('fr-FR')
</script>
<template>
  <div class="rd">
    <p>Dégâts infligés : <b>{{ n(round.dealt) }}</b> · reçus : <b>{{ n(round.taken) }}</b></p>
    <div v-for="(u, i) in list" :key="i" class="row">
      <div class="pic"><Creature :id="u.id" :star="u.star" /></div>
      <div class="mid"><span>{{ BY_ID[u.id].names[u.star - 1] }}<small v-if="u.kills"> · {{ u.kills }} K.-O.</small></span><i :style="{ width: u.dealt / max * 100 + '%' }" /></div>
      <b>{{ n(u.dealt) }}</b>
    </div>
  </div>
</template>
<style scoped>
.rd { display: grid; gap: 4px; font-size: 14px } .row { display: grid; grid-template-columns: 30px 1fr auto; gap: 8px; align-items: center } .pic { width: 30px; height: 30px }
.mid { min-width: 0 } .mid span { display: block; font-size: 13px; line-height: 1.2 } .mid i { display: block; height: 6px; border-radius: 0 3px 3px 0; background: var(--coral); min-width: 2px } small { color: var(--mut) } b { font-variant-numeric: tabular-nums }
</style>
