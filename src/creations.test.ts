import { expect, test } from 'vitest'
import grasse from '../node_modules/pdfjs-dist/standard_fonts/LiberationSans-Bold.ttf?inline'
import normale from '../node_modules/pdfjs-dist/standard_fonts/LiberationSans-Regular.ttf?inline'
import { enGrille, POINTS } from './couleurs'
import {
  casesEntre, compterCases, deplacerBloc, dupliquer, fondre, grilleVide, lireAdresse, nouvelleCreation, peindre,
} from './creations'
import { creerPdf } from './pdfCreation'
import { enPatron } from './utiliser'

test('seule une adresse web est acceptée pour une vidéo', () => {
  expect(lireAdresse(' youtu.be/abc ')).toBe('https://youtu.be/abc')
  expect(lireAdresse('http://exemple.fr/a?b=1')).toBe('http://exemple.fr/a?b=1')
  for (const x of ['javascript:alert(1)', 'data:text/html,x', '', 'bonjour']) expect(lireAdresse(x)).toBeNull()
})

test('colorier, puis fondre une couleur dans une autre', () => {
  let g = grilleVide(4, 3, 1)
  g = peindre(g, [...casesEntre({ colonne: 0, ligne: 0 }, { colonne: 2, ligne: 2 }), { colonne: 9, ligne: 9 }], 1)
  expect(g.lignes).toEqual(['1000', '0100', '0010'])
  expect(compterCases(g)).toEqual([9, 3])
  expect(fondre(g, 0, 1)).toMatchObject({ lignes: ['0000', '0000', '0000'], palette: [{ couleur: '#f2557f' }] })
})

test('les blocs se déplacent sans sortir, et une copie a ses propres images', () => {
  const c = nouvelleCreation('X', [
    { id: 'a', type: 'titre', texte: 'A' },
    { id: 'b', type: 'image', image: 'i', legende: '' },
  ])
  expect(deplacerBloc(c, 'b', -1).blocs.map((b) => b.id)).toEqual(['b', 'a'])
  expect(deplacerBloc(c, 'b', 1)).toBe(c)
  const copie = dupliquer({ creation: c, images: { i: new Blob(['x']) } }, 'Y')
  expect(Object.keys(copie.images)).toHaveLength(1)
  expect(copie.images.i).toBeUndefined()
})

test('une image devient une grille aux bonnes couleurs', () => {
  // Rouge à gauche, une colonne bleue à droite, avec un point vert dans une case.
  const [colonnes, rangs] = [4, 2]
  const pixels = new Uint8ClampedArray(colonnes * rangs * POINTS * POINTS * 4)
  for (let i = 0; i < pixels.length / 4; i++) {
    const x = i % (colonnes * POINTS)
    pixels.set(i === 0 ? [0, 255, 0, 255] : x < 12 ? [200, 0, 0, 255] : [0, 0, 200, 255], i * 4)
  }
  const g = enGrille(pixels, colonnes, rangs, 5, 1)
  expect(g.lignes).toEqual(['0001', '0001'])
  expect(g.palette.map((t) => t.couleur)).toEqual(['#c80000', '#0000c8'])
})

test('le PDF place chaque grille seule sur sa page, prête à suivre dans un projet', async () => {
  const police = (url: string) => Uint8Array.from(atob(url.split(',')[1]), (c) => c.charCodeAt(0))
  const pdf = await creerPdf(
    {
      creation: nouvelleCreation('Pull à cœurs 🧶', [
        { id: '1', type: 'texte', texte: 'Rang 1 : œillet, 3 ml → fin '.repeat(200) },
        { id: '2', type: 'grille', legende: '', ...grilleVide(30, 20, 0.8) },
        { id: '3', type: 'grille', legende: 'Dos', ...grilleVide(10, 200, 1) },
        { id: '4', type: 'video', adresse: 'https://exemple.fr/v(1)', legende: '' },
      ]),
      images: {},
    },
    { normale: police(normale), grasse: police(grasse) },
  )
  expect(pdf.pages).toBe(5)
  expect(pdf.grilles.map((g) => [g.page, g.colonnes, g.rangs])).toEqual([[3, 30, 20], [4, 10, 200]])
  for (const { cadre } of pdf.grilles) {
    expect(cadre.x + cadre.l).toBeLessThan(1)
    expect(cadre.y + cadre.h).toBeLessThan(0.95)
  }
  const patron = enPatron('Pull', { ...pdf, grilles: pdf.grilles.slice(0, 1) }, 'rond', 4)
  expect(patron.grilles[0]).toMatchObject({ page: 3, mode: 'rangs', allerRetour: false, debut: 5 })
  expect(enPatron('Pull', pdf, 'c2c', 4).grilles[1]).toMatchObject({ mode: 'c2c', debut: null })
})
