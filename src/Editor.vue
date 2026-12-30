<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import files from 'virtual:pack-images'
import { COST_COLORS, CREATURES, effectsOf, fitTiers, ROLES, TRAITS, type Star, type TraitId } from './engine/data'
import { TRIAL_KEY, type Pack } from './engine/pack'
import { creatureSvg } from './art/creature'

interface Draft { traits: Record<string, { name: string; text: string; color: string }>; creatures: Record<string, { names: string[]; traits: string[]; images: string[] }> }
const KEY = 'estran-pack-brouillon'
const ALL = Object.keys(TRAITS) as TraitId[]
const NAT = ALL.slice(0, 6), JOB = ALL.slice(6)
const get = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const put = (k: string, v: string | null) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); return true } catch { return false } }

const origin = (): Draft => ({
  traits: Object.fromEntries(ALL.map(t => [t, { name: TRAITS[t].name, text: TRAITS[t].text, color: TRAITS[t].color }])),
  creatures: Object.fromEntries(CREATURES.map(c => [c.id, { names: [...c.names], traits: [...c.traits], images: ['', '', ''] }])),
})
const arr3 = (v: unknown): v is string[] => Array.isArray(v) && v.length === 3 && v.every(x => typeof x === 'string')
function merge(p: Pack): Draft {
  const d = origin()
  for (const [k, t] of Object.entries(p.traits ?? {})) if (d.traits[k]) for (const f of ['name', 'text', 'color'] as const) if (typeof t[f] === 'string') d.traits[k][f] = t[f]!
  for (const [k, c] of Object.entries(p.creatures ?? {})) {
    const o = d.creatures[k]; if (!o) continue
    if (arr3(c.names)) o.names = [...c.names]
    if (arr3(c.images)) o.images = [...c.images]
    if (Array.isArray(c.traits)) o.traits = c.traits.filter(t => t in TRAITS)
  }
  return d
}
const draft = reactive<Draft>(origin())
const setDraft = (d: Draft) => { Object.assign(draft.traits, d.traits); Object.assign(draft.creatures, d.creatures) }
async function repoPack(): Promise<Pack> {
  try { const r = await fetch('/pack/pack.json'); return r.ok && r.headers.get('content-type')?.includes('json') ? await r.json() : {} } catch { return {} }
}
const ready = ref(false)
;(async () => {
  let p: Pack | null = null
  try { p = JSON.parse(get(KEY) ?? 'null') } catch { /* brouillon illisible */ }
  setDraft(merge(p ?? await repoPack())); ready.value = true
})()

/** Seules les différences avec le jeu d'origine sont exportées. */
const pack = computed<Pack>(() => {
  const o = origin(), out: Required<Pack> = { traits: {}, creatures: {} }
  for (const t of ALL) {
    const a = draft.traits[t], b = o.traits[t], x: Record<string, string> = {}
    for (const f of ['name', 'text', 'color'] as const) if (a[f].trim() && a[f] !== b[f]) x[f] = a[f].trim()
    if (Object.keys(x).length) out.traits[t] = x
  }
  for (const c of CREATURES) {
    const a = draft.creatures[c.id], b = o.creatures[c.id], x: NonNullable<Pack['creatures']>[string] = {}
    if (a.names.some((n, i) => n.trim() && n !== b.names[i])) x.names = a.names.map((n, i) => n.trim() || b.names[i])
    if (a.traits.length && [...a.traits].sort().join() !== [...b.traits].sort().join()) x.traits = [...a.traits]
    if (a.images.some(Boolean)) x.images = [...a.images]
    if (Object.keys(x).length) out.creatures[c.id] = x
  }
  return out
})
const json = computed(() => JSON.stringify(pack.value, null, 2))
const trial = ref(!!get(TRIAL_KEY))
watch(json, v => { if (!ready.value) return; put(KEY, v); if (trial.value) put(TRIAL_KEY, v) })

const count = computed(() => Object.fromEntries(ALL.map(t => [t, CREATURES.filter(c => draft.creatures[c.id].traits.includes(t)).length])))
const tiers = computed(() => Object.fromEntries(ALL.map(t => [t, fitTiers(t, count.value[t])])))
const missing = computed(() => new Set(CREATURES.flatMap(c => draft.creatures[c.id].images).filter(f => f && !files.includes(f) && !/^(https?:|data:|\/)/.test(f))))
const issues = computed(() => {
  const out: string[] = []
  for (const t of ALL) {
    const n = count.value[t], name = draft.traits[t].name
    if (n < tiers.value[t].steps[0]) out.push(`${name} ne s’activera jamais : ${n} créature${n > 1 ? 's' : ''}, il en faut ${tiers.value[t].steps[0]}.`)
  }
  for (const c of CREATURES) {
    const d = draft.creatures[c.id], k = d.images.filter(Boolean).length
    if (!d.traits.length) out.push(`${d.names[0]} n’a aucune synergie : celles d’origine seront gardées.`)
    if (d.traits.length > 3) out.push(`${d.names[0]} a ${d.traits.length} synergies : la carte sera trop chargée au-delà de 3.`)
    if (k && k < 3) out.push(`${d.names[0]} : ${k} image${k > 1 ? 's' : ''} sur 3, le reste garde le dessin.`)
  }
  for (const f of missing.value) out.push(`Image introuvable dans public/pack : ${f}`)
  return out
})
const done = computed(() => CREATURES.filter(c => draft.creatures[c.id].images.every(Boolean)).length)
const used = computed(() => new Set(CREATURES.flatMap(c => draft.creatures[c.id].images).filter(Boolean)))

const url = (f: string) => /^(https?:|data:|\/)/.test(f) ? f : `/pack/${f}`
const pickFor = ref<{ id: string; k: number } | null>(null)
const q = ref('')
const found = computed(() => files.filter(f => f.toLowerCase().includes(q.value.trim().toLowerCase())))
function open(id: string, k: number) { pickFor.value = { id, k }; q.value = '' }
function choose(f: string) {
  const p = pickFor.value; if (!p) return
  draft.creatures[p.id].images[p.k] = f
  pickFor.value = f && p.k < 2 && !draft.creatures[p.id].images[p.k + 1] ? { id: p.id, k: p.k + 1 } : null
  q.value = ''
}
function toggle(id: string, t: string) { const c = draft.creatures[id]; c.traits = c.traits.includes(t) ? c.traits.filter(x => x !== t) : [...c.traits, t] }

const msg = ref(''); let mt = 0
const say = (s: string) => { msg.value = s; clearTimeout(mt); mt = window.setTimeout(() => { msg.value = '' }, 2600) }
const showJson = ref(false)
async function copy() {
  try { await navigator.clipboard.writeText(json.value); say('Copié. Colle-le dans public/pack/pack.json.') }
  catch { showJson.value = true; say('Copie bloquée : sélectionne le texte affiché.') }
}
function tryIt() { if (put(TRIAL_KEY, json.value)) location.href = '/'; else say('Ton navigateur bloque le stockage : essai impossible.') }
function stop() { put(TRIAL_KEY, null); trial.value = false; say('Essai arrêté : le jeu reprend le pack du dépôt.') }
const sure = ref(false)
async function reset() {
  if (!sure.value) { sure.value = true; setTimeout(() => { sure.value = false }, 3000); return }
  sure.value = false; setDraft(merge(await repoPack())); say('Brouillon remplacé par le pack du dépôt.')
}
</script>

<template>
  <main>
    <header>
      <h1>Éditeur de pack</h1>
      <p>{{ done }} créatures sur {{ CREATURES.length }} ont leurs trois images. Ton brouillon est gardé dans ce navigateur.</p>
      <div class="acts">
        <button class="btn go" @click="tryIt">Essayer dans le jeu</button>
        <button class="btn" @click="copy">Copier pack.json</button>
        <button v-if="trial" class="btn" @click="stop">Arrêter l’essai</button>
        <button class="btn" @click="reset">{{ sure ? 'Confirmer ?' : 'Réinitialiser' }}</button>
      </div>
    </header>

    <p v-if="!files.length" class="note">Aucune image dans <code>public/pack/</code>. Ajoute tes fichiers, puis relance le serveur ou redéploie le site.</p>
    <details v-if="issues.length" class="note" open><summary>{{ issues.length }} point{{ issues.length > 1 ? 's' : '' }} à vérifier</summary><ul><li v-for="i in issues" :key="i">{{ i }}</li></ul></details>
    <textarea v-if="showJson" class="json" readonly :value="json" aria-label="Contenu de pack.json" @focus="($event.target as HTMLTextAreaElement).select()" />

    <h2>Synergies</h2>
    <p class="sub">L’effet reste celui du jeu, et les paliers s’adaptent au nombre de membres. Tu changes le nom, la couleur et la description.</p>
    <div class="traits">
      <div v-for="t in ALL" :key="t" class="trait">
        <input type="color" v-model="draft.traits[t].color" :aria-label="`Couleur de ${TRAITS[t].name}`" />
        <input v-model="draft.traits[t].name" maxlength="14" :aria-label="`Nom de ${TRAITS[t].name}`" />
        <span class="n">{{ count[t] }}</span>
        <input class="wide" v-model="draft.traits[t].text" :aria-label="`Description de ${TRAITS[t].name}`" />
        <small>Origine : {{ TRAITS[t].name }} · {{ tiers[t].steps.map((s, i) => `${s} : ${effectsOf(t, tiers[t])[i]}`).join(' · ') }}</small>
      </div>
    </div>

    <h2>Créatures</h2>
    <div class="list">
      <section v-for="c in CREATURES" :key="c.id" :style="{ '--c': COST_COLORS[c.cost] }">
        <p class="meta"><b>{{ c.cost }} perle{{ c.cost > 1 ? 's' : '' }}</b> · {{ ROLES[c.role].name }} · {{ c.ability.name }}<span>{{ c.id }}</span></p>
        <div class="forms">
          <div v-for="k in 3" :key="k">
            <button class="img" :aria-label="`Image de la forme ${k} de ${draft.creatures[c.id].names[0]}`" @click="open(c.id, k - 1)">
              <img v-if="draft.creatures[c.id].images[k - 1]" :src="url(draft.creatures[c.id].images[k - 1])" alt="" />
              <svg v-else viewBox="0 0 100 100" v-html="creatureSvg(c, k as Star)" />
            </button>
            <input v-model="draft.creatures[c.id].names[k - 1]" maxlength="18" :aria-label="`Nom de la forme ${k}`" />
          </div>
        </div>
        <div v-for="(g, i) in [NAT, JOB]" :key="i" class="chips">
          <button v-for="t in g" :key="t" :aria-pressed="draft.creatures[c.id].traits.includes(t)" :style="{ '--t': draft.traits[t].color }" @click="toggle(c.id, t)">{{ draft.traits[t].name || TRAITS[t].name }}</button>
        </div>
      </section>
    </div>

    <div v-if="pickFor" class="veil" @click.self="pickFor = null" @keydown.esc="pickFor = null">
      <div class="modal" role="dialog" aria-label="Choisir une image">
        <div class="mh"><b>{{ draft.creatures[pickFor.id].names[0] }}, forme {{ pickFor.k + 1 }}</b><button class="x" aria-label="Fermer" @click="pickFor = null">×</button></div>
        <input v-model="q" type="search" placeholder="Rechercher un fichier" aria-label="Rechercher un fichier" />
        <div class="grid">
          <button v-if="draft.creatures[pickFor.id].images[pickFor.k]" @click="choose('')"><span class="none">Dessin d’origine</span></button>
          <button v-for="f in found" :key="f" :class="{ used: used.has(f) }" @click="choose(f)"><img :src="url(f)" alt="" loading="lazy" /><small>{{ f.replace(/\.\w+$/, '') }}</small></button>
          <p v-if="!found.length">Aucune image ne correspond.</p>
        </div>
      </div>
    </div>
    <div v-if="msg" class="toast" role="status">{{ msg }}</div>
  </main>
</template>

<style scoped>
main { max-width: 1100px; margin: 0 auto; padding: 16px 12px 60px; color: var(--foam) }
h1 { margin: 0; font-size: 30px; color: #fff } h2 { font-size: 22px; margin: 26px 0 8px; color: #fff } .sub { font-size: 14px; margin-bottom: 10px }
.acts { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0 }
.btn { min-height: 44px; padding: 0 16px; border-radius: 8px; background: var(--sand2); color: var(--ink); font-weight: 650 } .btn.go { background: var(--coral); color: #fff }
.note { background: var(--sand); color: var(--ink); border-radius: 8px; padding: 10px 14px; font-size: 14px; margin-top: 8px } .note ul { margin: 6px 0 0; padding-left: 18px } summary { cursor: pointer; font-weight: 650 }
.json { width: 100%; height: 200px; margin-top: 10px; font: 13px ui-monospace, monospace; border-radius: 8px; padding: 10px }
input { font: inherit; font-size: 16px; color: var(--ink); background: var(--card); border: 1px solid #c9b88f; border-radius: 6px; padding: 6px 8px; min-width: 0; width: 100% }
.traits, .list { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 330px), 1fr)); gap: 10px }
.trait, section { background: var(--sand); color: var(--ink); border-radius: 10px; padding: 10px }
.trait { display: grid; grid-template-columns: 44px 1fr 26px; gap: 6px; align-items: center } .trait input[type=color] { height: 38px; padding: 2px } .trait .wide, .trait small { grid-column: 1 / -1 } .trait .wide { font-size: 14px } small { font-size: 12px; color: var(--mut) } .n { text-align: center; font-weight: 700 }
section { border-top: 5px solid var(--c) } .meta { font-size: 13px; display: flex; gap: 5px } .meta span { margin-left: auto; color: var(--mut) }
.forms { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 8px 0 } .forms input { font-size: 14px; padding: 5px 6px; margin-top: 4px }
.img { width: 100%; aspect-ratio: 1; background: var(--card); border-radius: 8px; border: 1px dashed #b3a27c; padding: 6px } .img img, .img svg { width: 100%; height: 100%; object-fit: contain; display: block }
.chips { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 6px } .chips button { min-height: 32px; padding: 0 9px; border-radius: 6px; font-size: 13px; background: var(--sand2); color: var(--mut) } .chips [aria-pressed=true] { background: var(--card); color: var(--ink); font-weight: 650; box-shadow: inset 5px 0 0 var(--t), 0 0 0 1px var(--t); padding-left: 13px }
.veil { position: fixed; inset: 0; background: #0a262ecc; display: grid; place-items: center; padding: 12px; z-index: 5 }
.modal { background: var(--sand); color: var(--ink); border-radius: 12px; padding: 12px; width: min(720px, 100%); height: min(680px, 92dvh); display: flex; flex-direction: column; gap: 10px } .mh { display: flex; justify-content: space-between; align-items: center } .x { width: 44px; height: 44px; font-size: 26px; background: var(--sand2); border-radius: 8px }
.grid { overflow: auto; display: grid; grid-template-columns: repeat(auto-fill, minmax(84px, 1fr)); gap: 6px; align-content: start; flex: 1 } .grid button { background: var(--card); border-radius: 8px; padding: 4px; overflow: hidden } .grid img { width: 100%; aspect-ratio: 1; object-fit: contain; display: block } .grid small { display: block; overflow-wrap: anywhere; font-size: 11px } .grid .used { opacity: .45 } .none { font-size: 13px }
.toast { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); background: var(--ink); color: #fff; padding: 10px 16px; border-radius: 8px; width: max-content; max-width: 90vw; z-index: 6 }
</style>
