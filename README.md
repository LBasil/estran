# Estran

Auto-battler de bord de mer en Vue 3 + TypeScript, contre sept IA. Tout tourne dans le navigateur, sans serveur.

## Lancer

```bash
npm install
npm run dev      # développement
npm test         # tests du moteur
npm run sim 300  # 300 parties entre IA, avec taux de victoire par créature et synergie
npm run build    # site statique dans dist/
```

## Déployer sur Vercel

Importer le dépôt dans Vercel : le préréglage Vite est détecté, aucun réglage à faire.

## Organisation

| Fichier | Rôle |
| --- | --- |
| `src/engine/data.ts` | Créatures, synergies, probabilités, économie |
| `src/engine/combat.ts` | Combat déterministe, sans dépendance à l'affichage |
| `src/engine/game.ts` | Boutique, mues, niveaux, appariements, vies |
| `src/engine/ai.ts` | Quatre styles d'IA |
| `src/art/creature.ts` | Dessins SVG originaux |
| `src/App.vue`, `src/components/` | Interface |

## Modifier les créatures

Chaque entrée de `CREATURES` dans `data.ts` contient les trois noms, les synergies, les stats et le pouvoir.
Le champ facultatif `images` remplace le dessin par trois fichiers placés dans `public/` :

```ts
images: ['/sprites/pincou-1.png', '/sprites/pincou-2.png', '/sprites/pincou-3.png']
```

Garde l'`id` : les parties sauvegardées s'en servent.
