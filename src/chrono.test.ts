import { expect, test } from 'vitest'
import { basculer, CHRONO_VIDE, corriger, ecoule, formater } from './chrono'

const MIN = 60_000

test('additionne les séances et ignore les pauses', () => {
  let c = basculer(CHRONO_VIDE, 0)
  expect(ecoule(c, 90 * MIN)).toBe(90 * MIN) // même si l'app était fermée
  c = basculer(c, 90 * MIN)
  expect(ecoule(c, 500 * MIN)).toBe(90 * MIN)
  c = basculer(c, 500 * MIN)
  expect(ecoule(c, 510 * MIN)).toBe(100 * MIN)
})

test('une correction en pleine séance repart du temps corrigé', () => {
  const c = corriger(basculer(CHRONO_VIDE, 0), 30 * MIN, 100 * MIN)
  expect(ecoule(c, 101 * MIN)).toBe(31 * MIN)
})

test('une horloge qui recule ne retire pas de temps', () => {
  expect(ecoule({ cumul: 5 * MIN, depuis: 100 }, 50)).toBe(5 * MIN)
})

test('affiche heures, minutes et secondes', () => {
  expect(formater(3_909_999)).toBe('1:05:09')
  expect(formater(100 * 3_600_000)).toBe('100:00:00')
})
