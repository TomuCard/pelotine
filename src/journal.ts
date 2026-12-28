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

/**
 * Les dernières périodes, de la plus ancienne à celle en cours. Les semaines commencent le lundi.
 * `recul` remonte d'autant d'écrans dans le passé.
 */
export function periodes(unite: Unite, maintenant: number, recul = 0): Periode[] {
  const d = new Date(maintenant)
  const [a, m, j] = [d.getFullYear(), d.getMonth(), d.getDate()]
  const lundi = j - ((d.getDay() + 6) % 7)
  const debut = (n: number) =>
    unite === 'jour' ? new Date(a, m, j + n)
    : unite === 'semaine' ? new Date(a, m, lundi + 7 * n)
    : new Date(a, m + n, 1)
  const n = NOMBRE_PERIODES[unite]
  const premier = 1 - n * (recul + 1)
  return Array.from({ length: n }, (_, i) => ({ debut: debut(premier + i), fin: debut(premier + i + 1) }))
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

// --- Vitesse et régularité ---

const MINUTE = 60_000
/** En dessous, la vitesse n'aurait pas de sens. */
const TEMPS_MINIMUM = 10 * MINUTE

/** Additionne les journaux de plusieurs projets. */
export function reunir(journaux: Journal[]): Journal {
  let total: Journal = {}
  for (const journal of journaux)
    for (const [jour, x] of Object.entries(journal)) total = ajouter(total, jour, x.rangs, x.temps)
  return total
}

/**
 * Rangs par heure, ou null si on ne peut pas savoir. Seuls comptent les jours où
 * un projet a des rangs et du temps : sinon, oublier le chronomètre fausserait tout.
 */
export function vitesse(journaux: Journal[], periode?: Periode): number | null {
  let [rangs, temps] = [0, 0]
  const [de, a] = periode ? [cleJour(periode.debut), cleJour(periode.fin)] : ['', '~']
  for (const journal of journaux) {
    for (const [jour, x] of Object.entries(journal)) {
      if (jour < de || jour >= a || x.rangs === 0 || x.temps === 0) continue
      rangs += x.rangs
      temps += x.temps
    }
  }
  return temps < TEMPS_MINIMUM ? null : (rangs * 60 * MINUTE) / temps
}

/** Un chronomètre lancé par erreur quelques secondes ne fait pas une journée d'ouvrage. */
const estActif = (x: Journee | undefined) => x !== undefined && (x.rangs > 0 || x.temps >= MINUTE)

/** Les jours où il s'est passé quelque chose, du plus ancien au plus récent. */
export const joursActifs = (journal: Journal) =>
  Object.keys(journal)
    .filter((jour) => estActif(journal[jour]))
    .sort()

function lireJour(cle: string) {
  const [a, m, j] = cle.split('-').map(Number)
  return new Date(a, m - 1, j)
}
/** Passe par le calendrier : un jour de changement d'heure ne dure pas 24 heures. */
export const decaler = (d: Date, jours: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + jours)

/** Jours d'affilée. La série en cours tient encore si rien n'a été fait aujourd'hui. */
export function series(journal: Journal, maintenant: number) {
  let [record, longueur] = [0, 0]
  let attendu = ''
  for (const jour of joursActifs(journal)) {
    longueur = jour === attendu ? longueur + 1 : 1
    record = Math.max(record, longueur)
    attendu = cleJour(decaler(lireJour(jour), 1))
  }
  const aujourdhui = cleJour(maintenant)
  const enCours = attendu === aujourdhui || attendu === cleJour(decaler(new Date(maintenant), 1))
  return { actuelle: enCours ? longueur : 0, record }
}

/** Jour de la semaine le plus chargé (0 : dimanche), ou null sans donnée. */
export function jourFavori(journal: Journal, mesure: keyof Journee): number | null {
  const totaux = Array<number>(7).fill(0)
  for (const [jour, x] of Object.entries(journal)) totaux[lireJour(jour).getDay()] += x[mesure]
  const max = Math.max(...totaux)
  return max > 0 ? totaux.indexOf(max) : null
}
