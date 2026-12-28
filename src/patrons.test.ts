import { expect, test } from 'vitest'
import { borner, changerSurligneur, HAUTEUR_MIN, PATRON_VIDE, type Patron, type Surligneur } from './patrons'

const s: Surligneur = { id: 'a', page: 1, y: 0.5, h: 0.02, couleur: 'jaune', quart: 0 }

test('un surligneur reste dans la page', () => {
  expect(borner({ ...s, y: -1 }).y).toBe(0)
  expect(borner({ ...s, y: 2 }).y).toBeCloseTo(0.98)
  expect(borner({ ...s, h: 0 }).h).toBe(HAUTEUR_MIN)
})

test('seul le surligneur visé change', () => {
  const patron: Patron = {
    ...PATRON_VIDE, id: 'p', nom: 'P', type: 'pdf', pages: 1, surligneurs: [s, { ...s, id: 'b' }],
  }
  const suivant = changerSurligneur(patron, 'a', (x) => ({ ...x, y: x.y + x.h }))
  expect(suivant.surligneurs.map((x) => x.y)).toEqual([0.52, 0.5])
})
