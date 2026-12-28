import { useSyncExternalStore } from 'react'

// Les adresses utilisent « # » : GitHub Pages n'a ainsi qu'une page à servir.
export function useRoute() {
  const chemin = useSyncExternalStore(
    (prevenir) => {
      window.addEventListener('hashchange', prevenir)
      return () => window.removeEventListener('hashchange', prevenir)
    },
    () => window.location.hash,
  )
  return chemin.replace(/^#\/?/, '').split('/').filter(Boolean)
}

/** Remplace la page actuelle : « retour » ne ramène pas à un formulaire déjà validé. */
export function remplacerPar(chemin: string) {
  window.location.replace(`#/${chemin}`)
}
