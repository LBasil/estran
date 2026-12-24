<script setup lang="ts">
import { computed } from 'vue'
import Creature from './Creature.vue'
import { BY_ID, COST_COLORS, ROLES, TRAITS, type AbilityKind } from '../engine/data'
import type { Fighter } from '../engine/combat'

/** frame force le recalcul en combat, car le combattant est modifié sur place. */
const props = defineProps<{ fighter: Fighter; base?: Fighter; frame?: number; live?: boolean }>()
defineEmits<{ close: [] }>()

const d = computed(() => BY_ID[props.fighter.id])
const role = computed(() => ROLES[d.value.role])
const dec = (n: number) => n.toFixed(2).replace('.', ',')
const KIND: Record<AbilityKind, (v: number) => string> = {
  frappe: v => `Inflige ${v} dégâts magiques à sa cible.`, vague: v => `Inflige ${v} dégâts magiques à la cible et à ses voisins.`,
  soin: v => `Rend ${v} PV à l’allié le plus blessé.`, bouclier: v => `Gagne un bouclier de ${v}.`,
  etourdit: v => `Inflige ${v} dégâts magiques et étourdit la cible.`, salve: v => `Inflige ${v} dégâts magiques aux 3 ennemis les plus proches.`,
  frenesie: v => `Attaque ${v} % plus vite pendant 4 s.`,
}
const power = computed(() => {
  const a = d.value.ability, ap = props.fighter.ap
  return KIND[a.kind](Math.round(a.kind === 'frenesie' ? a.power * (1 + (ap - 1) * .5) : a.power * ap))
})
const stats = computed(() => {
  void props.frame
  const f = props.fighter, b = props.base ?? f
  const row = (name: string, v: number, was: number, show: (n: number) => string = n => String(Math.round(n))) => ({ name, value: show(v), up: v - was > .001 ? `+${show(v - was)}` : '' })
  return [
    props.live ? { name: 'PV', value: `${Math.ceil(f.hp)}/${f.maxHp}`, up: '' } : row('PV', f.maxHp, b.maxHp),
    row('Attaque', f.ad, b.ad), row('Attaques/s', f.as * (1 + f.frenzy), b.as * (1 + b.frenzy), dec), row('Portée', f.range, b.range),
    row('Armure', f.armor, b.armor), row('Résistance', f.mr, b.mr),
    props.live ? { name: 'Mana', value: `${Math.round(f.mana)}/${f.maxMana}`, up: '' } : { name: 'Mana', value: `${f.mana}/${f.maxMana}`, up: f.mana > b.mana ? `+${f.mana - b.mana}` : '' },
    props.live ? { name: 'Dégâts faits', value: String(Math.round(f.dealt)), up: '' } : row('Critique', f.crit * 100, b.crit * 100, n => `${Math.round(n)} %`),
  ]
})
</script>
<template>
  <section class="sheet" :aria-label="`Fiche de ${d.names[fighter.star - 1]}`">
    <div class="head">
      <div class="pic" :style="{ '--c': COST_COLORS[d.cost] }"><Creature :id="d.id" :star="fighter.star" /></div>
      <div class="who">
        <h2>{{ d.names[fighter.star - 1] }}</h2>
        <p><span class="role" :style="{ background: role.color }">{{ role.name }}</span> {{ live ? (fighter.side ? 'Ennemi' : 'Allié') + ' · ' : '' }}mue {{ fighter.star }}</p>
        <p class="tr">{{ d.traits.map(t => TRAITS[t].name).join(', ') }}</p>
      </div>
      <button class="x" aria-label="Fermer la fiche" @click="$emit('close')">×</button>
    </div>
    <dl><div v-for="s in stats" :key="s.name"><dt>{{ s.name }}</dt><dd>{{ s.value }} <i v-if="s.up">{{ s.up }}</i></dd></div></dl>
    <p><b>{{ d.ability.name }}.</b> {{ power }}</p>
    <template v-if="!live">
      <p class="mut">{{ role.text }}</p>
      <div class="acts"><slot /></div>
    </template>
  </section>
</template>
<style scoped>
.sheet { background: var(--sand); color: var(--ink); border-radius: 12px; padding: 10px; display: grid; gap: 8px; font-size: 14px; margin-bottom: 8px }
.head { display: grid; grid-template-columns: 60px 1fr 44px; gap: 10px; align-items: center }
.pic { width: 60px; height: 60px; background: var(--card); border-radius: 8px; border-top: 5px solid var(--c); padding: 3px }
h2 { font-size: 20px; line-height: 1.1 } .tr, .mut { font-size: 13px; color: var(--mut) }
.role { color: #fff; font-weight: 650; border-radius: 5px; padding: 1px 7px; font-size: 13px }
.x { width: 44px; height: 44px; font-size: 26px; align-self: start; border-radius: 8px; background: var(--sand2) }
dl { margin: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 5px }
dl div { background: var(--card); border-radius: 6px; padding: 4px 6px } dt { font-size: 11px; color: var(--mut); white-space: nowrap } dd { margin: 0; font-weight: 650; font-size: 14px; font-variant-numeric: tabular-nums; white-space: nowrap }
dd i { font-style: normal; font-size: 11px; color: #2c7a45 }
.acts { display: flex } .acts :slotted(.btn) { flex: 1 }
</style>
