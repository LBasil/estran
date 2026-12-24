// Dessins originaux en SVG (viewBox 0 0 100 100). Chaque mue ajoute des attributs au corps.
import type { Body, Creature, Star } from '../engine/data'

const INK = '#16303a'
type P = { a: string; b: string; c: string; s: Star; id: string }
const S = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`
const eye = (x: number, y: number, r = 5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" ${S}/><circle cx="${x + r * .2}" cy="${y + r * .1}" r="${r * .5}" fill="${INK}"/>`
const angry = (x1: number, x2: number, y: number) => `<path d="M${x1 - 7} ${y - 3}l11 4M${x2 + 7} ${y - 3}l-11 4" fill="none" ${S}/>`
const path = (d: string, f: string) => `<path d="${d}" fill="${f}" ${S}/>`
const line = (d: string, col: string, w: number) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w + 5}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
const range = (n: number) => Array.from({ length: n }, (_, i) => i)

const BODIES: Record<Body, (p: P) => string> = {
  crabe: ({ a, b, c, s }) => {
    const k = [0, 0, 5, 10][s]
    const claw = (m: number) => `<g transform="translate(50 0) scale(${m} 1) translate(-50 0)">${line(`M72 58Q86 54 84 ${42 - k}`, a, 5)}${path(`M84 ${42 - k}q-13-6-9-20q3-7 10-8l-1 11 9-9q8 8 4 18q-4 8-13 8z`, a)}</g>`
    const leg = (m: number) => `<g transform="translate(50 0) scale(${m} 1) translate(-50 0)">${line('M70 68L86 72 90 84', b, 4)}${line('M66 74L78 82 78 91', b, 4)}</g>`
    return leg(1) + leg(-1) + claw(1) + claw(-1)
      + (s > 1 ? path('M28 50l-2-15 11 8 4-14 9 11 9-11 4 14 11-8-2 15z', b) : '')
      + path('M20 62Q22 42 50 42T80 62Q78 82 50 82T20 62z', a) + `<path d="M34 74q16 7 32 0" fill="none" stroke="${b}" stroke-width="4" stroke-linecap="round"/>`
      + (s > 2 ? `<path d="M50 44l6 8-6 8-6-8z" fill="${c}" ${S}/>` : '') + eye(39, 60, 6) + eye(61, 60, 6) + (s > 1 ? angry(39, 61, 51) : '')
  },
  meduse: ({ a, b, c, s }) => {
    const n = s + 3
    return range(n).map(i => { const x = 30 + i * 40 / (n - 1); return line(`M${x} 56q${i % 2 ? 8 : -8} 10 0 18t0 ${s * 5}`, i % 2 ? b : c, 3) }).join('')
      + (s > 1 ? path('M16 56q6 10 12 0q6 10 12 0q6 10 10 0q4 10 10 0q6 10 12 0q6 10 12 0z', b) : '')
      + path('M16 56Q16 18 50 18T84 56Q50 64 16 56z', a) + `<path d="M27 42q4-12 15-15" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".75"/>`
      + (s > 1 ? `<circle cx="66" cy="32" r="4" fill="${c}"/><circle cx="74" cy="42" r="3" fill="${c}"/>` : '')
      + (s > 2 ? path('M34 20l3-14 8 8 5-11 5 11 8-8 3 14q-16-5-32 0z', c) : '') + eye(41, 46) + eye(60, 46) + `<path d="M47 53q4 3 7 0" fill="none" ${S}/>`
  },
  oiseau: ({ a, b, c, s }) => (s > 1 ? path('M22 62L4 78 18 78 12 90 34 76z', b) : path('M24 64L10 74 28 76z', b))
    + `<path d="M44 80v11m-6 0h10M58 80v11m-4 0h10" fill="none" ${S}/>`
    + path('M20 60Q24 32 52 26Q80 22 80 46Q80 82 48 82Q22 82 20 60z', a) + path('M46 80Q70 78 74 54Q60 58 46 80z', c === '#e7a02e' ? '#fff' : c)
    + (s > 2 ? path('M50 54Q30 34 4 34Q8 42 16 44Q8 48 10 54Q18 56 22 56Q18 62 24 66Q42 70 50 54z', b) : path('M50 54Q34 44 18 50Q22 66 38 68Q50 66 50 54z', b))
    + (s > 1 ? path('M54 27Q48 14 36 12Q42 18 42 22Q36 20 32 22Q42 32 54 27z', b) : '') + path('M78 40L97 48 78 53z', '#efa52f') + eye(66, 41, 6) + (s > 1 ? `<path d="M57 32l14 5" fill="none" ${S}/>` : ''),
  coquille: ({ a, b, c, s, id }) => path('M12 86Q10 72 30 72L78 70Q94 68 92 54Q99 62 95 76Q92 88 78 88L20 90Q12 90 12 86z', c)
    + line('M84 60L82 44', c, 3) + line('M92 58L95 43', c, 3) + eye(82, 42, 5) + eye(95, 42, 4)
    + (id === 'vieuxphare'
      ? path('M20 76Q18 54 44 52T72 76z', '#8a7a68') + path(`M32 56L36 ${28 - s * 4}H56L60 56z`, a) + `<path d="M35 46h23M36 36h21" stroke="${b}" stroke-width="6"/>` + path(`M34 ${28 - s * 4}h24v-5h-24z`, b)
        + `<path d="M46 ${17 - s * 4}L6 ${6}V${30 - s * 2}zM46 ${17 - s * 4}L92 ${4}V${26 - s * 2}z" fill="${c}" opacity="${.3 + s * .15}"/>` + path(`M39 ${23 - s * 4}h14v-9l-7-6-7 6z`, c)
      : path('M18 76Q12 34 46 32Q78 32 74 76z', a) + `<path d="M46 74Q30 72 32 58T48 48Q60 50 58 60T47 64" fill="none" stroke="${b}" stroke-width="5" stroke-linecap="round"/>`
        + (s > 1 ? path('M22 46L12 34 30 38zM36 34L34 18 48 32z', b) : '') + (s > 2 ? path('M56 33L64 15 68 40zM70 48L84 34 75 62z', b) : '')),
  oursin: ({ a, b, c, s }) => {
    const n = 9 + s * 3, r = 36 + s * 4
    return range(n).map(i => { const t = Math.PI * 2 * i / n - Math.PI / 2, w = .15, q = i % 2 && s > 1 ? r - 9 : r; return path(`M${(50 + 24 * Math.cos(t - w)).toFixed(1)} ${(54 + 24 * Math.sin(t - w)).toFixed(1)}L${(50 + q * Math.cos(t)).toFixed(1)} ${(54 + q * Math.sin(t)).toFixed(1)}L${(50 + 24 * Math.cos(t + w)).toFixed(1)} ${(54 + 24 * Math.sin(t + w)).toFixed(1)}z`, i % 2 ? c : b) }).join('')
      + `<circle cx="50" cy="54" r="27" fill="${a}" ${S}/>` + eye(41, 52, 6) + eye(59, 52, 6) + (s > 1 ? angry(41, 59, 43) : '') + `<path d="M${s > 1 ? '43 67q7-5 14 0' : '45 65q5 4 10 0'}" fill="none" ${S}/>`
      + (s > 2 ? `<circle cx="50" cy="35" r="4" fill="${c}" ${S}/>` : '')
  },
  poisson: ({ a, b, c, s, id }) => path(s > 2 ? 'M28 54L4 26Q12 50 2 82z' : 'M28 54L8 36Q14 54 8 72z', b)
    + path(s > 1 ? 'M34 40L38 12 52 22 60 14 68 38z' : 'M38 38L48 24 62 38z', b) + (s > 1 ? path('M44 72L40 92 62 74z', b) : '')
    + path('M20 54Q40 28 70 34Q92 40 94 56Q88 78 60 78Q36 78 20 54z', a) + `<path d="M36 66Q58 74 82 68" fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round"/><path d="M46 44q-6 10 0 20M56 42q-6 12 0 23" fill="none" stroke="${b}" stroke-width="3" stroke-linecap="round"/>`
    + eye(74, 48, 6) + (id === 'fretil' ? `<path d="M92 60l-9 1" ${S}/>` : path('M93 59L74 62l4 4 4-3 3 4 4-4z', '#fff'))
    + (id === 'lanternin' ? line('M66 36Q70 10 88 14', b, 2) + `<circle cx="89" cy="16" r="${5 + s * 2}" fill="${c}" ${S}/>` : ''),
  crevette: ({ a, b, c, s }) => line('M76 34Q92 18 70 6', b, 2) + line('M78 38Q98 34 96 14', b, 2)
    + range(3).map(i => line(`M${40 + i * 11} 66l${-3 + i * 3} 16`, b, 3)).join('') + path('M22 78L6 70 10 84 4 94 24 90z', b)
    + path('M20 90Q8 56 38 38Q56 26 80 32Q92 36 90 46Q84 56 66 56Q44 58 40 74Q38 88 20 90z', a)
    + `<path d="M28 52l13 10M40 38l9 15M20 68l18 6" stroke="${b}" stroke-width="4" stroke-linecap="round"/>`
    + (s > 1 ? path('M56 31L58 14 68 30zM40 38L36 22 50 32z', c) : '') + (s > 2 ? path('M27 50L14 38 34 42z', c) + `<circle cx="70" cy="6" r="5" fill="${c}" ${S}/><circle cx="96" cy="14" r="5" fill="${c}" ${S}/>` : '')
    + (s > 1 ? line('M72 56L84 68', a, 5) + path('M82 66q14-6 14 6q0 12-14 12l4-9z', a) : '') + eye(76, 43, 6),
  etoile: ({ a, b, c, s }) => {
    const star = (r: number, q: number) => 'M' + range(10).map(i => { const t = Math.PI * i / 5 - Math.PI / 2, d = i % 2 ? q : r; return `${(50 + d * Math.cos(t)).toFixed(1)} ${(54 + d * Math.sin(t)).toFixed(1)}` }).join('L') + 'z'
    return (s > 1 ? `<g transform="rotate(36 50 54)">${path(star(34 + s * 4, 20), b)}</g>` : '') + `<path d="${star(38 + s * 2, 23)}" fill="${a}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`
      + range(5).map(i => { const t = Math.PI * 2 * i / 5 - Math.PI / 2; return `<circle cx="${50 + 28 * Math.cos(t)}" cy="${54 + 28 * Math.sin(t)}" r="3.4" fill="${s > 2 ? c : b}"/>` }).join('')
      + eye(43, 51, 5) + eye(57, 51, 5) + (s > 1 ? angry(43, 57, 43) : '') + `<path d="M45 62q5 4 10 0" fill="none" ${S}/>`
  },
  poulpe: ({ a, b, c, s }) => {
    const arms = [[30, -20, 78], [38, -8, 90], [62, 8, 90], [70, 20, 78], ...(s > 1 ? [[24, -20, 58], [76, 20, 58]] : [])]
    return arms.map(([x, d, y], i) => line(`M${x} 60Q${x + d * .4} ${y + 4} ${x + d} ${y}q${d > 0 ? 6 : -6} -4 ${d > 0 ? 2 : -2} -10`, i % 2 ? b : a, 7)).join('')
      + path('M24 62Q14 14 50 12T76 62Q50 74 24 62z', a) + `<circle cx="38" cy="26" r="4" fill="${c}"/><circle cx="50" cy="21" r="3" fill="${c}"/>`
      + (s > 2 ? path('M30 24L22 4 42 14zM70 24L78 4 58 14z', b) + `<path d="M50 30l5 6-5 6-5-6z" fill="${c}" ${S}/>` : '') + eye(40, 50, 7) + eye(60, 50, 7) + (s > 1 ? angry(40, 60, 40) : '')
  },
  phoque: ({ a, b, c, s, id }) => path('M24 74L4 62 8 78 2 90 28 86z', b) + path('M16 82Q30 60 46 52Q44 20 66 18Q90 20 88 48Q90 90 62 90L24 90Q14 90 16 82z', a)
    + path('M58 88Q80 90 78 62Q62 62 58 88z', c) + path('M50 66Q34 74 34 90L48 88Q56 78 50 66z', b) + `<ellipse cx="68" cy="46" rx="12" ry="8" fill="${c}" ${S}/><path d="M64 42h8l-4 4z" fill="${INK}"/><path d="M56 48l-12 2M80 48l12 2" ${S}/>`
    + eye(57, 34) + eye(79, 34) + (s > 1 ? path('M62 53l2 13 4-12zM70 54l4 12 2-13z', '#fff') : '')
    + (s > 2 ? path('M50 22L46 4 60 12 68 2 76 12 90 4 86 24Q68 12 50 22z', id === 'rocphoque' ? b : c) : ''),
  baleine: ({ a, b, c, s }) => path('M18 58Q4 50 4 32Q14 36 18 42Q22 32 32 32Q32 48 24 60z', b)
    + line('M66 30Q66 12 56 10M66 30Q66 12 78 10', '#9fd8e0', 3 + s) + path('M14 56Q36 28 68 30Q97 34 96 60Q94 86 60 86Q26 86 14 56z', a) + path('M95 64Q90 86 60 86Q42 86 30 76Q62 80 95 64z', c)
    + `<path d="M50 80l3 5M62 79l2 6M74 76l3 5" ${S}/>` + path('M52 68Q44 84 54 92Q66 86 66 70z', b) + eye(80, 53, 5)
    + (s > 1 ? path('M34 42L32 26 44 36zM48 34L50 18 60 31z', b) : '') + (s > 2 ? `<path d="M40 52l5 6-5 6-5-6zM56 46l5 6-5 6-5-6z" fill="${c}" ${S}/>` : ''),
}

const cache = new Map<string, string>()
export function creatureSvg(d: Creature, star: Star) {
  const k = d.id + star
  if (!cache.has(k)) cache.set(k, BODIES[d.body]({ a: d.colors[0], b: d.colors[1], c: d.colors[2], s: star, id: d.id }))
  return cache.get(k)!
}
