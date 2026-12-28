import { useEffect } from 'react'

const CLE = 'pelotine.ecran-allume'

export const lireEcranAllume = () => localStorage.getItem(CLE) !== 'non'
export const garderEcranAllume = (actif: boolean) =>
  localStorage.setItem(CLE, actif ? 'oui' : 'non')

export const peutGarderAllume = 'wakeLock' in navigator

export function useEcranAllume(actif: boolean) {
  useEffect(() => {
    if (!actif || !peutGarderAllume) return
    let verrou: WakeLockSentinel | null = null
    let termine = false
    // Le système libère le verrou quand l'app est cachée : on le redemande au retour.
    const demander = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const obtenu = await navigator.wakeLock.request('screen')
        if (termine) void obtenu.release()
        else verrou = obtenu
      } catch {
        // Refusé, par exemple en économie d'énergie : l'écran s'éteindra normalement.
      }
    }
    void demander()
    document.addEventListener('visibilitychange', demander)
    return () => {
      termine = true
      document.removeEventListener('visibilitychange', demander)
      void verrou?.release()
    }
  }, [actif])
}
