import { registerSW } from 'virtual:pwa-register'
import { planifier } from './planifier'
import { saisieEnCours } from './saisie'

const UNE_HEURE = 60 * 60 * 1000

/** Cherche les nouvelles versions et les installe sans gêner la personne. */
export function activerMisesAJour() {
  const installer = registerSW({
    onNeedRefresh: () => planifier(() => void installer(true), saisieEnCours),
    onRegisteredSW: (_url, enregistrement) => {
      if (!enregistrement) return
      // Hors ligne, la recherche échoue : on réessaiera au prochain passage.
      const chercher = () => void enregistrement.update().catch(() => {})
      setInterval(chercher, UNE_HEURE)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') chercher()
      })
    },
  })
}
