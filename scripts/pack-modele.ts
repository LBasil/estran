// npm run pack:modele : écrit un pack.json complet, à modifier.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { CREATURES, TRAITS } from '../src/engine/data'
const file = 'public/pack/pack.json'
if (existsSync(file)) { console.error(`${file} existe déjà : je n’y touche pas.`); process.exit(1) }
mkdirSync('public/pack', { recursive: true })
writeFileSync(file, JSON.stringify({
  traits: Object.fromEntries(Object.values(TRAITS).map(t => [t.id, { name: t.name, text: t.text, color: t.color }])),
  creatures: Object.fromEntries(CREATURES.map(c => [c.id, { names: c.names, traits: c.traits }])),
}, null, 2) + '\n')
console.log(`${file} créé : ${CREATURES.length} créatures, ${Object.keys(TRAITS).length} synergies.`)
