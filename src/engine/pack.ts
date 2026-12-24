// Pack de contenu facultatif : public/pack/pack.json remplace noms, synergies et images, sans toucher au code.
import { CREATURES, TRAITS, type Creature, type TraitId } from './data'

export interface Pack {
  traits?: Record<string, { name?: string; text?: string; color?: string }>
  creatures?: Record<string, { names?: string[]; traits?: string[]; images?: string[] }>
}
const three = (v: unknown): v is [string, string, string] => Array.isArray(v) && v.length === 3 && v.every(x => typeof x === 'string' && x)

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
    if (c.images) three(c.images) ? cur.images = c.images.map(s => /^(https?:|data:|\/)/.test(s) ? s : `/pack/${s}`) as [string, string, string] : bad.push(`${id} : il faut 3 images`)
    if (c.traits) c.traits.length && c.traits.every(t => t in TRAITS) ? cur.traits = [...new Set(c.traits)] as TraitId[] : bad.push(`${id} : synergie inconnue dans [${c.traits.join(', ')}]`)
  }
  return bad
}

export async function loadPack() {
  try {
    const r = await fetch('/pack/pack.json')
    // Sans pack, le serveur de développement renvoie la page HTML.
    if (!r.ok || !r.headers.get('content-type')?.includes('json')) return
    for (const m of applyPack(await r.json())) console.warn(`[pack] ${m}`)
  } catch (e) { console.warn('[pack] pack.json illisible, contenu d’origine conservé.', e) }
}
