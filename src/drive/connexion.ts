import { useSyncExternalStore } from 'react'
import type { Projet } from '../compteurs'
import { ErreurSauvegarde } from '../sauvegarde'
import { occuper } from '../saisie'
import { empreinte, type Article } from '../stock'
import {
  appliquerCreation,
  appliquerDistant,
  fusionnerStock,
  lireCreations,
  lireEtat,
  lireTout,
  surChangement,
} from '../stockage'
import type { Creation } from '../creations'
import { lireSuppressions } from '../suppressions'
import { Drive, ErreurDrive, type CodeErreur } from './api'
import { demanderJeton, ErreurFenetre, revoquer, type Jeton } from './google'
import { lireArchive, listerArchives, synchroniser, type Appareil } from './synchro'

/** Ce que l'appareil retient de la sauvegarde. */
interface Memoire {
  active: boolean
  compte: string | null
  derniere: number | null
  bases: Record<string, string>
  basesCreations: Record<string, string>
  /** Le stock tel qu'il est dans le Drive. */
  stock: string
}

export interface EtatDrive extends Memoire {
  occupe: boolean
  /** Faux quand Google demande de retoucher le bouton. */
  autorise: boolean
  erreur: string | null
  conflits: string[]
}

const CLE = 'pelotine.drive'
const CLE_JETON = 'pelotine.drive.jeton'
const VIDE: Memoire = { active: false, compte: null, derniere: null, bases: {}, basesCreations: {}, stock: '' }
/** Laisse finir une série d'appuis avant de sauvegarder. */
const DELAI = 5000

function lire<T>(magasin: Storage, cle: string): T | null {
  try {
    return JSON.parse(magasin.getItem(cle) ?? 'null')
  } catch {
    return null
  }
}

/** Pour recevoir ce qui a changé ailleurs pendant que l'app reste ouverte. */
const INTERVALLE = 60_000

// Le jeton dure une heure. Il est partagé entre les onglets et survit à la fermeture :
// sinon, chaque nouvel onglet afficherait une vieille version sans rien vérifier.
let jeton = lire<Jeton>(localStorage, CLE_JETON)
const jetonValide = () => jeton !== null && jeton.expire > Date.now()

let etat: EtatDrive = {
  ...VIDE,
  ...lire<Memoire>(localStorage, CLE),
  occupe: false,
  autorise: jetonValide(),
  erreur: null,
  conflits: [],
}
const abonnes = new Set<() => void>()

function publier(suite: Partial<EtatDrive>) {
  etat = { ...etat, ...suite }
  abonnes.forEach((prevenir) => prevenir())
}

function retenir(suite: Partial<Memoire>) {
  // Relu à chaque fois : un autre onglet a pu avancer.
  const memoire = { ...VIDE, ...lire<Memoire>(localStorage, CLE), ...suite }
  localStorage.setItem(CLE, JSON.stringify(memoire))
  publier(memoire)
}

function changerJeton(nouveau: Jeton | null) {
  jeton = nouveau
  if (nouveau) localStorage.setItem(CLE_JETON, JSON.stringify(nouveau))
  else localStorage.removeItem(CLE_JETON)
  publier({ autorise: jetonValide() })
}

const appareil: Appareil = {
  lireTout,
  appliquer: appliquerDistant,
  lireSuppressions,
  lireBases: () => lire<Memoire>(localStorage, CLE)?.bases ?? {},
  noterBase(id, version) {
    const bases = { ...this.lireBases() }
    if (version === null) delete bases[id]
    else bases[id] = version
    retenir({ bases })
  },
  fusionnerStock,
  noterStock: (stock) => retenir({ stock }),
  lireCreations,
  appliquerCreation,
  lireBasesCreations: () => lire<Memoire>(localStorage, CLE)?.basesCreations ?? {},
  noterBaseCreation(id, version) {
    retenir({ basesCreations: { ...this.lireBasesCreations(), [id]: version } })
  },
}

const MESSAGES: Record<Exclude<CodeErreur, 'jeton'>, string> = {
  plein: 'Votre Google Drive est plein. Libérez de la place, puis réessayez.',
  reseau: 'Google Drive est injoignable pour le moment. Pelotine réessaiera.',
  api: "La sauvegarde n'est pas encore activée pour Pelotine : l'API Google Drive est désactivée dans le projet Google.",
  refuse:
    "Pelotine n'a pas reçu l'accès à son espace de sauvegarde. Reconnectez-vous et cochez la case de Google Drive.",
  inconnue: "La sauvegarde Google Drive a échoué. Vos projets sont intacts sur cet appareil.",
}

function signaler(erreur: unknown) {
  if (erreur instanceof ErreurFenetre) {
    publier({
      erreur:
        "La fenêtre de Google ne s'est pas ouverte. Autorisez les fenêtres pour Pelotine, puis réessayez.",
    })
  } else if (erreur instanceof ErreurSauvegarde) {
    publier({ erreur: erreur.message })
  } else if (erreur instanceof ErreurDrive && erreur.code === 'jeton') {
    changerJeton(null)
  } else {
    console.error(erreur)
    publier({ erreur: MESSAGES[erreur instanceof ErreurDrive ? (erreur.code as 'inconnue') : 'inconnue'] })
  }
}

/** Un seul onglet à la fois, sinon les mêmes fichiers seraient créés deux fois. */
async function seul(action: () => Promise<void>) {
  if (!navigator.locks) return action()
  // On attend son tour : au rechargement, l'ancienne page tient parfois encore le verrou.
  await navigator.locks.request('pelotine-drive', action)
}

export async function sauvegarder() {
  if (!etat.active || etat.occupe || !navigator.onLine) return
  if (!jetonValide()) return publier({ autorise: false })
  publier({ occupe: true })
  try {
    await seul(async () => {
      const debut = Date.now()
      const { conflits } = await synchroniser(new Drive(jeton!.valeur), appareil)
      retenir({ derniere: debut })
      publier({ erreur: null, conflits: [...etat.conflits, ...conflits] })
    })
  } catch (erreur) {
    signaler(erreur)
  }
  publier({ occupe: false })
  // Un changement a pu arriver pendant la sauvegarde.
  if (!etat.erreur && etat.autorise) prevoir()
}

/** À appeler directement depuis un appui. */
export async function connecter() {
  publier({ erreur: null })
  // La fenêtre de Google met l'app en arrière-plan : ce n'est pas le moment de recharger.
  const liberer = occuper()
  try {
    if (!jetonValide()) {
      const nouveau = await demanderJeton(etat.compte)
      if (!nouveau) return
      changerJeton(nouveau)
    }
    const compte = await new Drive(jeton!.valeur).compte().catch((erreur) => {
      if (erreur instanceof ErreurDrive && erreur.code !== 'inconnue') throw erreur
      return null
    })
    // Autre compte, autre Drive : les repères de l'ancien ne valent plus rien.
    const change = etat.compte !== null && compte !== null && compte !== etat.compte
    retenir({ active: true, compte: compte ?? etat.compte, ...(change ? { bases: {}, basesCreations: {}, stock: '' } : {}) })
    await sauvegarder()
  } catch (erreur) {
    signaler(erreur)
  } finally {
    liberer()
  }
}

/** Arrête la sauvegarde. Les projets restent sur l'appareil et dans le Drive. */
export function deconnecter() {
  if (jetonValide()) void revoquer(jeton!.valeur).catch(() => {})
  changerJeton(null)
  retenir(VIDE)
  publier({ erreur: null, conflits: [] })
}

export const oublierConflits = () => publier({ conflits: [] })

async function avecDrive<T>(action: (drive: Drive) => Promise<T>): Promise<T> {
  if (!jetonValide()) {
    changerJeton(null)
    throw new ErreurDrive('jeton')
  }
  return action(new Drive(jeton!.valeur))
}
export const joursArchives = () => avecDrive(listerArchives)
export const ouvrirArchive = (jour: string) => avecDrive((drive) => lireArchive(drive, jour))

export function resteASauvegarder(
  { projets, stock, creations }: { projets: Projet[]; stock: Article[]; creations: Creation[] },
  { bases, basesCreations, stock: envoye }: Pick<Memoire, 'bases' | 'basesCreations' | 'stock'>,
) {
  const supprime = lireSuppressions().some(
    (id) => bases[id] && bases[id] !== 'supprime' && !projets.some((p) => p.id === id),
  )
  return (
    supprime ||
    empreinte(stock) !== envoye ||
    creations.some((c) => basesCreations[c.id] !== String(c.modifieLe)) ||
    projets.some((p) => bases[p.id] !== String(p.modifieLe))
  )
}

let minuterie: ReturnType<typeof setTimeout> | undefined
function prevoir() {
  const { projets, stock, creations } = lireEtat()
  if (!etat.active || !projets || !resteASauvegarder({ projets, stock, creations }, etat)) return
  clearTimeout(minuterie)
  minuterie = setTimeout(() => void sauvegarder(), DELAI)
}

/** Sauvegarde après chaque changement, au retour du réseau et à la réouverture. */
export function activerSauvegardeAuto() {
  surChangement(prevoir)
  window.addEventListener('online', () => void sauvegarder())
  document.addEventListener('visibilitychange', () => {
    // En quittant : on n'attend pas la fin du délai. En revenant : on reçoit les nouveautés.
    clearTimeout(minuterie)
    void sauvegarder()
  })
  // Connexion, déconnexion ou sauvegarde faites dans un autre onglet.
  window.addEventListener('storage', ({ key }) => {
    if (key === CLE_JETON) jeton = lire<Jeton>(localStorage, CLE_JETON)
    else if (key !== CLE) return
    publier({ ...VIDE, ...lire<Memoire>(localStorage, CLE), autorise: jetonValide() })
  })
  setInterval(() => {
    if (document.visibilityState === 'visible') void sauvegarder()
  }, INTERVALLE)
  void sauvegarder()
}

export function useDrive() {
  return useSyncExternalStore(
    (prevenir) => {
      abonnes.add(prevenir)
      return () => abonnes.delete(prevenir)
    },
    () => etat,
  )
}
