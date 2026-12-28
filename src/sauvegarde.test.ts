import { strToU8, zipSync } from 'fflate'
import { expect, test } from 'vitest'
import { fixerRang, nouveauProjet, type Projet } from './compteurs'
import { grilleVide, nouvelleCreation, type CreationComplete } from './creations'
import { ajouterPartie, rangSuivant } from './parties'
import { PATRON_VIDE } from './patrons'
import type { Article } from './stock'
import { copieEnRetard, ecrireCreation, ecrireStock, ecrireTexte, exporter, lireSauvegarde, lireTexte, lireTexteCreation, trier } from './sauvegarde'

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
    dossier: 'Cadeaux',
    journal: { '2026-12-28': { rangs: 3, temps: 1000 } },
    rappels: [{ id: 'r', texte: 'Couleur', rang: 3, intervalle: null, fin: null }, { id: 'q', texte: 'Motif', rang: 4, intervalle: 2, fin: 9 }],
    laines: [
      { id: 'm', nom: 'Lin', pelotes: 2.5, prix: 495 },
      { id: 'n', nom: 'Coton', pelotes: 1, prix: null },
    ],
    patrons: [
      {
        id: 'a', nom: 'PDF', type: 'pdf', pages: 3, note: 4, avis: 'Clair',
        surligneurs: [{ id: 's', page: 2, y: 0.4, h: 0.02, couleur: 'rose', quart: 1 }],
        annotations: [
          { id: 't', page: 1, type: 'texte', texte: 'Ici', x: 0.1, y: 0.2, encre: 'bleu', taille: 0.03 },
          { id: 'u', page: 1, type: 'trait', points: [{ x: 0, y: 0 }, { x: 1, y: 1 }], encre: 'noir', taille: 0.01 },
        ],
        signets: [{ id: 'g', nom: 'Col', page: 2, x: 0.5, y: 0.5 }],
        grilles: [
          {
            id: 'h', page: 3, cadre: { x: 0.1, y: 0.1, l: 0.5, h: 0.5 }, quart: 0, colonnes: 20, rangs: 30,
            mode: 'c2c', coin: 'haut-gauche', allerRetour: true, debut: null, rang: 4, maille: 2,
          },
        ],
        feuilles: [{ id: 'f', page: 4, quart: 2, cadre: { x: 0, y: 0, l: 1, h: 0.5 } }],
        assemblages: [
          {
            page: 4, rapport: 2,
            morceaux: [{ page: 1, quart: 1, source: { x: 0, y: 0, l: 1, h: 1 }, place: { x: 0, y: 0, l: 1, h: 1 } }],
          },
        ],
      },
      { ...PATRON_VIDE, id: 'b', nom: 'Photos', type: 'photos', pages: 2 },
    ],
  })
  p.compteurs.push({ id: 'l', nom: 'Torsade', type: 'lie', debut: 2, fin: null, repetition: 8 })
  const articles: Article[] = [
    { id: 'x', genre: 'fil', nom: 'Lin', quantite: 2.5, prix: 495, note: 'Bain 3', modifieLe: 9, supprime: false },
    { id: 'y', genre: 'materiel', nom: 'Crochet', quantite: 1, prix: null, note: '', modifieLe: 8, supprime: true },
  ]
  const ecrit: CreationComplete = {
    creation: nouvelleCreation('Ours', [
      { id: '1', type: 'titre', texte: 'Tête' },
      { id: '2', type: 'image', image: 'i1', legende: 'Vue' },
      { id: '3', type: 'video', adresse: 'https://exemple.fr/v', legende: '' },
      { id: '4', type: 'grille', legende: 'Cœur', ...grilleVide(3, 2, 0.8) },
    ]),
    images: { i1: new Blob(['image']) },
  }
  const fichier = await exporter([
    {
      projet: p,
      photo: new Blob(['photo']),
      patrons: { a: [new Blob(['pdf'])], b: [new Blob(['1']), new Blob(['2'])] },
    },
  ], articles, [ecrit])
  const { projets: [lu], stock, creations } = await lireSauvegarde(fichier)
  expect(stock).toEqual(articles)
  expect(creations[0].creation).toEqual(ecrit.creation)
  expect(await texte(creations[0].images.i1)).toBe('image')
  expect(lu.projet).toEqual(p)
  expect(await texte(lu.photo!)).toBe('photo')
  expect(await Promise.all(lu.patrons.a.map(texte))).toEqual(['pdf'])
  expect(await Promise.all(lu.patrons.b.map(texte))).toEqual(['1', '2'])
})

test('une sauvegarde de la version 1 se lit toujours', () => {
  const p = projet({ patrons: [{ ...PATRON_VIDE, id: 'a', nom: 'P', type: 'pdf', pages: 3 }] })
  const { dossier, journal, laines, ...ancien } = p
  expect([dossier, journal, laines]).toEqual(['', {}, []])
  const surligneur = { id: 's', page: 2, y: 0.4, h: 0.02, couleur: 'rose' }
  const patrons = [{ id: 'a', nom: 'P', type: 'pdf', pages: 3, surligneurs: [surligneur] }]
  const [lu] = lireTexte(
    JSON.stringify({ format: 'pelotine', version: 1, projets: [{ ...ancien, patrons }] }),
  )
  expect(lu).toEqual({ ...p, patrons: [{ ...p.patrons[0], surligneurs: [{ ...surligneur, quart: 0 }] }] })
})

test('une sauvegarde de la version 2 se lit toujours', () => {
  const p = projet({ dossier: 'Cadeaux' })
  const { laines, ...ancien } = p
  expect(laines).toEqual([])
  expect(lireTexte(JSON.stringify({ format: 'pelotine', version: 2, projets: [ancien] }))).toEqual([p])
})

test('le texte des projets reste lisible par une app sans stock', () => {
  expect(JSON.parse(ecrireTexte([])).version).toBe(3)
  expect(JSON.parse(ecrireStock([])).version).toBe(4)
  // Seul un rappel avec un dernier rang demande une app à jour.
  const rappel = { id: 'r', texte: 'Motif', rang: 1, intervalle: 4 }
  expect(JSON.parse(ecrireTexte([projet({ rappels: [{ ...rappel, fin: null }] })])).version).toBe(3)
  expect(JSON.parse(ecrireTexte([projet({ rappels: [{ ...rappel, fin: 8 }] })])).version).toBe(5)
})

test('un patron écrit abîmé ou piégé est refusé', () => {
  const ecrit = (bloc: object) =>
    ecrireCreation(nouvelleCreation('X', [{ id: 'b', legende: '', ...bloc } as never]))
  const grille = { type: 'grille', ...grilleVide(2, 2, 1) }
  expect(lireTexteCreation(ecrit(grille)).blocs).toHaveLength(1)
  for (const mauvais of [
    { ...grille, lignes: ['00', '0'] },
    { ...grille, lignes: ['00', '09'] },
    { ...grille, palette: [{ couleur: 'red;x', nom: '' }] },
    { type: 'video', adresse: 'javascript:alert(1)' },
  ]) {
    expect(() => lireTexteCreation(ecrit(mauvais))).toThrow()
  }
})

test('les parties reviennent à l’identique, et une app plus ancienne les refuse', () => {
  const reglages = { nom: 'Bleu', pieces: 25, rangsParPiece: 20 }
  let p = ajouterPartie(fixerRang(projet(), 3, 9), reglages)
  p = rangSuivant(p, 10)
  const texte = ecrireTexte([p])
  expect(JSON.parse(texte).version).toBe(6)
  expect(lireTexte(texte)).toEqual([p])
  const sansOuverte = { ...p, parties: p.parties.map((x) => ({ ...x, suivi: p.parties[0].suivi })) }
  expect(() => lireTexte(ecrireTexte([sansOuverte]))).toThrow()
})

test('un chronomètre en marche est figé à l’heure de l’export', async () => {
  const p = projet({ chrono: { cumul: 1000, depuis: 5000 } })
  const { projets: [lu], stock } = await lireSauvegarde(await exporter([{ projet: p, patrons: {} }], [], [], 8000))
  expect(stock).toEqual([])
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
