/** Retouche des pages, sans jamais toucher aux fichiers : fonctions pures. */
import {
  contient,
  croiser,
  dansCadre,
  ENTIER,
  horsCadre,
  quart,
  rectDansCadre,
  rectHorsCadre,
  tournerPoint,
  tournerRect,
  type Point,
  type Quart,
  type Rect,
} from './geometrie'
import type { Patron } from './patrons'

/** Une page telle qu'on la montre. */
export interface Feuille {
  id: string
  /** Page d'origine, ou numéro d'un assemblage. */
  page: number
  quart: Quart
  /** Partie montrée, mesurée après rotation. */
  cadre: Rect
}

/** Un bout de page d'origine et l'endroit où le dessiner. */
export interface Morceau {
  page: number
  quart: Quart
  /** Partie de la page, mesurée après rotation. */
  source: Rect
  place: Rect
}

/** Page fabriquée en collant des morceaux. Son numéro vient après ceux des pages d'origine. */
export interface Assemblage {
  page: number
  /** Hauteur divisée par largeur. */
  rapport: number
  morceaux: Morceau[]
}

export function feuillesDe(patron: Patron): Feuille[] {
  if (patron.feuilles.length > 0) return patron.feuilles
  return Array.from({ length: patron.pages }, (_, i) => ({
    id: `page-${i + 1}`,
    page: i + 1,
    quart: 0,
    cadre: ENTIER,
  }))
}

export const assemblageDe = (patron: Patron, page: number) =>
  patron.assemblages.find((a) => a.page === page)

export function morceauxDe(patron: Patron, feuille: Feuille): Morceau[] {
  const assemblage = assemblageDe(patron, feuille.page)
  if (!assemblage) {
    return [{ page: feuille.page, quart: feuille.quart, source: feuille.cadre, place: ENTIER }]
  }
  return assemblage.morceaux.flatMap((m) => {
    const place = tournerRect(m.place, feuille.quart)
    const visible = croiser(place, feuille.cadre)
    if (!visible) return []
    const source = tournerRect(m.source, feuille.quart)
    return {
      page: m.page,
      quart: quart(m.quart + feuille.quart),
      source: rectHorsCadre(rectDansCadre(visible, place), source),
      place: rectDansCadre(visible, feuille.cadre),
    }
  })
}

/** Proportions de la feuille, à partir de celles de sa page (hauteur / largeur). */
export function rapportFeuille(f: Feuille, rapportPage: number) {
  const tourne = f.quart % 2 ? 1 / rapportPage : rapportPage
  return (tourne * f.cadre.h) / f.cadre.l
}

/** Convertit une taille donnée en fraction de la largeur de page en fraction de la feuille. */
export function echelle(f: Feuille, rapportPage: number) {
  return 1 / ((f.quart % 2 ? rapportPage : 1) * f.cadre.l)
}

// --- Passer de la page à la feuille, et retour. `q` est le sens dans lequel la mesure a été prise. ---

export const versFeuille = (f: Feuille, p: Point, q: Quart = 0) =>
  dansCadre(tournerPoint(p, f.quart - q), f.cadre)
export const versPage = (f: Feuille, p: Point, q: Quart = 0) =>
  tournerPoint(horsCadre(p, f.cadre), q - f.quart)
export const rectVersFeuille = (f: Feuille, r: Rect, q: Quart = 0) =>
  rectDansCadre(tournerRect(r, f.quart - q), f.cadre)
export const rectVersPage = (f: Feuille, r: Rect, q: Quart = 0) =>
  tournerRect(rectHorsCadre(r, f.cadre), q - f.quart)

/** Position, parmi les feuilles, de celle qui montre ce point. -1 s'il est caché. */
export const trouverFeuille = (patron: Patron, page: number, p: Point) =>
  feuillesDe(patron).findIndex((f) => f.page === page && contient(ENTIER, versFeuille(f, p)))

// --- Retouches ---

const remplacer = (patron: Patron, id: string, par: Feuille[]): Patron => ({
  ...patron,
  feuilles: feuillesDe(patron).flatMap((f) => (f.id === id ? par : f)),
})
const trouver = (patron: Patron, id: string) => feuillesDe(patron).find((f) => f.id === id)!

export function tourner(patron: Patron, id: string): Patron {
  const f = trouver(patron, id)
  return remplacer(patron, id, [{ ...f, quart: quart(f.quart + 1), cadre: tournerRect(f.cadre, 1) }])
}

/** `r` est mesuré sur la feuille telle qu'elle est montrée. */
export function recadrer(patron: Patron, id: string, r: Rect): Patron {
  const f = trouver(patron, id)
  return remplacer(patron, id, [{ ...f, cadre: rectHorsCadre(r, f.cadre) }])
}

/** Coupe en deux feuilles, à cette fraction de la hauteur ou de la largeur. */
export function couper(patron: Patron, id: string, sens: 'hauteur' | 'largeur', a: number): Patron {
  const f = trouver(patron, id)
  const parts: Rect[] =
    sens === 'hauteur'
      ? [{ x: 0, y: 0, l: 1, h: a }, { x: 0, y: a, l: 1, h: 1 - a }]
      : [{ x: 0, y: 0, l: a, h: 1 }, { x: a, y: 0, l: 1 - a, h: 1 }]
  return remplacer(
    patron,
    id,
    parts.map((r, i) => ({
      ...f,
      id: i === 0 ? f.id : crypto.randomUUID(),
      cadre: rectHorsCadre(r, f.cadre),
    })),
  )
}

export function deplacer(patron: Patron, id: string, pas: 1 | -1): Patron {
  const feuilles = [...feuillesDe(patron)]
  const i = feuilles.findIndex((f) => f.id === id)
  const j = i + pas
  if (j < 0 || j >= feuilles.length) return patron
  ;[feuilles[i], feuilles[j]] = [feuilles[j], feuilles[i]]
  return { ...patron, feuilles }
}

export function retirer(patron: Patron, id: string): Patron {
  return feuillesDe(patron).length === 1 ? patron : remplacer(patron, id, [])
}

/** Revient aux pages importées. Ce qui avait été posé sur un assemblage disparaît avec lui. */
export function retablir(patron: Patron): Patron {
  const garder = <T extends { page: number }>(liste: T[]) =>
    liste.filter((x) => x.page <= patron.pages)
  return {
    ...patron,
    feuilles: [],
    assemblages: [],
    surligneurs: garder(patron.surligneurs),
    annotations: garder(patron.annotations),
    signets: garder(patron.signets),
    grilles: garder(patron.grilles),
  }
}

/**
 * Colle la feuille suivante sous celle-ci ou à sa droite. Ce qui est posé sur
 * les deux est recopié sur l'assemblage ; les pages d'origine gardent le leur.
 * `rapports` : proportions des pages des deux feuilles.
 */
export function assembler(
  patron: Patron,
  id: string,
  sens: 'dessous' | 'droite',
  rapports: [number, number],
): Patron {
  const feuilles = feuillesDe(patron)
  const i = feuilles.findIndex((f) => f.id === id)
  const deux = [feuilles[i], feuilles[i + 1]]
  if (!deux[1]) return patron

  const [a, b] = deux.map((f, n) => rapportFeuille(f, rapports[n]))
  // Même largeur l'une sous l'autre, même hauteur côte à côte.
  const part = sens === 'dessous' ? a / (a + b) : b / (a + b)
  const places: Rect[] =
    sens === 'dessous'
      ? [{ x: 0, y: 0, l: 1, h: part }, { x: 0, y: part, l: 1, h: 1 - part }]
      : [{ x: 0, y: 0, l: part, h: 1 }, { x: part, y: 0, l: 1 - part, h: 1 }]
  const page = Math.max(patron.pages, ...patron.assemblages.map((x) => x.page)) + 1
  const assemblage: Assemblage = {
    page,
    rapport: sens === 'dessous' ? a + b : (a * b) / (a + b),
    morceaux: deux.flatMap((f, n) =>
      morceauxDe(patron, f).map((m) => ({ ...m, place: rectHorsCadre(m.place, places[n]) })),
    ),
  }

  const suite: Patron = {
    ...patron,
    surligneurs: [...patron.surligneurs],
    annotations: [...patron.annotations],
    signets: [...patron.signets],
    grilles: [...patron.grilles],
    assemblages: [...patron.assemblages, assemblage],
    feuilles: feuilles.flatMap((f, n) =>
      n === i ? { id: crypto.randomUUID(), page, quart: 0 as const, cadre: ENTIER } : n === i + 1 ? [] : f,
    ),
  }
  deux.forEach((f, n) => {
    const neuf = () => ({ id: crypto.randomUUID(), page })
    const point = (p: Point) => horsCadre(versFeuille(f, p), places[n])
    const taille = echelle(f, rapports[n]) * places[n].l
    /** Rectangle recopié, avec le même sens de lecture. */
    const rect = (r: Rect, q: Quart) => {
      const visible = croiser(rectVersFeuille(f, r, q), ENTIER)
      const sensLecture = quart(q - f.quart)
      return visible && {
        quart: sensLecture,
        cadre: (entier: boolean) =>
          tournerRect(rectHorsCadre(entier ? rectVersFeuille(f, r, q) : visible, places[n]), sensLecture),
      }
    }
    const ici = (x: { page: number }) => x.page === f.page

    for (const s of patron.surligneurs.filter(ici)) {
      const copie = rect({ x: 0, y: s.y, l: 1, h: s.h }, s.quart)
      if (!copie) continue
      const { y, h } = copie.cadre(false)
      suite.surligneurs.push({ ...s, ...neuf(), quart: copie.quart, y, h })
    }
    for (const g of patron.grilles.filter(ici)) {
      const copie = rect(g.cadre, g.quart)
      if (copie) suite.grilles.push({ ...g, ...neuf(), quart: copie.quart, cadre: copie.cadre(true) })
    }
    for (const x of patron.annotations.filter(ici)) {
      const commun = { ...neuf(), taille: x.taille * taille }
      if (x.type === 'texte') {
        if (contient(ENTIER, versFeuille(f, x))) suite.annotations.push({ ...x, ...commun, ...point(x) })
      } else if (x.points.some((p) => contient(ENTIER, versFeuille(f, p)))) {
        suite.annotations.push({ ...x, ...commun, points: x.points.map(point) })
      }
    }
    for (const s of patron.signets.filter(ici)) {
      if (contient(ENTIER, versFeuille(f, s))) suite.signets.push({ ...s, ...neuf(), ...point(s) })
    }
  })
  return suite
}
