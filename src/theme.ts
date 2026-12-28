import { useSyncExternalStore } from 'react'

// index.html lit aussi cette clé, pour ne pas afficher de blanc au démarrage.
const CLE = 'pelotine.theme'

const abonnes = new Set<() => void>()

const estSombre = () => document.documentElement.dataset.theme === 'sombre'

function appliquer(sombre: boolean) {
  if (sombre) document.documentElement.dataset.theme = 'sombre'
  else delete document.documentElement.dataset.theme
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', sombre ? '#000000' : '#174a43')
  abonnes.forEach((f) => f())
}

export function changerTheme(sombre: boolean) {
  localStorage.setItem(CLE, sombre ? 'sombre' : 'clair')
  appliquer(sombre)
}

function abonner(f: () => void) {
  abonnes.add(f)
  return () => void abonnes.delete(f)
}

export const useThemeSombre = () => useSyncExternalStore(abonner, estSombre)
