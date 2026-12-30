// Tout le contenu du jeu est ici : créatures, synergies, probabilités, économie.
export type TraitId =
  | 'ecume' | 'roche' | 'abysse' | 'vent' | 'sel' | 'phare'
  | 'rempart' | 'pince' | 'cracheur' | 'songeur' | 'rodeur'
export type Body = 'crabe' | 'meduse' | 'oiseau' | 'coquille' | 'oursin' | 'poisson' | 'crevette' | 'etoile' | 'poulpe' | 'phoque' | 'baleine'
export type AbilityKind = 'frappe' | 'vague' | 'soin' | 'bouclier' | 'etourdit' | 'salve' | 'frenesie'
export type Star = 1 | 2 | 3
export type Cost = 1 | 2 | 3 | 4 | 5

export type Role = 'tank' | 'melee' | 'tir' | 'mage' | 'rodeur'
export const ROLES: Record<Role, { name: string; text: string; color: string }> = {
  tank: { name: 'Tank', text: 'Encaisse les coups. À placer devant.', color: '#3d5f86' },
  melee: { name: 'Combattant', text: 'Frappe au contact. À placer devant, à côté d’un tank.', color: '#b8402a' },
  tir: { name: 'Tireur', text: 'Attaque de loin, mais fragile. À placer tout derrière.', color: '#5d7322' },
  mage: { name: 'Mage', text: 'Compte sur son pouvoir. À placer derrière les tanks.', color: '#8a3f82' },
  rodeur: { name: 'Assassin', text: 'Frappe fort et vite, mais tient peu. Si sa synergie de bond est active, il saute derrière l’ennemi.', color: '#33444c' },
}

export interface Creature {
  id: string
  role: Role
  /** Un nom par mue. */
  names: [string, string, string]
  cost: Cost
  traits: TraitId[]
  body: Body
  /** Couleurs : corps, détail, accent. */
  colors: [string, string, string]
  hp: number; ad: number; as: number; armor: number; mr: number; range: number
  mana: [start: number, max: number]
  ability: { name: string; kind: AbilityKind; power: number }
  /** Facultatif : tes propres images, une par mue (ex. '/sprites/pincou-1.png'). */
  images?: [string, string, string]
}

export interface Trait { id: TraitId; name: string; steps: number[]; color: string; text: string; effects: string[] }

export const TRAITS: Record<TraitId, Trait> = {
  ecume: { id: 'ecume', name: 'Écume', steps: [2, 4], color: '#3f9fb5', text: 'Les Écumes récupèrent des PV chaque seconde.', effects: ['2,5 % par s', '5 % par s'] },
  roche: { id: 'roche', name: 'Roche', steps: [2, 4], color: '#8a7763', text: 'Les Roches gagnent armure et résistance.', effects: ['+30', '+75'] },
  abysse: { id: 'abysse', name: 'Abysse', steps: [2, 4], color: '#5a4b9a', text: 'Les Abysses se soignent d’une part des dégâts infligés.', effects: ['25 %', '60 %'] },
  vent: { id: 'vent', name: 'Vent', steps: [2, 4], color: '#6fa58c', text: 'Toute l’équipe attaque plus vite.', effects: ['+12 %', '+30 %'] },
  sel: { id: 'sel', name: 'Sel', steps: [2, 4], color: '#c98a9b', text: 'Les attaques des Sels rongent les PV max, en dégâts bruts.', effects: ['1,2 %', '3,5 %'] },
  phare: { id: 'phare', name: 'Phare', steps: [2, 4], color: '#d99a1c', text: 'Toute l’équipe commence avec du mana.', effects: ['+20', '+50'] },
  rempart: { id: 'rempart', name: 'Rempart', steps: [2, 4, 6], color: '#4f6d8f', text: 'Les Remparts gagnent des PV.', effects: ['+180', '+400', '+700'] },
  pince: { id: 'pince', name: 'Pince', steps: [2, 4], color: '#d9583b', text: 'Les Pinces attaquent plus vite.', effects: ['+30 %', '+75 %'] },
  cracheur: { id: 'cracheur', name: 'Cracheur', steps: [2, 4], color: '#7d9434', text: 'Les Cracheurs gagnent des dégâts d’attaque.', effects: ['+35 %', '+80 %'] },
  songeur: { id: 'songeur', name: 'Songeur', steps: [2, 4], color: '#a4579b', text: 'Les Songeurs gagnent de la puissance de pouvoir.', effects: ['+30 %', '+75 %'] },
  rodeur: { id: 'rodeur', name: 'Rôdeur', steps: [2, 3], color: '#3d4a52', text: 'Les Rôdeurs bondissent derrière l’ennemi et font des coups critiques.', effects: ['25 % de critique', '50 % de critique'] },
}

const BASE: Record<Role, Pick<Creature, 'hp' | 'ad' | 'as' | 'armor' | 'mr' | 'range'>> = {
  tank: { hp: 700, ad: 48, as: 0.6, armor: 40, mr: 40, range: 1 },
  melee: { hp: 600, ad: 55, as: 0.75, armor: 30, mr: 30, range: 1 },
  tir: { hp: 480, ad: 52, as: 0.72, armor: 18, mr: 18, range: 4 },
  mage: { hp: 550, ad: 44, as: 0.7, armor: 24, mr: 24, range: 3 },
  rodeur: { hp: 540, ad: 58, as: 0.8, armor: 24, mr: 24, range: 1 },
}
const COST_HP = [0, 1, 1.12, 1.27, 1.48, 1.75]
const COST_AD = [0, 1, 1.08, 1.18, 1.32, 1.5]

function c(
  id: string, names: [string, string, string], cost: Cost, role: Role, body: Body, traits: TraitId[],
  colors: [string, string, string], mana: [number, number], name: string, kind: AbilityKind, power: number,
): Creature {
  const b = BASE[role]
  return { id, role, names, cost, traits, body, colors, mana, ability: { name, kind, power }, ...b, hp: Math.round(b.hp * COST_HP[cost]), ad: Math.round(b.ad * COST_AD[cost]) }
}

export const CREATURES: Creature[] = [
  c('pincou', ['Pinçou', 'Pinçard', 'Pinçarque'], 1, 'melee', 'crabe', ['roche', 'pince'], ['#e0674a', '#b8452f', '#f6c9a8'], [0, 60], 'Double pince', 'frenesie', 95),
  c('gelino', ['Gélino', 'Gélume', 'Gélarche'], 1, 'mage', 'meduse', ['ecume', 'songeur'], ['#7cc6cf', '#3f8f9e', '#f5f0dc'], [15, 65], 'Rosée', 'soin', 210),
  c('piafel', ['Piafel', 'Rafalet', 'Bourrasquel'], 1, 'tir', 'oiseau', ['vent', 'cracheur'], ['#f1ece0', '#7fa796', '#e7a02e'], [0, 60], 'Piqué', 'frappe', 190),
  c('bernik', ['Bernik', 'Bernaque', 'Bernagor'], 1, 'tank', 'coquille', ['roche', 'rempart'], ['#a8937a', '#6d5b49', '#e3c79b'], [30, 80], 'Ventouse', 'bouclier', 260),
  c('picot', ['Picot', 'Picorne', 'Picoltère'], 1, 'tir', 'oursin', ['sel', 'cracheur'], ['#c77f95', '#7e3f58', '#f8dbe0'], [0, 70], 'Hérisse', 'salve', 105),
  c('fretil', ['Frétil', 'Frétan', 'Frétaure'], 1, 'rodeur', 'poisson', ['ecume', 'rodeur'], ['#58a9c0', '#22647d', '#f3d36b'], [0, 50], 'Coup de queue', 'frappe', 200),
  c('lumette', ['Lumette', 'Lumignon', 'Luminaire'], 1, 'mage', 'crevette', ['phare', 'songeur'], ['#f0b33f', '#c5721f', '#fff1b8'], [10, 60], 'Étincelle', 'frappe', 260),
  c('etoilin', ['Étoilin', 'Étoilard', 'Étoilorne'], 1, 'tank', 'etoile', ['sel', 'rempart'], ['#e79a86', '#b35a50', '#fce3d2'], [20, 80], 'Repousse', 'soin', 230),

  c('encrelet', ['Encrelet', 'Encrier', 'Encrarque'], 2, 'mage', 'poulpe', ['abysse', 'songeur'], ['#7565b5', '#3e3277', '#d9cdf2'], [10, 70], 'Nuage d’encre', 'vague', 215),
  c('phocelin', ['Phocelin', 'Phocard', 'Phocastre'], 2, 'tank', 'phoque', ['ecume', 'rempart'], ['#a9bcc4', '#5b7785', '#eef4f3'], [30, 80], 'Banquise', 'bouclier', 320),
  c('sternel', ['Sternel', 'Sternaque', 'Sternoire'], 2, 'rodeur', 'oiseau', ['vent', 'rodeur'], ['#4f7f74', '#24433e', '#f0e7cf'], [0, 50], 'Rasante', 'frappe', 260),
  c('crevix', ['Crevix', 'Crevache', 'Crevastor'], 2, 'melee', 'crevette', ['sel', 'pince'], ['#e08aa0', '#a34764', '#ffe4e6'], [0, 60], 'Claquement', 'etourdit', 170),
  c('lanternin', ['Lanternin', 'Lanternard', 'Lanternoc'], 2, 'tir', 'poisson', ['phare', 'cracheur'], ['#d98f2b', '#7c4818', '#ffe88f'], [0, 60], 'Faisceau', 'frappe', 310),
  c('galathe', ['Galathe', 'Galathor', 'Galathane'], 2, 'tank', 'crabe', ['abysse', 'rempart'], ['#6a5fa6', '#372d66', '#b7e0d2'], [30, 85], 'Carapace noire', 'bouclier', 330),

  c('conquor', ['Conquor', 'Conquard', 'Conquérone'], 3, 'mage', 'coquille', ['vent', 'songeur'], ['#8fc0a5', '#437a65', '#fbe6c0'], [20, 80], 'Corne de brume', 'vague', 230),
  c('oursombre', ['Oursombre', 'Oursoir', 'Oursabîme'], 3, 'tir', 'oursin', ['abysse', 'cracheur'], ['#51468c', '#241d4b', '#e77fa6'], [0, 70], 'Pluie d’épines', 'salve', 190),
  c('asterive', ['Astérive', 'Astérond', 'Astéroyal'], 3, 'melee', 'etoile', ['phare', 'pince'], ['#f2bd3d', '#c9781c', '#fff6cf'], [0, 60], 'Tourbillon doré', 'frenesie', 110),
  c('meduvent', ['Méduvent', 'Médubrise', 'Médurage'], 3, 'tank', 'meduse', ['vent', 'rempart'], ['#a3d1b3', '#4f8f79', '#fdf4d7'], [30, 80], 'Filaments', 'etourdit', 190),
  c('rocphoque', ['Rocphoque', 'Rocphor', 'Rocphéal'], 3, 'melee', 'phoque', ['roche', 'pince'], ['#94826e', '#56473a', '#e9d5b5'], [0, 65], 'Plaquage', 'etourdit', 230),

  c('poulpharon', ['Poulpharon', 'Poulphare', 'Poulphénix'], 4, 'tank', 'poulpe', ['phare', 'rempart'], ['#ef9a3a', '#b0521c', '#fff0a8'], [40, 100], 'Huit bras', 'vague', 250),
  c('murenox', ['Murénox', 'Murénacre', 'Murénarque'], 4, 'rodeur', 'poisson', ['abysse', 'rodeur'], ['#403a78', '#1c1840', '#7be0c3'], [0, 50], 'Morsure du fond', 'frappe', 620),
  c('cormoroc', ['Cormoroc', 'Cormorage', 'Cormoloss'], 4, 'tir', 'oiseau', ['roche', 'cracheur'], ['#5d534a', '#2f2822', '#e8b04a'], [0, 65], 'Éboulis', 'salve', 215),
  c('selacier', ['Sélacier', 'Sélagemme', 'Sélacristal'], 4, 'mage', 'crabe', ['sel', 'songeur'], ['#f2d3da', '#bd6f88', '#ffffff'], [20, 80], 'Croûte de sel', 'vague', 330),

  c('baleor', ['Baléor', 'Baléorage', 'Baléocéan'], 5, 'mage', 'baleine', ['ecume', 'songeur'], ['#3a7f9d', '#1b4a63', '#e9f3ec'], [30, 100], 'Grande marée', 'vague', 520),
  c('vieuxphare', ['Vieux-Phare', 'Haut-Phare', 'Roi-Phare'], 5, 'tank', 'coquille', ['phare', 'roche', 'rempart'], ['#e8dcc2', '#c8452f', '#ffd95a'], [40, 100], 'Éclat tournant', 'etourdit', 420),
  c('tempestre', ['Tempestre', 'Tempestral', 'Tempestrix'], 5, 'melee', 'oiseau', ['vent', 'pince'], ['#e9f1ee', '#3b6f86', '#f4c542'], [0, 60], 'Œil du cyclone', 'frenesie', 320),
]
export const BY_ID: Record<string, Creature> = Object.fromEntries(CREATURES.map(x => [x.id, x]))

/** Exemplaires identiques à réunir pour muer. La 3e forme en demande moins dès 2 perles, sinon elle ne sort jamais. */
export const mergeNeed = (cost: number, star: number) => star === 2 && cost >= 2 ? 2 : 3
export const POOL_SIZE = [0, 22, 20, 17, 10, 9]
/** Chances (%) de voir chaque coût en boutique, par niveau. */
export const ODDS: Record<number, number[]> = {
  2: [100, 0, 0, 0, 0], 3: [75, 25, 0, 0, 0], 4: [55, 30, 15, 0, 0], 5: [40, 33, 23, 4, 0],
  6: [28, 33, 28, 10, 1], 7: [19, 28, 32, 17, 4], 8: [15, 20, 30, 25, 10],
}
export const XP_NEEDED: Record<number, number> = { 2: 4, 3: 8, 4: 14, 5: 24, 6: 36, 7: 56 }
export const MAX_LEVEL = 8
export const BENCH = 8
export const SHOP = 5
export const COLS = 7
export const HALF_ROWS = 4
export const START_HP = 100
export const COST_COLORS = ['', '#8b9a99', '#4f9a63', '#3a7fc0', '#a14fb0', '#dd9a1a']
