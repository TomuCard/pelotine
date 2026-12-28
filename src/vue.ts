/**
 * Position de lecture d'un patron, propre à chaque appareil : elle dépend de
 * la taille de l'écran, donc elle ne fait pas partie du projet.
 */
export interface Vue {
  page: number
  zoom: number
  /** Défilement, en fraction de la page. */
  x: number
  y: number
}

const DEBUT: Vue = { page: 1, zoom: 1, x: 0, y: 0 }
const cle = (patron: string) => `pelotine.vue.${patron}`

export function lireVue(patron: string): Vue {
  try {
    return { ...DEBUT, ...JSON.parse(localStorage.getItem(cle(patron)) ?? '{}') }
  } catch {
    return DEBUT
  }
}

export function garderVue(patron: string, vue: Vue) {
  try {
    localStorage.setItem(cle(patron), JSON.stringify(vue))
  } catch {
    // Stockage plein : perdre la position de lecture est sans gravité.
  }
}

export const oublierVue = (patron: string) => localStorage.removeItem(cle(patron))
