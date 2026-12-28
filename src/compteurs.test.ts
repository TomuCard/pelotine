import { expect, test } from 'vitest'
import {
  ajouter,
  annuler,
  dupliquer,
  fixerRang,
  lire,
  nouveauProjet,
  rappelsAuRang,
  type CompteurLie,
} from './compteurs'

const vide = () => nouveauProjet({ nom: 'Bonnet', fil: '', outil: '', notes: '' })
const lie = (c: Partial<CompteurLie>): CompteurLie => ({
  id: 'x', nom: 'Torsade', type: 'lie', debut: 1, fin: null, repetition: null, ...c,
})

test('changer de rang remet les mailles à zéro, et annuler les retrouve', () => {
  let p = vide()
  const mailles = p.compteurs[0].id
  p = ajouter(ajouter(fixerRang(p, 1), mailles, 1), mailles, 1)
  p = fixerRang(p, 2)
  expect(lire(p.compteurs[0], p.rang).position).toBe(0)
  p = annuler(p)
  expect(p.rang).toBe(1)
  expect(lire(p.compteurs[0], p.rang).position).toBe(2)
})

test('un compteur ne descend pas sous zéro et ne remplit pas l’historique pour rien', () => {
  const p = vide()
  expect(fixerRang(p, -1)).toBe(p)
  expect(ajouter(p, p.compteurs[0].id, -1)).toBe(p)
  expect(annuler(p)).toBe(p)
})

test('une répétition repart à 1', () => {
  const c = lie({ repetition: 8 })
  expect(lire(c, 8)).toEqual({ etat: 'en-cours', position: 8, tour: 1 })
  expect(lire(c, 9)).toEqual({ etat: 'en-cours', position: 1, tour: 2 })
})

test('un compteur lié respecte sa plage de rangs', () => {
  const c = lie({ debut: 10, fin: 14, repetition: 4 })
  expect(lire(c, 9)).toMatchObject({ etat: 'avant', position: 0 })
  expect(lire(c, 10)).toMatchObject({ etat: 'en-cours', position: 1 })
  expect(lire(c, 14)).toEqual({ etat: 'en-cours', position: 1, tour: 2 })
  expect(lire(c, 30)).toEqual({ etat: 'fini', position: 1, tour: 2 })
})

test('les rappels tombent au bon rang', () => {
  const unique = { id: 'a', texte: 'Changer de couleur', rang: 5, intervalle: null, fin: null }
  const repete = { id: 'b', texte: 'Augmenter', rang: 4, intervalle: 6, fin: null }
  const a = (rang: number) => rappelsAuRang([unique, repete], rang).map((r) => r.id)
  expect([3, 4, 5, 10, 11, 16].map(a)).toEqual([[], ['b'], ['a'], ['b'], [], ['b']])
})

test('une copie repart de zéro sans toucher à l’original', () => {
  const p = fixerRang(vide(), 12)
  const copie = dupliquer(p)
  expect(copie).toMatchObject({ nom: 'Bonnet (copie)', rang: 0, historique: [] })
  expect(copie.id).not.toBe(p.id)
  expect(p.rang).toBe(12)
})
