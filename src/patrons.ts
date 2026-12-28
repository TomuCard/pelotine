import type { Annotation } from './annotations'
import type { Assemblage, Feuille } from './feuilles'
import type { Quart } from './geometrie'
import type { Grille } from './grilles'

export const COULEURS = {
  jaune: '#ffe14d',
  orange: '#ffbd66',
  rose: '#ff9dbb',
  vert: '#9be38a',
  bleu: '#8fd0ff',
} as const

export type Couleur = keyof typeof COULEURS

/** Bande posée sur une page. Les mesures sont des fractions de la hauteur de page. */
export interface Surligneur {
  id: string
  page: number
  y: number
  h: number
  couleur: Couleur
  /** Sens de lecture de la page quand la bande a été posée. */
  quart: Quart
}

export interface Signet {
  id: string
  nom: string
  page: number
  x: number
  y: number
}

/**
 * Les fichiers eux-mêmes sont stockés à part, sous le même identifiant, et ne
 * changent jamais : retoucher une page ne fait que changer la façon de la montrer.
 *
 * Tout ce qui est posé sur une page (surligneurs, annotations, signets, grilles)
 * est mesuré sur la page d'origine, `page`. Recadrer ou tourner ne décale donc rien.
 */
export interface Patron {
  id: string
  nom: string
  type: 'pdf' | 'photos'
  /** Nombre de pages d'origine. */
  pages: number
  surligneurs: Surligneur[]
  annotations: Annotation[]
  signets: Signet[]
  grilles: Grille[]
  /** Pages à montrer, dans l'ordre. Vide : celles d'origine. */
  feuilles: Feuille[]
  assemblages: Assemblage[]
  /** De 1 à 5, ou null sans note. */
  note: number | null
  avis: string
}

/** Ce que contient un patron tout juste importé. */
export const PATRON_VIDE = {
  surligneurs: [],
  annotations: [],
  signets: [],
  grilles: [],
  feuilles: [],
  assemblages: [],
  note: null,
  avis: '',
} satisfies Partial<Patron>

export const HAUTEUR_MIN = 0.006
const HAUTEUR_MAX = 0.5

/** Garde la bande dans la page. */
export function borner(s: Surligneur): Surligneur {
  const h = Math.min(HAUTEUR_MAX, Math.max(HAUTEUR_MIN, s.h))
  return { ...s, h, y: Math.min(1 - h, Math.max(0, s.y)) }
}

export function changerSurligneur(
  patron: Patron,
  id: string,
  changer: (s: Surligneur) => Surligneur,
): Patron {
  return {
    ...patron,
    surligneurs: patron.surligneurs.map((s) => (s.id === id ? borner(changer(s)) : s)),
  }
}
