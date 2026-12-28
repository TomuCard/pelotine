import { useEffect } from 'react'

let occupations = 0

export const saisieEnCours = () => occupations > 0

/** Empêche une mise à jour de recharger la page jusqu'à l'appel de la fonction renvoyée. */
export function occuper() {
  occupations++
  return () => {
    occupations--
  }
}

/** À appeler dans chaque formulaire : une mise à jour ne doit pas effacer la saisie. */
export function useSaisie() {
  useEffect(occuper, [])
}
