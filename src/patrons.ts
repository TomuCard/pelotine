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
}

/** Les fichiers eux-mêmes sont stockés à part, sous le même identifiant. */
export interface Patron {
  id: string
  nom: string
  type: 'pdf' | 'photos'
  pages: number
  surligneurs: Surligneur[]
}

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
