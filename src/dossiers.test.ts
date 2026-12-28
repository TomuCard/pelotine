import { expect, test } from 'vitest'
import { nouveauProjet } from './compteurs'
import { filtrer, grouper, listerDossiers } from './dossiers'

const projet = (nom: string, dossier = '', fil = '') =>
  nouveauProjet({ nom, dossier, fil, outil: '', notes: '' })
const projets = [projet('Écharpe', 'Noël', 'Laine bleue'), projet('Bonnet', 'été'), projet('Pull')]
const noms = (recherche: string, dossier: string | null = null) =>
  filtrer(projets, { recherche, dossier }).map((p) => p.nom)

test('cherche sans accents, dans plusieurs champs, et par dossier', () => {
  expect(listerDossiers([...projets, projet('X', 'été')])).toEqual(['été', 'Noël'])
  expect(noms('')).toHaveLength(3)
  expect(noms('echarpe BLEUE')).toEqual(['Écharpe'])
  expect(noms('noel')).toEqual(['Écharpe'])
  expect(noms('', 'été')).toEqual(['Bonnet'])
  expect(noms('pull', 'été')).toEqual([])
})

test('range les projets par dossier, ceux sans dossier en premier', () => {
  const lire = grouper([...projets, projet('Mitaines', 'Noël')]).map((g) => [
    g.dossier,
    ...g.projets.map((p) => p.nom),
  ])
  expect(lire).toEqual([['', 'Pull'], ['été', 'Bonnet'], ['Noël', 'Écharpe', 'Mitaines']])
  expect(grouper([projets[0]]).map((g) => g.dossier)).toEqual(['Noël'])
})
