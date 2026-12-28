/** Ce qui a été fait chaque jour, pour les statistiques : fonctions pures. */
import { ecoule, type Chrono } from './chrono'

export interface Journee {
  rangs: number
  /** En millisecondes. */
  temps: number
}
/** Clé : le jour, « 2026-12-28 », à l'heure de l'appareil. */
export type Journal = Record<string, Journee>

export function cleJour(date: number | Date) {
  const d = new Date(date)
  const deux = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`
}

function ajouter(journal: Journal, jour: string, rangs: number, temps: number): Journal {
  const avant = journal[jour] ?? { rangs: 0, temps: 0 }
  const apres = { rangs: Math.max(0, avant.rangs + rangs), temps: Math.max(0, avant.temps + temps) }
  return { ...journal, [jour]: apres }
}

/** Un seul rang à la fois : corriger le compteur de 0 à 50 n'est pas une journée de travail. */
export function noterRangs(journal: Journal, ecart: number, maintenant: number): Journal {
  return Math.abs(ecart) === 1 ? ajouter(journal, cleJour(maintenant), ecart, 0) : journal
}

/** Répartit une séance sur les jours qu'elle traverse. */
export function noterSeance(journal: Journal, chrono: Chrono, maintenant: number): Journal {
  let { depuis } = chrono
  if (depuis === null) return journal
  let suite = journal
  while (depuis < maintenant) {
    const d = new Date(depuis)
    const minuit = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime()
    const fin = Math.min(minuit, maintenant)
    suite = ajouter(suite, cleJour(depuis), 0, fin - depuis)
    depuis = fin
  }
  return suite
}

/**
 * Temps total corrigé à la main. Un temps en trop (chronomètre oublié) est
 * enlevé des derniers jours ; un temps ajouté n'a pas de date, donc n'est pas noté.
 */
export function noterCorrection(journal: Journal, chrono: Chrono, total: number, maintenant: number) {
  let suite = noterSeance(journal, chrono, maintenant)
  let trop = ecoule(chrono, maintenant) - total
  for (const jour of Object.keys(suite).sort().reverse()) {
    if (trop <= 0) break
    const retire = Math.min(trop, suite[jour].temps)
    suite = ajouter(suite, jour, 0, -retire)
    trop -= retire
  }
  return suite
}

// --- Périodes ---

export type Unite = 'jour' | 'semaine' | 'mois'
export const NOMBRE_PERIODES: Record<Unite, number> = { jour: 7, semaine: 8, mois: 12 }

export interface Periode {
  debut: Date
  /** Premier jour de la période suivante. */
  fin: Date
}

/** Les dernières périodes, de la plus ancienne à celle en cours. Les semaines commencent le lundi. */
export function periodes(unite: Unite, maintenant: number): Periode[] {
  const d = new Date(maintenant)
  const [a, m, j] = [d.getFullYear(), d.getMonth(), d.getDate()]
  const lundi = j - ((d.getDay() + 6) % 7)
  const debut = (n: number) =>
    unite === 'jour' ? new Date(a, m, j + n)
    : unite === 'semaine' ? new Date(a, m, lundi + 7 * n)
    : new Date(a, m + n, 1)
  const n = NOMBRE_PERIODES[unite]
  return Array.from({ length: n }, (_, i) => ({ debut: debut(i - n + 1), fin: debut(i - n + 2) }))
}

export function totaliser(journal: Journal, { debut, fin }: Periode): Journee {
  const [de, a] = [cleJour(debut), cleJour(fin)]
  const total = { rangs: 0, temps: 0 }
  for (const [jour, x] of Object.entries(journal)) {
    if (jour < de || jour >= a) continue
    total.rangs += x.rangs
    total.temps += x.temps
  }
  return total
}
