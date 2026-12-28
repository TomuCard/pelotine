/** Parties et pièces d'un projet : fonctions pures. */
import {
  fixerRang,
  memoriser,
  partieOuverte,
  type CompteurLie,
  type Partie,
  type Projet,
  type Suivi,
} from './compteurs'
import { noterRangs } from './journal'

/** Un projet sans parties se montre comme une seule partie, d'une seule pièce. */
const SEULE: Partie = {
  id: 'seule',
  nom: 'Ouvrage',
  pieces: 1,
  piece: 1,
  rangsParPiece: null,
  faits: 0,
  suivi: null,
}
export const listerParties = ({ parties }: Projet) => (parties.length > 0 ? parties : [SEULE])
export const ouverte = (projet: Projet) => partieOuverte(projet) ?? SEULE

const suiviDe = ({ rang, compteurs, rappels, historique }: Suivi): Suivi => ({
  rang,
  compteurs,
  rappels,
  historique,
})

const rangDe = (projet: Projet, partie: Partie) => (partie.suivi ?? projet).rang

export const pieceFinie = (projet: Projet, partie = ouverte(projet)) =>
  partie.rangsParPiece !== null && rangDe(projet, partie) >= partie.rangsParPiece
export const partieFinie = (projet: Projet, partie = ouverte(projet)) =>
  partie.piece === partie.pieces && pieceFinie(projet, partie)

export const totalRangs = (projet: Projet) =>
  listerParties(projet).reduce((total, x) => total + x.faits + rangDe(projet, x), 0)

export function ouvrir(projet: Projet, id: string): Projet {
  const cible = projet.parties.find((x) => x.id === id)
  if (!cible?.suivi) return projet
  return {
    ...projet,
    ...cible.suivi,
    parties: projet.parties.map((x) => {
      if (x === cible) return { ...x, suivi: null }
      return x.suivi === null ? { ...x, suivi: suiviDe(projet) } : x
    }),
  }
}

export type Reglages = Pick<Partie, 'nom' | 'pieces' | 'rangsParPiece'>

/** Ajoute une partie et l'ouvre. Ses compteurs à la main sont ceux de la partie ouverte, à zéro. */
export function ajouterPartie(projet: Projet, reglages: Reglages, id: string = crypto.randomUUID()) {
  const parties = projet.parties.length > 0 ? projet.parties : [{ ...SEULE, id: crypto.randomUUID() }]
  const suivi: Suivi = { rang: 0, compteurs: librement(projet), rappels: [], historique: [] }
  const nouvelle: Partie = { id, ...reglages, piece: 1, faits: 0, suivi }
  return ouvrir({ ...projet, parties: [...parties, nouvelle] }, id)
}

const librement = (projet: Projet) =>
  projet.compteurs.flatMap((c) =>
    c.type === 'libre' ? [{ ...c, id: crypto.randomUUID(), valeur: 0 }] : [],
  )

/** Change les réglages de la partie ouverte. */
export const reglerPartie = (projet: Projet, reglages: Partial<Partie>): Projet => ({
  ...projet,
  parties: (projet.parties.length > 0
    ? projet.parties
    : [{ ...SEULE, id: crypto.randomUUID() }]
  ).map((x) => (x.suivi === null ? { ...x, ...reglages } : x)),
})

/** Déplace la partie ouverte d'une place. */
export function deplacerPartie(projet: Projet, pas: 1 | -1): Projet {
  const i = projet.parties.findIndex((x) => x.suivi === null)
  const parties = [...projet.parties]
  if (!parties[i] || !parties[i + pas]) return projet
  ;[parties[i], parties[i + pas]] = [parties[i + pas], parties[i]]
  return { ...projet, parties }
}

/** Retire la partie ouverte et ouvre sa voisine. La dernière partie ne se retire pas. */
export function retirerPartie(projet: Projet): Projet {
  const i = projet.parties.findIndex((x) => x.suivi === null)
  const voisine = projet.parties[i + 1] ?? projet.parties[i - 1]
  if (!voisine) return projet
  const { id } = projet.parties[i]
  const suite = ouvrir(projet, voisine.id)
  return { ...suite, parties: suite.parties.filter((x) => x.id !== id) }
}

/** Passe à la pièce suivante, au rang 0. Les rangs déjà faits restent comptés. */
export function commencerPiece(projet: Projet, maintenant = Date.now()): Projet {
  const { piece, pieces, faits } = ouverte(projet)
  if (piece >= pieces) return projet
  const suite = reglerPartie(memoriser(projet, maintenant), {
    piece: piece + 1,
    faits: faits + projet.rang,
  })
  return {
    ...suite,
    rang: 0,
    compteurs: suite.compteurs.map((c) => (c.type === 'libre' && c.remiseAZero ? { ...c, valeur: 0 } : c)),
  }
}

/** Après le dernier rang d'une pièce, commence la suivante. S'arrête à la dernière pièce. */
export function rangSuivant(projet: Projet, maintenant = Date.now()): Projet {
  if (partieFinie(projet)) return projet
  if (!pieceFinie(projet)) return fixerRang(projet, projet.rang + 1, maintenant)
  // Un seul appui, donc une seule action à annuler.
  const suite = commencerPiece(projet, maintenant)
  return { ...suite, rang: 1, journal: noterRangs(suite.journal, 1, maintenant) }
}

/** Corrige à la main le rang, et la pièce s'il y en a plusieurs. */
export function corriger(projet: Projet, rang: number, piece: number, maintenant = Date.now()): Projet {
  const avant = ouverte(projet)
  if (piece === avant.piece) return fixerRang(projet, rang, maintenant)
  const faits =
    avant.rangsParPiece === null
      ? Math.round((avant.faits / Math.max(1, avant.piece - 1)) * (piece - 1))
      : avant.rangsParPiece * (piece - 1)
  return { ...reglerPartie(memoriser(projet, maintenant), { piece, faits }), rang }
}

/** Où en est le projet, en une ligne. */
export function resumer(projet: Projet) {
  const { nom, piece, pieces } = ouverte(projet)
  return [
    projet.parties.length > 1 && nom,
    pieces > 1 && `Pièce ${piece} sur ${pieces}`,
    `Rang ${projet.rang}`,
  ]
    .filter(Boolean)
    .join(' · ')
}

/**
 * Avant les parties, on les imitait avec des compteurs mis bout à bout : Beige
 * du rang 1, Bleu du rang 501, chacun répété tous les 20 rangs. Renvoie ces
 * parties, ou null si les compteurs ne se lisent pas ainsi.
 */
export function deduireParties(projet: Projet): Partie[] | null {
  const lies = projet.compteurs.filter((c): c is CompteurLie => c.type === 'lie')
  if (projet.parties.length > 0 || lies.length < 2) return null
  // Ces rangs-là sont comptés depuis le début du projet : ils ne voudraient plus rien dire.
  if (projet.rappels.length > 0) return null
  if (projet.patrons.some((p) => p.grilles.some((g) => g.debut !== null))) return null

  const suite = [...lies].sort((a, b) => a.debut - b.debut)
  const parties: Partie[] = []
  for (const [i, c] of suite.entries()) {
    const n = c.repetition
    const suivant = suite[i + 1]
    if (n === null || (suivant && (suivant.debut === c.debut || (c.fin ?? 0) >= suivant.debut))) return null
    const fin = c.fin ?? (suivant ? suivant.debut - 1 : null)
    const fait = Math.max(0, Math.min(projet.rang, fin ?? projet.rang) - c.debut + 1)
    const pieces =
      fin === null
        ? Math.max(parties[i - 1].pieces, Math.ceil(fait / n))
        : Math.ceil((fin - c.debut + 1) / n)
    const piece = Math.max(1, Math.ceil(fait / n))
    const rang = fait - (piece - 1) * n
    const libres = librement(projet)
    parties.push({
      id: c.id,
      nom: c.nom,
      pieces,
      piece,
      rangsParPiece: n,
      faits: fait - rang,
      suivi: { rang, compteurs: libres, rappels: [], historique: [] },
    })
  }
  return parties
}

/** Remplace ces compteurs par des parties, et ouvre celle en cours. */
export function transformer(projet: Projet): Projet {
  const parties = deduireParties(projet)
  if (!parties) return projet
  const enCours = parties.filter((x) => x.suivi!.rang > 0).at(-1) ?? parties[0]
  return {
    ...projet,
    ...enCours.suivi!,
    compteurs: projet.compteurs.filter((c) => c.type === 'libre'),
    parties: parties.map((x) => (x === enCours ? { ...x, suivi: null } : x)),
  }
}
