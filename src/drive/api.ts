/** Accès à l'espace du Drive réservé à l'app (« appDataFolder »). */

const API = 'https://www.googleapis.com/drive/v3'
const ENVOI = 'https://www.googleapis.com/upload/drive/v3/files'
/** Au-delà, Google demande un envoi en deux temps. */
const LIMITE_ENVOI_SIMPLE = 5_000_000

export type CodeErreur = 'jeton' | 'plein' | 'reseau' | 'api' | 'refuse' | 'inconnue'

export class ErreurDrive extends Error {
  code: CodeErreur
  constructor(code: CodeErreur, detail = '') {
    super(`${code} ${detail}`)
    this.code = code
  }
}

export interface FichierDrive {
  id: string
  name: string
  createdTime?: string
  appProperties?: Record<string, string>
}

export class Drive {
  #jeton: string
  constructor(jeton: string) {
    this.#jeton = jeton
  }

  async #appeler(url: string, options: RequestInit = {}): Promise<Response> {
    const entetes = new Headers(options.headers)
    entetes.set('Authorization', `Bearer ${this.#jeton}`)
    let reponse: Response
    try {
      reponse = await fetch(url, { ...options, headers: entetes })
    } catch {
      throw new ErreurDrive('reseau')
    }
    if (!reponse.ok) throw await traduire(reponse)
    return reponse
  }

  async compte(): Promise<string> {
    const reponse = await this.#appeler(`${API}/about?fields=user(emailAddress)`)
    return (await reponse.json()).user.emailAddress
  }

  async lister(): Promise<FichierDrive[]> {
    const fichiers: FichierDrive[] = []
    let page = ''
    do {
      const parametres = new URLSearchParams({
        spaces: 'appDataFolder',
        pageSize: '1000',
        orderBy: 'modifiedTime desc',
        fields: 'nextPageToken,files(id,name,createdTime,appProperties)',
      })
      if (page) parametres.set('pageToken', page)
      const reponse = await (await this.#appeler(`${API}/files?${parametres}`)).json()
      fichiers.push(...reponse.files)
      page = reponse.nextPageToken ?? ''
    } while (page)
    return fichiers
  }

  async telecharger(id: string): Promise<Blob> {
    return (await this.#appeler(`${API}/files/${id}?alt=media`)).blob()
  }

  /** Crée le fichier, ou remplace son contenu si `id` est donné. */
  async envoyer(
    nom: string,
    contenu: Blob,
    appProperties: Record<string, string> = {},
    id?: string,
  ): Promise<FichierDrive> {
    const infos = id
      ? { appProperties }
      : { name: nom, parents: ['appDataFolder'], appProperties }
    const method = id ? 'PATCH' : 'POST'
    const cible = id ? `${ENVOI}/${id}` : ENVOI
    const json = { 'Content-Type': 'application/json; charset=UTF-8' }

    if (contenu.size > LIMITE_ENVOI_SIMPLE) {
      const debut = await this.#appeler(`${cible}?uploadType=resumable`, {
        method,
        headers: json,
        body: JSON.stringify(infos),
      })
      const session = debut.headers.get('Location')
      if (!session) throw new ErreurDrive('inconnue', 'adresse d’envoi absente')
      return (await this.#appeler(session, { method: 'PUT', body: contenu })).json()
    }

    const limite = `pelotine-${crypto.randomUUID()}`
    const corps = new Blob([
      `--${limite}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`,
      JSON.stringify(infos),
      `\r\n--${limite}\r\nContent-Type: ${contenu.type || 'application/octet-stream'}\r\n\r\n`,
      contenu,
      `\r\n--${limite}--`,
    ])
    const reponse = await this.#appeler(`${cible}?uploadType=multipart`, {
      method,
      headers: { 'Content-Type': `multipart/related; boundary=${limite}` },
      body: corps,
    })
    return reponse.json()
  }

  async supprimer(id: string) {
    await this.#appeler(`${API}/files/${id}`, { method: 'DELETE' })
  }
}

async function traduire(reponse: Response): Promise<ErreurDrive> {
  const detail = await reponse.text().catch(() => '')
  if (reponse.status === 401) return new ErreurDrive('jeton')
  if (/storageQuotaExceeded/.test(detail)) return new ErreurDrive('plein')
  if (/accessNotConfigured|SERVICE_DISABLED/.test(detail)) return new ErreurDrive('api')
  if (/insufficientPermissions|insufficientScopes|ACCESS_TOKEN_SCOPE/.test(detail)) {
    return new ErreurDrive('refuse')
  }
  // Google est surchargé ou limite les appels : pareil qu'une coupure, on réessaiera.
  if (reponse.status === 429 || reponse.status >= 500 || /rateLimit/i.test(detail)) {
    return new ErreurDrive('reseau')
  }
  return new ErreurDrive('inconnue', `${reponse.status} ${detail.slice(0, 200)}`)
}
