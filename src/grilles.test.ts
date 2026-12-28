import { expect, test } from 'vitest'
import { annuler, nouveauProjet, type Projet } from './compteurs'
import { allerAuRang, avancer, cases, longueur, nombreRangs, position, zones, type Grille } from './grilles'
import { PATRON_VIDE } from './patrons'

const g: Grille = {
  id: 'g', page: 1, cadre: { x: 0, y: 0, l: 1, h: 1 }, quart: 0, colonnes: 4, rangs: 3, mode: 'rangs',
  coin: 'bas-droite', allerRetour: true, debut: null, rang: 1, maille: 1,
}
const lire = (x: Grille, rang: number) => cases(x, rang).map((c) => `${c.colonne},${c.ligne}`).join(' ')
const projet = (grille: Grille, rang = 0): Projet => ({
  ...nouveauProjet({ nom: 'N', fil: '', outil: '', notes: '' }),
  rang,
  patrons: [{ ...PATRON_VIDE, id: 'p', nom: 'P', type: 'pdf', pages: 1, grilles: [grille] }],
})
const lue = (p: Projet) => position(p.patrons[0].grilles[0], p.rang)

test('rangs aller-retour depuis le bas à droite, ou toujours dans le même sens', () => {
  expect(lire(g, 1)).toBe('3,2 2,2 1,2 0,2')
  expect(lire(g, 2)).toBe('0,1 1,1 2,1 3,1')
  expect(lire({ ...g, allerRetour: false }, 2)).toBe('3,1 2,1 1,1 0,1')
  expect(lire({ ...g, coin: 'haut-gauche' }, 1)).toBe('0,0 1,0 2,0 3,0')
})

test('C2C : chaque case est faite une fois, en diagonale', () => {
  const c = { ...g, mode: 'c2c' as const, coin: 'haut-gauche' as const }
  expect(nombreRangs(c)).toBe(6)
  expect([1, 2, 3, 4, 5, 6, 7].map((r) => longueur(c, r))).toEqual([1, 2, 3, 3, 2, 1, 0])
  expect(lire(c, 2)).toBe('1,0 0,1')
  const toutes = [1, 2, 3, 4, 5, 6].flatMap((r) => cases(c, r).map((x) => `${x.colonne},${x.ligne}`))
  expect(new Set(toutes).size).toBe(12)
  // Les zones déjà faites couvrent exactement les cases des rangs précédents.
  const aire = (r: number) => zones(c, r, 1).faites.reduce((s, z) => s + z.l * z.h * 12, 0)
  expect([1, 2, 3, 4, 5, 6, 7].map((r) => Math.round(aire(r)))).toEqual([0, 1, 3, 6, 9, 11, 12])
})

test('une grille libre avance maille par maille sans toucher au compteur', () => {
  let p = projet({ ...g, maille: 4 })
  p = avancer(p, 'p', 'g', 1)
  expect([lue(p), p.rang]).toEqual([{ rang: 2, maille: 1 }, 0])
  p = avancer(p, 'p', 'g', -1)
  expect(lue(p)).toEqual({ rang: 1, maille: 4 })
  expect(allerAuRang(g, 99).rang).toBe(4)
  expect(avancer(projet(g), 'p', 'g', -1).patrons[0].grilles[0]).toEqual(g)
})

test('une grille liée suit le compteur dans les deux sens', () => {
  let p = projet({ ...g, debut: 10 }, 9)
  expect(lue(p)).toEqual({ rang: 0, maille: 1 })
  p = { ...p, rang: 11 }
  expect(lue(p)).toEqual({ rang: 2, maille: 1 })
  for (let i = 0; i < 3; i++) p = avancer(p, 'p', 'g', 1)
  expect([lue(p), p.rang]).toEqual([{ rang: 2, maille: 4 }, 11])
  p = avancer(p, 'p', 'g', 1)
  expect([lue(p), p.rang]).toEqual([{ rang: 3, maille: 1 }, 12])
  expect(lue(annuler(p)).rang).toBe(2)
  p = { ...p, rang: 50 }
  expect(lue(p).rang).toBe(4)
  expect(avancer(p, 'p', 'g', 1)).toBe(p)
})
