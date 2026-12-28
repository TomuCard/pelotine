import { expect, test } from 'vitest'
import {
  assembler, couper, feuillesDe, morceauxDe, rapportFeuille, recadrer, rectVersFeuille, rectVersPage,
  retablir, tourner, trouverFeuille, versFeuille, versPage, type Feuille,
} from './feuilles'
import type { Quart } from './geometrie'
import { PATRON_VIDE, type Patron } from './patrons'

const patron: Patron = { ...PATRON_VIDE, id: 'p', nom: 'P', type: 'pdf', pages: 2 }
const proche = (a: object, b: object) => {
  for (const [k, v] of Object.entries(b)) expect((a as Record<string, number>)[k]).toBeCloseTo(v)
}

test('de la page à la feuille et retour, dans tous les sens', () => {
  const cadre = { x: 0.1, y: 0.2, l: 0.5, h: 0.4 }
  for (const quart of [0, 1, 2, 3] as Quart[]) {
    for (const q of [0, 1, 2, 3] as Quart[]) {
      const f: Feuille = { id: 'f', page: 1, quart, cadre }
      proche(versPage(f, versFeuille(f, { x: 0.3, y: 0.7 }, q), q), { x: 0.3, y: 0.7 })
      const r = { x: 0.2, y: 0.3, l: 0.1, h: 0.2 }
      proche(rectVersPage(f, rectVersFeuille(f, r, q), q), r)
    }
  }
})

test('tourner garde la partie recadrée, et quatre quarts ramènent au départ', () => {
  let p = recadrer(patron, 'page-1', { x: 0, y: 0, l: 1, h: 0.25 })
  const coin = { x: 0.1, y: 0.1 }
  p = tourner(p, 'page-1')
  const [f] = feuillesDe(p)
  // Le haut de la page se retrouve à droite.
  proche(versFeuille(f, coin), { x: 0.6, y: 0.1 })
  expect(rapportFeuille(f, 2)).toBeCloseTo(2)
  for (let i = 0; i < 3; i++) p = tourner(p, 'page-1')
  proche(feuillesDe(p)[0].cadre, { x: 0, y: 0, l: 1, h: 0.25 })
})

test('couper en deux garde toute la page et retrouve les signets', () => {
  const p = couper(patron, 'page-1', 'hauteur', 0.3)
  expect(feuillesDe(p).map((f) => f.page)).toEqual([1, 1, 2])
  expect(trouverFeuille(p, 1, { x: 0.5, y: 0.2 })).toBe(0)
  expect(trouverFeuille(p, 1, { x: 0.5, y: 0.8 })).toBe(1)
})

test('assembler recopie ce qui est posé au bon endroit', () => {
  const plein: Patron = {
    ...tourner(patron, 'page-2'),
    surligneurs: [{ id: 's', page: 2, y: 0.4, h: 0.1, couleur: 'rose', quart: 0 }],
    signets: [{ id: 'g', nom: 'Col', page: 1, x: 0.5, y: 0.5 }],
    annotations: [{ id: 't', type: 'texte', texte: 'x', page: 2, x: 0, y: 0, encre: 'noir', taille: 0.04 }],
    grilles: [{
      id: 'h', page: 1, cadre: { x: 0.2, y: 0.2, l: 0.6, h: 0.6 }, quart: 0, colonnes: 5, rangs: 5,
      mode: 'rangs', coin: 'bas-droite', allerRetour: true, debut: 1, rang: 1, maille: 1,
    }],
  }
  // Page 1 : 1 sur 1. Page 2 : 1 sur 2, tournée, donc deux fois plus large que haute.
  const p = assembler(plein, 'page-1', 'dessous', [1, 2])
  const [f] = feuillesDe(p)
  expect([feuillesDe(p).length, f.page]).toEqual([1, 3])
  expect(p.assemblages[0].rapport).toBeCloseTo(1.5)
  proche(p.signets[1], { x: 0.5, y: 1 / 3, page: 3 })
  proche(p.grilles[1].cadre, { x: 0.2, y: 0.4 / 3, l: 0.6, h: 0.4 })
  // La bande était verticale sur la page tournée : elle le reste.
  const bande = p.surligneurs[1]
  proche(rectVersFeuille(f, { x: 0, y: bande.y, l: 1, h: bande.h }, bande.quart), { x: 0.5, l: 0.1 })
  proche(p.annotations[1], { x: 1, y: 2 / 3, taille: 0.02 })
  // Les originaux restent, et reviennent avec les pages d'origine.
  expect(retablir(p)).toEqual({ ...plein, feuilles: [] })
})

test('recadrer un assemblage ne garde que les morceaux visibles', () => {
  let p = assembler(patron, 'page-1', 'droite', [1, 1])
  const id = feuillesDe(p)[0].id
  p = recadrer(p, id, { x: 0.25, y: 0, l: 0.25, h: 1 })
  const [m, ...autres] = morceauxDe(p, feuillesDe(p)[0])
  expect([m.page, autres.length]).toEqual([1, 0])
  proche(m.source, { x: 0.5, y: 0, l: 0.5, h: 1 })
  proche(m.place, { x: 0, y: 0, l: 1, h: 1 })
  p = tourner(p, id)
  proche(morceauxDe(p, feuillesDe(p)[0])[0].source, { x: 0, y: 0.5, l: 1, h: 0.5 })
})
