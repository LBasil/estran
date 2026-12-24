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

## Remplacer le contenu avec un pack

```bash
npm run pack:modele   # crée public/pack/pack.json avec tout le contenu actuel
```

### Avec l'éditeur

Dépose tes images dans `public/pack/`, puis ouvre `/editeur.html` (en local ou sur le site déployé). Tu choisis images, noms et synergies à l'écran, tu essaies le résultat dans le jeu, puis tu copies le contenu dans `public/pack/pack.json`. Le brouillon reste dans ton navigateur.

### À la main

Modifie `pack.json` et dépose tes images à côté, dans `public/pack/` :

```json
{
  "traits": { "ecume": { "name": "Nouveau nom", "color": "#3f9fb5" } },
  "creatures": {
    "pincou": {
      "names": ["Forme 1", "Forme 2", "Forme 3"],
      "traits": ["roche", "pince"],
      "images": ["forme1.png", "forme2.png", "forme3.png"]
    }
  }
}
```

- Garde les identifiants (`pincou`, `ecume`…) : le jeu et les sauvegardes s'en servent.
- Tout est facultatif. Ce qui manque garde sa version d'origine, et une image introuvable laisse place au dessin.
- Les images sont mieux carrées, sur fond transparent, tournées vers la droite. Les ennemis sont retournés.
- Une entrée invalide est ignorée et signalée dans la console du navigateur.
- Les effets des synergies, les stats et les pouvoirs se règlent dans `src/engine/data.ts`.
