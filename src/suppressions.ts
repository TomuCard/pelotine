/**
 * Projets supprimés volontairement ici. Sans cette liste, des données perdues
 * par le navigateur passeraient pour des suppressions et videraient le Drive.
 */
const CLE = 'pelotine.supprimes'

export function lireSuppressions(): string[] {
  try {
    return JSON.parse(localStorage.getItem(CLE) ?? '[]')
  } catch {
    return []
  }
}

export function noterSuppression(id: string, supprime: boolean) {
  const autres = lireSuppressions().filter((x) => x !== id)
  localStorage.setItem(CLE, JSON.stringify(supprime ? [...autres, id] : autres))
}
