import { expect, it } from 'vitest'
import { applyPack } from '../src/engine/pack'
import { BY_ID, TRAITS } from '../src/engine/data'
it('applique un pack partiel et signale les erreurs', () => {
  const bad = applyPack({
    traits: { ecume: { name: 'Bleu' }, nimporte: { name: 'x' } },
    creatures: { pincou: { names: ['A', 'B', 'C'], traits: ['sel', 'pince'], images: ['a.png', '/b.png', 'c.png'] }, gelino: { names: ['A'] }, piafel: { traits: ['faux'] }, absent: {} },
  })
  expect(TRAITS.ecume.name).toBe('Bleu')
  expect(BY_ID.pincou.names).toEqual(['A', 'B', 'C'])
  expect(BY_ID.pincou.traits).toEqual(['sel', 'pince'])
  expect(BY_ID.pincou.images).toEqual(['/pack/a.png', '/b.png', '/pack/c.png'])
  expect(BY_ID.gelino.names[0]).toBe('Gélino')
  expect(BY_ID.piafel.traits).toEqual(['vent', 'cracheur'])
  expect(bad).toHaveLength(4)
  expect(applyPack({ creatures: { lumette: { images: ['', 'x.png', ''] } } })).toEqual([])
  expect(BY_ID.lumette.images).toEqual(['', '/pack/x.png', ''])
})
