import { expect, it } from 'vitest'
import { applyPack } from '../src/engine/pack'
import { BY_ID, fitTiers, TRAITS } from '../src/engine/data'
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
it('adapte les paliers au nombre de membres', () => {
  expect(fitTiers('sel', 2).steps).toEqual([2])
  expect(fitTiers('sel', 2).values[0]).toBeGreaterThan(fitTiers('sel', 4).values[0])
  expect(fitTiers('sel', 3).steps).toEqual([2, 3])
  expect(fitTiers('sel', 3).values[1]).toBeCloseTo(.0235)
  expect(fitTiers('sel', 5).steps).toEqual([2, 4])
  expect(fitTiers('rempart', 5).steps).toEqual([2, 4, 5])
  expect(fitTiers('rempart', 9)).toEqual({ steps: [2, 4, 6], values: [180, 400, 700] })
})
