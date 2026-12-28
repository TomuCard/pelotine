/** Reconnaît le navigateur, seulement pour montrer les bonnes étapes d'installation. */
export type Navigateur = 'iphone' | 'chrome' | 'firefox' | 'samsung' | 'integre' | 'ordinateur'

export function lireNavigateur(
  agent = navigator.userAgent,
  doigts = navigator.maxTouchPoints ?? 0,
): Navigateur {
  // Un iPad récent se présente comme un Mac, mais avec un écran tactile.
  const iphone = /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && doigts > 1)
  if (!iphone && !/Android/.test(agent)) return 'ordinateur'
  // Page ouverte dans une autre app : ni installation, ni connexion Google.
  if (/FBAN|FBAV|Instagram|Messenger|; wv\)/.test(agent)) return 'integre'
  if (iphone) return 'iphone'
  if (/Firefox/.test(agent)) return 'firefox'
  return /SamsungBrowser/.test(agent) ? 'samsung' : 'chrome'
}

export const GUIDES: Record<Exclude<Navigateur, 'integre' | 'ordinateur'>, { nom: string; etapes: string[] }> = {
  chrome: {
    nom: 'Sur Android, avec Chrome',
    etapes: [
      'Ouvrez le menu ⋮ du navigateur.',
      "Touchez « Ajouter à l'écran d'accueil », puis « Installer ».",
    ],
  },
  firefox: {
    nom: 'Sur Android, avec Firefox',
    etapes: [
      'Ouvrez le menu ⋮ du navigateur.',
      "Touchez « Installer » ou « Ajouter à l'écran d'accueil ».",
      "Validez l'ajout de l'icône.",
    ],
  },
  samsung: {
    nom: 'Sur Android, avec Samsung Internet',
    etapes: [
      "Touchez l'icône d'installation, dans la barre du navigateur.",
      "Validez l'installation. Si l'icône n'apparaît pas, ouvrez cette page avec Chrome.",
    ],
  },
  iphone: {
    nom: 'Sur iPhone, avec Safari',
    etapes: [
      "Touchez le bouton Partager. S'il n'est pas visible, touchez d'abord •••, près de l'adresse.",
      "Faites défiler, puis touchez « Sur l'écran d'accueil ».",
      "Si « Ouvrir comme app web » s'affiche, laissez-le activé. Touchez « Ajouter ».",
    ],
  },
}
