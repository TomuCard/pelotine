/** Ce qu'un nouveau visiteur a déjà passé dans l'écran de bienvenue. */
const CLE = 'pelotine.bienvenue'

export type Etape = 'installer' | 'google' | 'fini'

export function lireEtape(): Etape {
  const etape = localStorage.getItem(CLE)
  return etape === 'google' || etape === 'fini' ? etape : 'installer'
}

export const noterEtape = (etape: Etape) => localStorage.setItem(CLE, etape)
