import { expect, test } from 'vitest'
import { adapter, CHANGEMENTS, ecrireEtape, mesurer, repartir, type Changement } from './calculs'

const ecrire = (mailles: number, nombre: number, type: Changement, enRond = false) => {
  const r = repartir(mailles, nombre, type, enRond)
  if (!r) return null
  const etapes = r.etapes.map((e) => ecrireEtape(e, CHANGEMENTS[type].court))
  return [...etapes, ...(r.fin ? [`${r.fin} m`] : []), r.total]
}

test('l’échantillon garde la taille du patron', () => {
  expect(adapter(100, 20, 22)).toBe(110)
  expect(mesurer(100, 20)).toBe(50)
  expect(mesurer(110, 22)).toBeCloseTo(50)
})

test('répartit en rond et à plat', () => {
  expect(ecrire(80, 8, 'dim', true)).toEqual(['(8 m, 1 dim) × 8', 72])
  expect(ecrire(80, 8, 'dim')).toEqual(['4 m, 1 dim', '(8 m, 1 dim) × 7', '4 m', 72])
  expect(ecrire(36, 6, 'aug', true)).toEqual(['(5 m, 1 aug) × 6', 42])
  expect(ecrire(30, 4, 'inter', true)).toEqual(['(7 m, 1 aug, 8 m, 1 aug) × 2', 34])
  expect(ecrire(12, 6, 'dim', true)).toEqual(['(1 dim) × 6', 6])
  expect(ecrire(10, 1, 'dim')).toEqual(['4 m, 1 dim', '4 m', 9])
})

test('refuse quand il manque des mailles', () => {
  expect(ecrire(11, 6, 'dim')).toBeNull()
  expect(ecrire(5, 6, 'aug')).toBeNull()
  expect(ecrire(5, 5, 'inter')).toBeNull()
})

test('le compte tombe toujours juste, avec des intervalles égaux à une maille près', () => {
  for (const type of Object.keys(CHANGEMENTS) as Changement[]) {
    for (const enRond of [true, false]) {
      for (let mailles = 1; mailles <= 60; mailles++) {
        for (let nombre = 1; nombre <= mailles; nombre++) {
          const r = repartir(mailles, nombre, type, enRond)
          if (!r) continue
          const ecarts = r.etapes.flatMap((e) => Array.from({ length: e.fois }, () => e.motif).flat())
          const { utilise, effet } = CHANGEMENTS[type]
          expect(ecarts).toHaveLength(nombre)
          expect(ecarts.reduce((s, x) => s + x, 0) + r.fin + nombre * utilise).toBe(mailles)
          expect(r.total).toBe(mailles + effet * nombre)
          const milieu = enRond ? ecarts : ecarts.slice(1)
          if (milieu.length) expect(Math.max(...milieu) - Math.min(...milieu)).toBeLessThan(2)
          if (enRond) expect(r.fin).toBe(0)
          else expect(Math.abs(r.fin - ecarts[0])).toBeLessThan(2)
          if (type === 'inter') expect(Math.min(...ecarts, enRond ? 1 : r.fin)).toBeGreaterThan(0)
        }
      }
    }
  }
})
