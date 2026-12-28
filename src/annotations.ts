import type { Point } from './geometrie'

export const ENCRES = {
  noir: '#16302c',
  rouge: '#d3203f',
  bleu: '#1f5fd0',
  vert: '#1c7c3c',
} as const
export type Encre = keyof typeof ENCRES

interface Commun {
  id: string
  page: number
  encre: Encre
  /** Épaisseur du trait ou hauteur du texte, en fraction de la largeur de la page d'origine. */
  taille: number
}
export interface Texte extends Commun, Point {
  type: 'texte'
  texte: string
}
export interface Trait extends Commun {
  type: 'trait'
  points: Point[]
}
export type Annotation = Texte | Trait

export const EPAISSEURS = { fin: 0.003, moyen: 0.007, épais: 0.016 } as const
export const TAILLES = { petit: 0.024, moyen: 0.036, grand: 0.056 } as const

function distance(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const n = dx * dx + dy * dy
  const t = n === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / n))
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy)
}

/** Enlève les points qui ne changent pas la forme : le projet reste léger à sauvegarder. */
export function simplifier(points: Point[], ecart = 0.0008): Point[] {
  if (points.length < 3) return points
  const debut = points[0]
  const fin = points.at(-1)!
  let loin = 0
  let max = 0
  for (let i = 1; i < points.length - 1; i++) {
    const d = distance(points[i], debut, fin)
    if (d > max) [loin, max] = [i, d]
  }
  if (max <= ecart) return [debut, fin]
  return [
    ...simplifier(points.slice(0, loin + 1), ecart).slice(0, -1),
    ...simplifier(points.slice(loin), ecart),
  ]
}

export const arrondir = ({ x, y }: Point): Point => ({
  x: Math.round(x * 1e5) / 1e5,
  y: Math.round(y * 1e5) / 1e5,
})

/** Vrai si le doigt passe à moins de `rayon` du trait. */
export function touche(points: Point[], p: Point, rayon: number) {
  if (points.length === 1) return distance(p, points[0], points[0]) <= rayon
  return points.some((b, i) => i > 0 && distance(p, points[i - 1], b) <= rayon)
}
