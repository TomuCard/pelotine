import { ErreurDrive } from './api'

/** Identifiant public de l'app chez Google. Ce n'est pas un secret. */
const CLIENT = '112821643298-67385ajko3nss5pjt9mbt6q2lftpje5p.apps.googleusercontent.com'
const ACCES = 'https://www.googleapis.com/auth/drive.appdata'
const SCRIPT = 'https://accounts.google.com/gsi/client'

interface Reponse {
  access_token?: string
  expires_in?: number | string
  error?: string
}
interface Oauth2 {
  initTokenClient(options: {
    client_id: string
    scope: string
    prompt: string
    login_hint?: string
    callback: (r: Reponse) => void
    error_callback: (e: { type: string }) => void
  }): { requestAccessToken(): void }
  hasGrantedAllScopes(r: Reponse, acces: string): boolean
  revoke(jeton: string, fini: () => void): void
}
declare global {
  interface Window {
    google?: { accounts: { oauth2: Oauth2 } }
  }
}

export interface Jeton {
  valeur: string
  expire: number
}

let chargement: Promise<Oauth2> | null = null

/**
 * À appeler avant d'afficher le bouton : la fenêtre de Google doit s'ouvrir
 * juste après l'appui, sinon le navigateur la bloque.
 */
export function preparerGoogle(): Promise<Oauth2> {
  chargement ??= new Promise<Oauth2>((resoudre, rejeter) => {
    const script = document.createElement('script')
    script.src = SCRIPT
    script.onload = () =>
      window.google ? resoudre(window.google.accounts.oauth2) : script.onerror!('')
    script.onerror = () => {
      script.remove()
      chargement = null
      rejeter(new ErreurDrive('reseau'))
    }
    document.head.append(script)
  })
  return chargement
}

/** Renvoie null si la personne referme la fenêtre de Google. */
export async function demanderJeton(compte: string | null): Promise<Jeton | null> {
  const oauth2 = await preparerGoogle()
  return new Promise((resoudre, rejeter) => {
    oauth2
      .initTokenClient({
        client_id: CLIENT,
        scope: ACCES,
        // Vide : Google ne redemande l'accord que s'il ne l'a pas déjà.
        prompt: '',
        login_hint: compte ?? undefined,
        callback: (r) => {
          if (r.error === 'access_denied') return resoudre(null)
          if (!r.access_token) return rejeter(new ErreurDrive('inconnue', r.error))
          if (!oauth2.hasGrantedAllScopes(r, ACCES)) return rejeter(new ErreurDrive('refuse'))
          // Une minute de marge.
          const duree = (Number(r.expires_in) - 60) * 1000
          resoudre({ valeur: r.access_token, expire: Date.now() + duree })
        },
        error_callback: ({ type }) =>
          type === 'popup_closed' ? resoudre(null) : rejeter(new ErreurFenetre()),
      })
      .requestAccessToken()
  })
}

export class ErreurFenetre extends Error {}

export async function revoquer(jeton: string) {
  const oauth2 = await preparerGoogle()
  await new Promise<void>((fini) => oauth2.revoke(jeton, fini))
}
