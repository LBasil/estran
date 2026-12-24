<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { BY_ID, type Star } from '../engine/data'
import { creatureSvg } from '../art/creature'
const props = defineProps<{ id: string; star: Star; flip?: boolean }>()
const d = computed(() => BY_ID[props.id])
const src = computed(() => d.value.images?.[props.star - 1])
// Image absente ou cassée : on revient au dessin d’origine.
const broken = ref(false)
watch(src, () => { broken.value = false })
</script>
<template>
  <img v-if="src && !broken" class="cr" :class="{ flip }" :src="src" :alt="d.names[star - 1]" draggable="false" @error="broken = true" />
  <svg v-else class="cr" :class="{ flip }" viewBox="0 0 100 100" role="img" :aria-label="d.names[star - 1]" v-html="creatureSvg(d, star)" />
</template>
<style scoped>
.cr { width: 100%; height: 100%; display: block; object-fit: contain; pointer-events: none; overflow: visible }
.flip { transform: scaleX(-1) }
</style>
