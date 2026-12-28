/** Pelotes utilisées et coût d'un projet : fonctions pures. */

export interface Laine {
  id: string
  nom: string
  /** Peut être une fraction : 2,5 pelotes. */
  pelotes: number
  /** Prix d'une pelote en centimes, ou null s'il n'est pas connu. */
  prix: number | null
}

/** En centimes, ou null sans prix. */
export const cout = ({ pelotes, prix }: Laine) => (prix === null ? null : Math.round(pelotes * prix))

export const coutTotal = (laines: Laine[]) => laines.reduce((total, l) => total + (cout(l) ?? 0), 0)

export const totalPelotes = (laines: Laine[]) =>
  // Arrondi : 0,1 + 0,2 doit donner 0,3.
  Math.round(laines.reduce((total, l) => total + l.pelotes, 0) * 100) / 100

export const euros = (centimes: number) =>
  (centimes / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })

/** En français, le pluriel commence à 2. */
export const ecrirePelotes = (n: number) =>
  `${n.toLocaleString('fr-FR')} ${n < 2 ? 'pelote' : 'pelotes'}`
