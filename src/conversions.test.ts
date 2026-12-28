import { expect, test } from 'vitest'
import { convertir, pelotesDeRemplacement, TAILLES, UNITES, type Unite } from './conversions'
import { chercher, GLOSSAIRE } from './glossaire'

test('les unités se convertissent dans les deux sens', () => {
  expect(convertir(4, 'pouces')).toBeCloseTo(10.16)
  expect(convertir(100, 'yards')).toBeCloseTo(91.44)
  expect(convertir(100, 'g')).toBeCloseTo(3.527, 3)
  for (const u of Object.keys(UNITES) as Unite[]) {
    expect(convertir(convertir(7, u), UNITES[u].vers)).toBeCloseTo(7)
  }
})

test('les tailles vont de la plus fine à la plus grosse, sans doublon', () => {
  for (const liste of Object.values(TAILLES)) {
    const mm = liste.map((t) => t.mm)
    expect(mm).toEqual([...new Set(mm)].sort((a, b) => a - b))
  }
})

test('les pelotes de remplacement sont arrondies au-dessus', () => {
  expect(pelotesDeRemplacement(6, 125, 90)).toEqual({ metres: 750, pelotes: 9 })
  expect(pelotesDeRemplacement(4, 100, 200).pelotes).toBe(2)
  expect(pelotesDeRemplacement(3, 0.1, 0.3).pelotes).toBe(1)
})

test('le glossaire se cherche sans accents, l’abréviation exacte en premier', () => {
  expect(chercher('MS', 'les deux')[0].nom).toBe('maille serrée')
  expect(chercher('b', 'crochet')[0].nom).toBe('bride')
  expect(chercher('jete', 'les deux')[0].nom).toBe('jeté')
  expect(chercher('surjet', 'crochet')).toEqual([])
  const noms = GLOSSAIRE.map((t) => t.nom)
  expect(new Set(noms).size).toBe(noms.length)
})
