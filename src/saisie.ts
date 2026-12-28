import { useEffect } from 'react'

let formulairesOuverts = 0

export const saisieEnCours = () => formulairesOuverts > 0

/** À appeler dans chaque formulaire : une mise à jour ne doit pas effacer la saisie. */
export function useSaisie() {
  useEffect(() => {
    formulairesOuverts++
    return () => {
      formulairesOuverts--
    }
  }, [])
}
