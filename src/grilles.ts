/** Suivi d'une grille, rang par rang et maille par maille : fonctions pures. */
import { fixerRang, type Projet } from './compteurs'
import { rangSuivant } from './parties'
import type { Quart, Rect } from './geometrie'

export const COINS = {
  'bas-droite': 'En bas à droite',
  'bas-gauche': 'En bas à gauche',
  'haut-droite': 'En haut à droite',
  'haut-gauche': 'En haut à gauche',
} as const
export type Coin = keyof typeof COINS

export const CASES_MAX = 400

export interface Grille {
  id: string
  page: number
  /** Contour, mesuré sur la page tournée de `quart`. */
  cadre: Rect
  quart: Quart
  colonnes: number
  rangs: number
  /** C2C (coin à coin) : les rangs sont des diagonales. */
  mode: 'rangs' | 'c2c'
  /** Où commence le rang 1. */
  coin: Coin
  /** Un rang sur deux se lit dans l'autre sens. */
  allerRetour: boolean
  /** Rang du projet où commence la grille, ou null si elle avance toute seule. */
  debut: number | null
  rang: number
  maille: number
}

export interface Case {
  colonne: number
  ligne: number
}

export const nombreRangs = (g: Grille) =>
  g.mode === 'c2c' ? g.colonnes + g.rangs - 1 : g.rangs

/** Rang et maille en cours. Le rang vaut 0 avant la grille, et dépasse le dernier après. */
export function position(g: Grille, rangProjet: number) {
  if (g.debut === null) return { rang: g.rang, maille: g.maille }
  const rang = Math.min(nombreRangs(g) + 1, Math.max(0, rangProjet - g.debut + 1))
  // La maille retenue ne vaut que pour le rang où elle a été comptée.
  return { rang, maille: rang === g.rang ? g.maille : 1 }
}

/** Première case de la diagonale, comptée en colonnes depuis le coin de départ. */
const debutDiagonale = (g: Grille, rang: number) => Math.max(0, rang - g.rangs)

export function longueur(g: Grille, rang: number) {
  if (rang < 1 || rang > nombreRangs(g)) return 0
  if (g.mode === 'rangs') return g.colonnes
  return Math.min(rang, g.colonnes) - debutDiagonale(g, rang)
}

/** Cases du rang, dans l'ordre du travail, comptées depuis le haut à gauche. */
export function cases(g: Grille, rang: number): Case[] {
  const n = longueur(g, rang)
  const retour = rang % 2 === 0 && (g.allerRetour || g.mode === 'c2c')
  return Array.from({ length: n }, (_, i) => {
    const k = retour ? n - 1 - i : i
    const colonne = g.mode === 'rangs' ? k : debutDiagonale(g, rang) + k
    const ligne = g.mode === 'rangs' ? rang - 1 : rang - 1 - colonne
    return placer(g, colonne, ligne)
  })
}

function placer(g: Grille, colonne: number, ligne: number): Case {
  return {
    colonne: g.coin.endsWith('droite') ? g.colonnes - 1 - colonne : colonne,
    ligne: g.coin.startsWith('bas') ? g.rangs - 1 - ligne : ligne,
  }
}

const rect = (g: Grille, a: Case, b: Case = a): Rect => {
  const colonne = Math.min(a.colonne, b.colonne)
  const ligne = Math.min(a.ligne, b.ligne)
  return {
    x: g.cadre.x + (colonne / g.colonnes) * g.cadre.l,
    y: g.cadre.y + (ligne / g.rangs) * g.cadre.h,
    l: ((Math.abs(a.colonne - b.colonne) + 1) / g.colonnes) * g.cadre.l,
    h: ((Math.abs(a.ligne - b.ligne) + 1) / g.rangs) * g.cadre.h,
  }
}

/** Zones à colorier, mesurées comme `cadre`. */
export function zones(g: Grille, rang: number, maille: number) {
  const faites: Rect[] = []
  const finis = Math.min(rang - 1, nombreRangs(g))
  if (finis > 0) {
    if (g.mode === 'rangs') {
      faites.push(rect(g, placer(g, 0, 0), placer(g, g.colonnes - 1, finis - 1)))
    } else {
      for (let ligne = 0; ligne < Math.min(finis, g.rangs); ligne++) {
        const derniere = Math.min(g.colonnes, finis - ligne) - 1
        faites.push(rect(g, placer(g, 0, ligne), placer(g, derniere, ligne)))
      }
    }
  }
  const ligne = cases(g, rang)
  return {
    faites,
    rang: g.mode === 'rangs' && ligne.length > 0 ? [rect(g, ligne[0], ligne.at(-1))] : ligne.map((c) => rect(g, c)),
    maille: ligne[maille - 1] ? rect(g, ligne[maille - 1]) : null,
  }
}

/** Avance ou recule d'une maille. Au bout du rang, passe au rang suivant ou précédent. */
export function avancer(projet: Projet, patron: string, id: string, pas: 1 | -1): Projet {
  const g = projet.patrons.find((p) => p.id === patron)?.grilles.find((x) => x.id === id)
  if (!g) return projet
  let { rang, maille } = position(g, projet.rang)
  const depart = rang
  maille += pas
  if (maille < 1) {
    if (rang <= 1) return projet
    rang--
    maille = longueur(g, rang)
  } else if (maille > longueur(g, rang)) {
    if (rang > nombreRangs(g)) return projet
    rang++
    maille = 1
  }
  const suite = changerGrille(projet, patron, id, (x) => ({ ...x, rang, maille }))
  if (g.debut === null || rang === depart) return suite
  return rang > depart ? rangSuivant(suite) : fixerRang(suite, projet.rang + rang - depart)
}

/** Change le rang d'une grille qui avance toute seule. */
export const allerAuRang = (g: Grille, rang: number): Grille => ({
  ...g,
  rang: Math.min(nombreRangs(g) + 1, Math.max(1, rang)),
  maille: 1,
})

export function changerGrille(
  projet: Projet,
  patron: string,
  id: string,
  changer: (g: Grille) => Grille,
): Projet {
  return {
    ...projet,
    patrons: projet.patrons.map((p) =>
      p.id === patron ? { ...p, grilles: p.grilles.map((g) => (g.id === id ? changer(g) : g)) } : p,
    ),
  }
}
