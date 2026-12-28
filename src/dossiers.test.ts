import { expect, test } from 'vitest'
import { nouveauProjet } from './compteurs'
import { filtrer, listerDossiers } from './dossiers'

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
  expect(noms('', '')).toEqual(['Pull'])
  expect(noms('pull', 'été')).toEqual([])
})
