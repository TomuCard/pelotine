import { expect, test } from 'vitest'
import { cout, coutTotal, ecrirePelotes, euros, totalPelotes, type Laine } from './laines'

const laine = (pelotes: number, prix: number | null): Laine => ({ id: 'l', nom: 'Fil', pelotes, prix })

test('le coût additionne les fils, sans compter ceux dont le prix manque', () => {
  const laines = [laine(3, 495), laine(1.5, 333), laine(2, null)]
  expect(laines.map(cout)).toEqual([1485, 500, null])
  expect(coutTotal(laines)).toBe(1985)
  expect(totalPelotes(laines)).toBe(6.5)
  expect(totalPelotes([laine(0.1, 0), laine(0.2, 0)])).toBe(0.3)
})

test('les montants et les quantités s’écrivent en français', () => {
  expect(euros(1985).replace(/\s/g, ' ')).toBe('19,85 €')
  expect([0, 1.5, 2].map(ecrirePelotes)).toEqual(['0 pelote', '1,5 pelote', '2 pelotes'])
})
