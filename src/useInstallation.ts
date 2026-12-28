import { useSyncExternalStore } from 'react'

/** Événement propre à Chromium, absent des types du DOM. */
interface EvenementInstallation extends Event {
  prompt(): Promise<unknown>
}

function estInstallee() {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    // Safari sur iPhone
    ('standalone' in navigator && navigator.standalone === true)
  )
}

interface Etat {
  installee: boolean
  /** Installée à l'instant : cette page est encore celle du navigateur. */
  aOuvrir: boolean
  installer: (() => void) | null
}

let etat: Etat = { installee: estInstallee(), aOuvrir: false, installer: null }
const abonnes = new Set<() => void>()

function publier(suite: Partial<Etat>) {
  etat = { ...etat, ...suite }
  abonnes.forEach((prevenir) => prevenir())
}

// Écouté dès le chargement : l'événement n'arrive qu'une fois, parfois avant le premier écran.
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  publier({
    installer: () => {
      void (e as EvenementInstallation).prompt()
      // Le navigateur n'accepte qu'un seul appel à prompt() par événement.
      publier({ installer: null })
    },
  })
})
window.addEventListener('appinstalled', () =>
  publier({ installee: true, aOuvrir: !estInstallee(), installer: null }),
)

function abonner(prevenir: () => void) {
  abonnes.add(prevenir)
  return () => void abonnes.delete(prevenir)
}

export const useInstallation = () => useSyncExternalStore(abonner, () => etat)
