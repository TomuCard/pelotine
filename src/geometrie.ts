/** Toutes les mesures sont des fractions : 0 à gauche ou en haut, 1 à droite ou en bas. */
export interface Point {
  x: number
  y: number
}
export interface Rect extends Point {
  l: number
  h: number
}
/** Nombre de quarts de tour vers la droite. */
export type Quart = 0 | 1 | 2 | 3

export const ENTIER: Rect = { x: 0, y: 0, l: 1, h: 1 }

export const quart = (n: number) => (((n % 4) + 4) % 4) as Quart

export function tournerPoint({ x, y }: Point, n: number): Point {
  switch (quart(n)) {
    case 1:
      return { x: 1 - y, y: x }
    case 2:
      return { x: 1 - x, y: 1 - y }
    case 3:
      return { x: y, y: 1 - x }
    default:
      return { x, y }
  }
}

export function entre(a: Point, b: Point): Rect {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    l: Math.abs(a.x - b.x),
    h: Math.abs(a.y - b.y),
  }
}

export const tournerRect = (r: Rect, n: number) =>
  entre(tournerPoint(r, n), tournerPoint({ x: r.x + r.l, y: r.y + r.h }, n))

/** Place dans `cadre` ce qui est mesuré par rapport à la page entière, et l'inverse. */
export const dansCadre = (p: Point, c: Rect): Point => ({ x: (p.x - c.x) / c.l, y: (p.y - c.y) / c.h })
export const horsCadre = (p: Point, c: Rect): Point => ({ x: c.x + p.x * c.l, y: c.y + p.y * c.h })
export const rectDansCadre = (r: Rect, c: Rect): Rect => ({
  ...dansCadre(r, c),
  l: r.l / c.l,
  h: r.h / c.h,
})
export const rectHorsCadre = (r: Rect, c: Rect): Rect => ({
  ...horsCadre(r, c),
  l: r.l * c.l,
  h: r.h * c.h,
})

/** null si les deux rectangles ne se touchent pas. */
export function croiser(a: Rect, b: Rect): Rect | null {
  const x = Math.max(a.x, b.x)
  const y = Math.max(a.y, b.y)
  const l = Math.min(a.x + a.l, b.x + b.l) - x
  const h = Math.min(a.y + a.h, b.y + b.h) - y
  return l > 1e-6 && h > 1e-6 ? { x, y, l, h } : null
}

export const contient = (r: Rect, p: Point) =>
  p.x >= r.x && p.x <= r.x + r.l && p.y >= r.y && p.y <= r.y + r.h
