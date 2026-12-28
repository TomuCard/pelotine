/** Stock de fils et de matériel : fonctions pures. */

export const GENRES = { fil: 'Fil', materiel: 'Matériel' } as const
export type Genre = keyof typeof GENRES

export interface Article {
  id: string
  genre: Genre
  nom: string
  /** Pelotes pour un fil, qui peuvent être une fraction ; pièces pour le matériel. */
  quantite: number
  /** Prix d'une pelote ou d'une pièce en centimes, ou null s'il n'est pas connu. */
  prix: number | null
  note: string
  modifieLe: number
  /** Gardé après une suppression, sinon un autre appareil ferait revenir l'article. */
  supprime: boolean
}

/** Pour chaque article, la version la plus récente l'emporte. */
export function fusionner(actuels: Article[], recus: Article[]): Article[] {
  const parId = new Map(actuels.map((a) => [a.id, a]))
  for (const r of recus) {
    const actuel = parId.get(r.id)
    if (!actuel || r.modifieLe > actuel.modifieLe) parId.set(r.id, r)
  }
  return [...parId.values()]
}

/** Change dès qu'un article change : dit si deux stocks sont identiques. */
export const empreinte = (articles: Article[]) =>
  articles
    .map((a) => `${a.id}:${a.modifieLe}`)
    .sort()
    .join(' ')

/** Retire les pelotes prises pour un projet, sans descendre sous zéro. */
export const retirer = (a: Article, pelotes: number, maintenant = Date.now()): Article => ({
  ...a,
  quantite: Math.max(0, Math.round((a.quantite - pelotes) * 100) / 100),
  modifieLe: Math.max(maintenant, a.modifieLe + 1),
})

const comparer = new Intl.Collator('fr', { sensitivity: 'base', numeric: true }).compare

export const visibles = (articles: Article[], genre: Genre) =>
  articles.filter((a) => !a.supprime && a.genre === genre).sort((a, b) => comparer(a.nom, b.nom))

export interface TriStock {
  nouveaux: Article[]
  differents: Article[]
}

/** Compare une sauvegarde au stock de l'appareil. Un article supprimé ici peut revenir. */
export function trierStock(importes: Article[], locaux: Article[]): TriStock {
  const tri: TriStock = { nouveaux: [], differents: [] }
  for (const a of importes) {
    if (a.supprime) continue
    const local = locaux.find((l) => l.id === a.id)
    if (!local || local.supprime) tri.nouveaux.push(a)
    else if (local.modifieLe !== a.modifieLe) tri.differents.push(a)
  }
  return tri
}
