// Pack de contenu facultatif : public/pack/pack.json remplace noms, synergies et images, sans toucher au code.
import { CREATURES, refitTraits, TRAITS, type Creature, type TraitId } from './data'

export interface Pack {
  traits?: Record<string, { name?: string; text?: string; color?: string }>
  creatures?: Record<string, { names?: string[]; traits?: string[]; images?: string[] }>
}
const three = (v: unknown): v is [string, string, string] => Array.isArray(v) && v.length === 3 && v.every(x => typeof x === 'string' && x)

/** Une image vide garde le dessin d'origine pour cette forme. */
const threeImages = (v: unknown): v is [string, string, string] => Array.isArray(v) && v.length === 3 && v.every(x => typeof x === 'string')

/** Applique le pack et renvoie la liste des entrées ignorées, avec la raison. */
export function applyPack(pack: Pack): string[] {
  const bad: string[] = []
  for (const [id, t] of Object.entries(pack.traits ?? {})) {
    const cur = TRAITS[id as TraitId]
    if (!cur) { bad.push(`Synergie inconnue : ${id}`); continue }
    if (t.name) cur.name = t.name
    if (t.text) cur.text = t.text
    if (t.color) cur.color = t.color
  }
  for (const [id, c] of Object.entries(pack.creatures ?? {})) {
    const cur: Creature | undefined = CREATURES.find(x => x.id === id)
    if (!cur) { bad.push(`Créature inconnue : ${id}`); continue }
    if (c.names) three(c.names) ? cur.names = c.names : bad.push(`${id} : il faut 3 noms`)
    if (c.images) threeImages(c.images) ? cur.images = c.images.map(s => !s || /^(https?:|data:|\/)/.test(s) ? s : `/pack/${s}`) as [string, string, string] : bad.push(`${id} : il faut 3 images`)
    if (c.traits) c.traits.length && c.traits.every(t => t in TRAITS) ? cur.traits = [...new Set(c.traits)] as TraitId[] : bad.push(`${id} : synergie inconnue dans [${c.traits.join(', ')}]`)
  }
  refitTraits()
  return bad
}

/** Pack en cours d'essai, posé par l'éditeur dans ce navigateur seulement. */
export const TRIAL_KEY = 'estran-pack-essai'

export async function loadPack() {
  try {
    const trial = localStorage.getItem(TRIAL_KEY)
    if (trial) { for (const m of applyPack(JSON.parse(trial))) console.warn(`[pack] ${m}`); return }
  } catch { /* essai illisible ou stockage bloqué : on charge le pack du dépôt */ }
  try {
    const r = await fetch('/pack/pack.json')
    // Sans pack, le serveur de développement renvoie la page HTML.
    if (!r.ok || !r.headers.get('content-type')?.includes('json')) return
    for (const m of applyPack(await r.json())) console.warn(`[pack] ${m}`)
  } catch (e) { console.warn('[pack] pack.json illisible, contenu d’origine conservé.', e) }
}
