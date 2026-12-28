import { useEffect, useState } from 'react'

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

export function useInstallation() {
  const [installee, setInstallee] = useState(estInstallee)
  const [evenement, setEvenement] = useState<EvenementInstallation | null>(null)

  useEffect(() => {
    const proposer = (e: Event) => {
      e.preventDefault()
      setEvenement(e as EvenementInstallation)
    }
    const terminer = () => setInstallee(true)
    window.addEventListener('beforeinstallprompt', proposer)
    window.addEventListener('appinstalled', terminer)
    return () => {
      window.removeEventListener('beforeinstallprompt', proposer)
      window.removeEventListener('appinstalled', terminer)
    }
  }, [])

  // Le navigateur n'accepte qu'un seul appel à prompt() par événement.
  const installer = evenement
    ? () => {
        void evenement.prompt()
        setEvenement(null)
      }
    : null

  return { installee, installer }
}
