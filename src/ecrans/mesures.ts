import type { Journee } from '../journal'

export type Mesure = keyof Journee
export const MESURES: Record<Mesure, string> = { rangs: 'Rangs', temps: 'Temps' }

export const date = (d: Date, options: Intl.DateTimeFormatOptions) =>
  d.toLocaleDateString('fr-FR', options)

export function duree(ms: number) {
  const minutes = Math.round(ms / 60_000)
  const h = Math.floor(minutes / 60)
  return h === 0 ? `${minutes} min` : `${h.toLocaleString('fr-FR')} h ${String(minutes % 60).padStart(2, '0')}`
}

/** En français, le pluriel commence à 2. */
export const accorder = (n: number, mot: string) => `${n.toLocaleString('fr-FR')} ${n < 2 ? mot : `${mot}s`}`

export const afficher = (mesure: Mesure, v: number) => (mesure === 'temps' ? duree(v) : accorder(v, 'rang'))

export const parHeure = (v: number) =>
  `${v.toLocaleString('fr-FR', { maximumFractionDigits: v < 10 ? 1 : 0 })} rangs/h`
