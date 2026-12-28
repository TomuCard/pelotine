export interface Chrono {
  /** Temps des séances terminées, en millisecondes. */
  cumul: number
  /** Heure de départ de la séance en cours, ou null en pause. */
  depuis: number | null
}

export const CHRONO_VIDE: Chrono = { cumul: 0, depuis: null }

/**
 * Le temps se déduit de l'heure de départ : il reste juste quand l'écran est
 * verrouillé ou l'app fermée.
 */
export function ecoule(chrono: Chrono, maintenant: number) {
  // L'horloge du téléphone peut reculer.
  return chrono.cumul + (chrono.depuis === null ? 0 : Math.max(0, maintenant - chrono.depuis))
}

export function basculer(chrono: Chrono, maintenant: number): Chrono {
  return chrono.depuis === null
    ? { ...chrono, depuis: maintenant }
    : { cumul: ecoule(chrono, maintenant), depuis: null }
}

/** Remplace le temps total, sans arrêter une séance en cours. */
export function corriger(chrono: Chrono, total: number, maintenant: number): Chrono {
  return { cumul: total, depuis: chrono.depuis === null ? null : maintenant }
}

export function formater(ms: number) {
  const s = Math.floor(ms / 1000)
  const deux = (n: number) => String(n).padStart(2, '0')
  return `${Math.floor(s / 3600)}:${deux(Math.floor(s / 60) % 60)}:${deux(s % 60)}`
}
