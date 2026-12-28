import { expect, test } from 'vitest'
import { analyser, proposer } from './assistant'
import { rappelsAuRang } from './compteurs'

const textes = (source: string, rang: number, premier = 1) =>
  rappelsAuRang(proposer(analyser(source)[0], premier).rappels, rang).map((r) => r.texte)

test('un amigurumi : une partie par pièce, et les rangs sans changement', () => {
  const parties = analyser(`Ours
Matériel : coton, crochet 3 mm

Tête
Tour 1 : 6 ms dans un cercle magique (6)
Tour 2 : 6 aug (12)
T3 : (1 ms, 1 aug) x 6 (18)
Tours 4 à 8 : 1 ms dans chaque m (18)
Arrêter le fil.

Bras (x2) :
Tour 1 : 5 ms dans un cercle magique
Tours 2-10 : 5 ms`)
  expect(parties.map((p) => [p.nom, p.etapes.map((e) => [e.debut, e.fin])])).toEqual([
    ['Tête', [[1, 1], [2, 2], [3, 3], [4, 8]]],
    ['Bras (x2)', [[1, 1], [2, 10]]],
  ])
  // Au rang 20 du projet, on commence le bras.
  const { rappels } = proposer(parties[1], 20)
  expect(rappelsAuRang(rappels, 20)[0].texte).toBe('Tour 1 : 5 ms dans un cercle magique')
  expect(rappelsAuRang(rappels, 29)[0].texte).toBe('Tours 2 à 10 : 5 ms')
  expect(rappelsAuRang(rappels, 30)).toEqual([])
})

test('un motif répété donne un compteur et des rappels qui s’arrêtent', () => {
  const source = `Rang 1 (endroit) : tout à l'endroit
Rang 2 : tout à l'envers
Rangs 3 et 4 : point mousse
Répéter les rangs 1 à 4 5 fois.
Rang 21 : rabattre`
  const [partie] = analyser(source)
  expect(partie.repetitions).toEqual([{ de: 1, a: 4, fin: 20 }])
  expect(proposer(partie, 1).compteurs[0]).toMatchObject({ type: 'lie', debut: 1, fin: 20, repetition: 4 })
  expect(textes(source, 5)).toEqual(["(endroit) : tout à l'endroit"])
  expect(textes(source, 20)).toEqual(['point mousse'])
  expect(textes(source, 21)).toEqual(['rabattre'])
})

test.each([
  ['Répéter les rangs 1 et 2 encore 3 fois', 8],
  ['Répéter 4 fois les rangs 1 à 2', 8],
  ['Répétez ces deux rangs 6 fois', 12],
  ["Reprendre les rangs 1-2 jusqu'à 30 cm", null],
  ["Refaire les rangs 1 à 2 jusqu'au rang 40", 40],
  ['Rangs 3 à 16 : répéter les rangs 1 et 2', 16],
  ['Répéter les 2 derniers rangs 5 fois', 10],
])('%s', (ligne, fin) => {
  const [partie] = analyser(`1er rang : 10 ml\n2ème rang : 10 ms.${ligne.startsWith('Rangs') ? '\n' : ' '}${ligne}`)
  expect(partie.etapes.map((e) => e.texte)).toEqual(['10 ml', '10 ms.'])
  expect(partie.repetitions).toEqual([{ de: 1, a: 2, fin }])
})

test('le rang suivant corrige un nombre de fois ambigu', () => {
  const [partie] = analyser('Rang 1 : a\nRang 2 : b\nRépéter ces 2 rangs 5 fois\nRang 13 : c')
  expect(partie.repetitions[0].fin).toBe(12)
})

test('rangs pairs, instructions sur deux lignes et texte sans rang', () => {
  const source = `Rang 1 : *2 m endroit, 1 jeté, 2 m ensemble à l'endroit,
répéter de * à * jusqu'à la fin
Rangs pairs : tout à l'envers
Rang 3 : 1 m endroit
Rang 5 : fin`
  expect(textes(source, 1)[0]).toMatch(/répéter de \* à \* jusqu'à la fin$/)
  expect([2, 3, 4, 5].map((r) => textes(source, r))).toEqual([
    ["tout à l'envers"], ['1 m endroit'], ["tout à l'envers"], ['fin'],
  ])
  expect(analyser('Une écharpe facile.\nMonter 40 mailles.')).toEqual([])
})
