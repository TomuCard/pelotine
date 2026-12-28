/** Règles de comptage : fonctions pures, sans affichage ni stockage. */
import { basculer, CHRONO_VIDE, corriger, type Chrono } from './chrono'
import { noterCorrection, noterRangs, noterSeance, type Journal } from './journal'
import type { Laine } from './laines'
import type { Patron } from './patrons'

export interface CompteurLibre {
  id: string
  nom: string
  type: 'libre'
  /** Total compté depuis le début, répétitions comprises. */
  valeur: number
  /** Repart à 1 après ce nombre. */
  repetition: number | null
  /** Repart à 0 à chaque changement de rang. */
  remiseAZero: boolean
}

/** Se déduit toujours du rang : il n'a pas de valeur propre. */
export interface CompteurLie {
  id: string
  nom: string
  type: 'lie'
  debut: number
  fin: number | null
  repetition: number | null
}

export type Compteur = CompteurLibre | CompteurLie

export interface Rappel {
  id: string
  texte: string
  rang: number
  /** Revient tous les n rangs après le premier. */
  intervalle: number | null
  /** Dernier rang où un rappel qui revient s'affiche, ou null s'il n'y a pas de fin. */
  fin: number | null
}

interface Instantane {
  rang: number
  valeurs: Record<string, number>
  /** Date de l'action. Absente des actions d'avant les parties. */
  le?: number
  /** Pièce en cours, si le projet a des parties. */
  piece?: number
  faits?: number
}

/** Ce qui se compte : chaque partie d'un projet a le sien. */
export interface Suivi {
  /** Rang dans la pièce en cours. */
  rang: number
  compteurs: Compteur[]
  rappels: Rappel[]
  historique: Instantane[]
}

/** Morceau de l'ouvrage compté à part : une couleur, une manche… */
export interface Partie {
  id: string
  nom: string
  /** Nombre de pièces identiques à faire. Chacune compte ses rangs depuis 0. */
  pieces: number
  /** Pièce en cours, à partir de 1. */
  piece: number
  rangsParPiece: number | null
  /** Rangs des pièces déjà faites. */
  faits: number
  /**
   * null pour la partie ouverte : son suivi est celui du projet. Les patrons,
   * grilles et rappels n'ont ainsi jamais à savoir quelle partie est ouverte.
   */
  suivi: Suivi | null
}

export interface Projet extends Suivi {
  id: string
  nom: string
  fil: string
  outil: string
  notes: string
  /** Nom du dossier, vide si le projet n'est pas rangé. */
  dossier: string
  archive: boolean
  creeLe: number
  modifieLe: number
  /** Date de la photo, ou null sans photo. L'image est stockée à part. */
  photoLe: number | null
  /** Vide tant que le projet est d'un seul tenant. Sinon, une seule partie est ouverte. */
  parties: Partie[]
  laines: Laine[]
  chrono: Chrono
  patrons: Patron[]
  journal: Journal
}

const TAILLE_HISTORIQUE = 50

export function nouveauProjet(champs: Pick<Projet, 'nom' | 'fil' | 'outil' | 'notes'> & Partial<Pick<Projet, 'dossier'>>): Projet {
  const maintenant = Date.now()
  return {
    dossier: '',
    ...champs,
    id: crypto.randomUUID(),
    archive: false,
    creeLe: maintenant,
    modifieLe: maintenant,
    photoLe: null,
    rang: 0,
    compteurs: [
      {
        id: crypto.randomUUID(),
        nom: 'Mailles',
        type: 'libre',
        valeur: 0,
        repetition: null,
        remiseAZero: true,
      },
    ],
    rappels: [],
    parties: [],
    laines: [],
    chrono: CHRONO_VIDE,
    patrons: [],
    historique: [],
    journal: {},
  }
}

/** Même ouvrage à refaire : compteurs, chronomètre et pelotes utilisées repartent de zéro. */
export function dupliquer(projet: Projet): Projet {
  const maintenant = Date.now()
  return {
    ...projet,
    id: crypto.randomUUID(),
    nom: `${projet.nom} (copie)`,
    archive: false,
    creeLe: maintenant,
    modifieLe: maintenant,
    ...aZero(projet),
    parties: projet.parties.map((x) => ({
      ...x,
      piece: 1,
      faits: 0,
      suivi: x.suivi && aZero(x.suivi),
    })),
    laines: projet.laines.map((l) => ({ ...l, pelotes: 0 })),
    chrono: CHRONO_VIDE,
    // Chaque copie a ses propres fichiers, pour pouvoir supprimer l'une sans l'autre.
    patrons: projet.patrons.map((p) => ({
      ...p,
      id: crypto.randomUUID(),
      surligneurs: [],
      grilles: p.grilles.map((g) => ({ ...g, rang: 1, maille: 1 })),
    })),
    journal: {},
  }
}

const aZero = ({ compteurs, rappels }: Suivi): Suivi => ({
  rang: 0,
  compteurs: compteurs.map((c) => (c.type === 'libre' ? { ...c, valeur: 0 } : c)),
  rappels,
  historique: [],
})

export const partieOuverte = (projet: Projet) => projet.parties.find((x) => x.suivi === null)

/** Rangs faits dans la partie ouverte, toutes pièces comprises. */
const rangsFaits = (projet: Projet) => (partieOuverte(projet)?.faits ?? 0) + projet.rang

export function memoriser(projet: Projet, maintenant: number): Projet {
  const partie = partieOuverte(projet)
  const valeurs: Record<string, number> = {}
  for (const c of projet.compteurs) if (c.type === 'libre') valeurs[c.id] = c.valeur
  return {
    ...projet,
    historique: [
      ...projet.historique,
      {
        rang: projet.rang,
        valeurs,
        le: maintenant,
        ...(partie && { piece: partie.piece, faits: partie.faits }),
      },
    ].slice(-TAILLE_HISTORIQUE),
  }
}

export function fixerRang(projet: Projet, rang: number, maintenant = Date.now()): Projet {
  if (rang < 0 || rang === projet.rang) return projet
  return {
    ...memoriser(projet, maintenant),
    rang,
    journal: noterRangs(projet.journal, rang - projet.rang, maintenant),
    compteurs: projet.compteurs.map((c) =>
      c.type === 'libre' && c.remiseAZero ? { ...c, valeur: 0 } : c,
    ),
  }
}

export function fixerValeur(
  projet: Projet,
  id: string,
  valeur: number,
  maintenant = Date.now(),
): Projet {
  const compteur = projet.compteurs.find((c) => c.id === id)
  if (compteur?.type !== 'libre' || valeur < 0 || valeur === compteur.valeur) return projet
  return {
    ...memoriser(projet, maintenant),
    compteurs: projet.compteurs.map((c) => (c === compteur ? { ...compteur, valeur } : c)),
  }
}

export function ajouter(projet: Projet, id: string, pas: 1 | -1): Projet {
  const compteur = projet.compteurs.find((c) => c.id === id)
  return compteur?.type === 'libre' ? fixerValeur(projet, id, compteur.valeur + pas) : projet
}

export function annuler(projet: Projet, maintenant = Date.now()): Projet {
  const dernier = projet.historique.at(-1)
  if (!dernier) return projet
  const { piece, faits } = dernier
  const avant = {
    ...projet,
    rang: dernier.rang,
    parties:
      piece === undefined || faits === undefined
        ? projet.parties
        : projet.parties.map((x) => (x.suivi === null ? { ...x, piece: Math.min(piece, x.pieces), faits } : x)),
  }
  return {
    ...avant,
    journal: noterRangs(projet.journal, rangsFaits(avant) - rangsFaits(projet), maintenant),
    compteurs: projet.compteurs.map((c) =>
      c.type === 'libre' ? { ...c, valeur: dernier.valeurs[c.id] ?? c.valeur } : c,
    ),
    historique: projet.historique.slice(0, -1),
  }
}

export const basculerChrono = (projet: Projet, maintenant = Date.now()): Projet => ({
  ...projet,
  journal: noterSeance(projet.journal, projet.chrono, maintenant),
  chrono: basculer(projet.chrono, maintenant),
})

export const corrigerChrono = (projet: Projet, total: number, maintenant = Date.now()): Projet => ({
  ...projet,
  journal: noterCorrection(projet.journal, projet.chrono, total, maintenant),
  chrono: corriger(projet.chrono, total, maintenant),
})

export interface Lecture {
  etat: 'avant' | 'en-cours' | 'fini'
  /** Position dans la répétition, ou total s'il n'y en a pas. */
  position: number
  /** Numéro de la répétition en cours, à partir de 1. */
  tour: number | null
}

export function lire(compteur: Compteur, rang: number): Lecture {
  let total: number
  let etat: Lecture['etat'] = 'en-cours'
  if (compteur.type === 'libre') {
    total = compteur.valeur
  } else {
    if (rang < compteur.debut) etat = 'avant'
    else if (compteur.fin !== null && rang > compteur.fin) etat = 'fini'
    const borne = etat === 'fini' ? compteur.fin! : rang
    total = etat === 'avant' ? 0 : borne - compteur.debut + 1
  }
  const n = compteur.repetition
  if (n === null || total === 0) return { etat, position: total, tour: n === null ? null : 1 }
  return { etat, position: ((total - 1) % n) + 1, tour: Math.floor((total - 1) / n) + 1 }
}

export function rappelsAuRang(rappels: Rappel[], rang: number): Rappel[] {
  return rappels.filter((r) =>
    r.intervalle === null
      ? rang === r.rang
      : rang >= r.rang && (r.fin === null || rang <= r.fin) && (rang - r.rang) % r.intervalle === 0,
  )
}
