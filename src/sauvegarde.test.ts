import { strToU8, zipSync } from 'fflate'
import { expect, test } from 'vitest'
import { fixerRang, nouveauProjet, type Projet } from './compteurs'
import { copieEnRetard, exporter, lireSauvegarde, trier } from './sauvegarde'

const projet = (plus: Partial<Projet> = {}): Projet => ({
  ...fixerRang(nouveauProjet({ nom: 'Gilet « été »', fil: 'Lin', outil: '3', notes: 'a\nb' }), 7),
  ...plus,
})
const json = (contenu: unknown) =>
  new Blob([zipSync({ 'pelotine.json': strToU8(JSON.stringify(contenu)) })])
const texte = (b: Blob) => b.text()

test('tout ce qui est exporté revient à l’identique', async () => {
  const p = projet({
    photoLe: 5,
    rappels: [{ id: 'r', texte: 'Couleur', rang: 3, intervalle: null }],
    patrons: [
      {
        id: 'a', nom: 'PDF', type: 'pdf', pages: 3,
        surligneurs: [{ id: 's', page: 2, y: 0.4, h: 0.02, couleur: 'rose' }],
      },
      { id: 'b', nom: 'Photos', type: 'photos', pages: 2, surligneurs: [] },
    ],
  })
  p.compteurs.push({ id: 'l', nom: 'Torsade', type: 'lie', debut: 2, fin: null, repetition: 8 })
  const fichier = await exporter([
    {
      projet: p,
      photo: new Blob(['photo']),
      patrons: { a: [new Blob(['pdf'])], b: [new Blob(['1']), new Blob(['2'])] },
    },
  ])
  const [lu] = await lireSauvegarde(fichier)
  expect(lu.projet).toEqual(p)
  expect(await texte(lu.photo!)).toBe('photo')
  expect(await Promise.all(lu.patrons.a.map(texte))).toEqual(['pdf'])
  expect(await Promise.all(lu.patrons.b.map(texte))).toEqual(['1', '2'])
})

test('un chronomètre en marche est figé à l’heure de l’export', async () => {
  const p = projet({ chrono: { cumul: 1000, depuis: 5000 } })
  const [lu] = await lireSauvegarde(await exporter([{ projet: p, patrons: {} }], 8000))
  expect(lu.projet.chrono).toEqual({ cumul: 4000, depuis: null })
})

test('refuse les fichiers étrangers, incomplets ou trop récents', async () => {
  await expect(lireSauvegarde(new Blob(['bonjour']))).rejects.toThrow("n'est pas une sauvegarde")
  await expect(lireSauvegarde(json({ format: 'autre' }))).rejects.toThrow("n'est pas une sauvegarde")
  await expect(lireSauvegarde(json({ format: 'pelotine', version: 99, projets: [] }))).rejects.toThrow(
    'plus récente',
  )
  const sansPhoto = { format: 'pelotine', version: 1, projets: [projet({ photoLe: 1 })] }
  await expect(lireSauvegarde(json(sansPhoto))).rejects.toThrow('incomplète')
  const abime = { format: 'pelotine', version: 1, projets: [{ ...projet(), rang: 'sept' }] }
  await expect(lireSauvegarde(json(abime))).rejects.toThrow('incomplète')

  const entier = await exporter([{ projet: projet(), patrons: {} }])
  await expect(lireSauvegarde(entier.slice(0, entier.size / 2))).rejects.toThrow('abîmé')
})

test('distingue les projets nouveaux, identiques et différents', () => {
  const [a, b, c] = [projet({ modifieLe: 1 }), projet({ modifieLe: 1 }), projet({ modifieLe: 1 })]
  const tri = trier(
    [a, b, c].map((p) => ({ projet: p, patrons: {} })),
    [a, { ...b, modifieLe: 2 }],
  )
  expect(tri.identiques[0].projet).toBe(a)
  expect(tri.differents[0].projet).toBe(b)
  expect(tri.nouveaux[0].projet).toBe(c)
})

test('rappelle de copier seulement quand c’est utile', () => {
  const jour = 86_400_000
  const p = projet({ modifieLe: 5 * jour })
  expect(copieEnRetard([], null, 0)).toBe(false)
  expect(copieEnRetard([p], null, 0)).toBe(true)
  expect(copieEnRetard([p], 4 * jour, 6 * jour)).toBe(false)
  expect(copieEnRetard([p], 4 * jour, 12 * jour)).toBe(true)
  expect(copieEnRetard([p], 6 * jour, 90 * jour)).toBe(false)
})
