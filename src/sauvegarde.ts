import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate'
import { ENCRES, type Annotation, type Encre } from './annotations'
import type { Chrono } from './chrono'
import { basculerChrono, type Compteur, type Partie, type Projet, type Rappel, type Suivi } from './compteurs'
import type { Assemblage, Feuille } from './feuilles'
import { quart, type Point, type Rect } from './geometrie'
import { CASES_MAX, COINS, type Coin, type Grille } from './grilles'
import {
  COTE_MAX,
  FORME_MAX,
  FORME_MIN,
  imagesDe,
  lireAdresse,
  teinteDe,
  TEINTES_MAX,
  type Bloc,
  type Creation,
  type CreationComplete,
  type GrilleDessinee,
} from './creations'
import type { Journal } from './journal'
import type { Laine } from './laines'
import { GENRES, type Article, type Genre } from './stock'
import { borner, COULEURS, type Couleur, type Patron, type Signet } from './patrons'

/** Un projet et ses fichiers. */
export interface ProjetComplet {
  projet: Projet
  photo?: Blob
  patrons: Record<string, Blob[]>
}

/**
 * Le fichier est un ZIP : on peut l'ouvrir sans Pelotine et y retrouver ses
 * patrons.
 *
 * Augmenter VERSION à chaque ajout : une app plus ancienne, sur un autre
 * appareil, refuse alors le projet au lieu d'effacer ce qu'elle ne connaît pas.
 * Les anciennes versions doivent toujours pouvoir être lues.
 *   2 : annotations, signets, grilles, pages retouchées, dossiers et journal.
 *   3 : pelotes utilisées et leur prix.
 *   4 : stock, dans le fichier exporté seulement. Les projets n'ont pas changé :
 *       leur texte dans le Drive reste en version 3, que l'app d'avant sait lire.
 *   5 : patrons écrits dans l'app, dans leurs propres fichiers, et dernier rang d'un
 *       rappel. Un projet sans rappel de ce genre reste en version 3 dans le Drive.
 *   6 : parties et pièces, seulement pour les projets qui en ont.
 */
const VERSION = 6
const VERSION_CREATION = 5
const VERSION_STOCK = 4
function versionProjets(projets: Projet[]) {
  if (projets.some((p) => p.parties.length > 0)) return 6
  return projets.some((p) => p.rappels.some((r) => r.fin !== null)) ? 5 : 3
}
const SOMMAIRE = 'pelotine.json'
const cheminPhoto = (projet: Projet) => `photos/${projet.id}.jpg`
const cheminImage = (image: string) => `images/${image}.jpg`
const cheminPage = (patron: Patron, i: number) =>
  `patrons/${patron.id}/${i + 1}.${patron.type === 'pdf' ? 'pdf' : 'jpg'}`

export class ErreurSauvegarde extends Error {}

const octets = async (b: Blob) => new Uint8Array(await b.arrayBuffer())

export async function exporter(
  complets: ProjetComplet[],
  stock: Article[] = [],
  creations: CreationComplete[] = [],
  maintenant = Date.now(),
) {
  const contenu: Zippable = {}
  const projets: Projet[] = []
  for (const { projet, photo, patrons } of complets) {
    projets.push({
      // Sinon le temps continuerait de courir jusqu'au jour de l'import.
      ...(projet.chrono.depuis === null ? projet : basculerChrono(projet, maintenant)),
      photoLe: photo ? projet.photoLe : null,
      patrons: projet.patrons.filter((p) => patrons[p.id]),
    })
    // Photos et PDF sont déjà compressés.
    if (photo) contenu[cheminPhoto(projet)] = [await octets(photo), { level: 0 }]
    for (const patron of projet.patrons) {
      for (const [i, page] of (patrons[patron.id] ?? []).entries()) {
        contenu[cheminPage(patron, i)] = [await octets(page), { level: 0 }]
      }
    }
  }
  for (const { images } of creations) {
    for (const [id, image] of Object.entries(images)) {
      contenu[cheminImage(id)] = [await octets(image), { level: 0 }]
    }
  }
  contenu[SOMMAIRE] = strToU8(
    JSON.stringify({
      format: 'pelotine',
      version: VERSION,
      creeLe: maintenant,
      projets,
      stock,
      creations: creations.map(sansImagesPerdues),
    }),
  )
  return new Blob([zipSync(contenu)], { type: 'application/zip' })
}

export interface Contenu {
  projets: ProjetComplet[]
  stock: Article[]
  creations: CreationComplete[]
}

export async function lireSauvegarde(fichier: Blob): Promise<Contenu> {
  let contenu: Record<string, Uint8Array<ArrayBuffer>>
  let sommaire: Objet
  try {
    contenu = unzipSync(await octets(fichier)) as typeof contenu
    sommaire = objet(JSON.parse(strFromU8(contenu[SOMMAIRE])))
    if (sommaire.format !== 'pelotine') throw new Error()
  } catch {
    throw new ErreurSauvegarde("Ce fichier n'est pas une sauvegarde Pelotine, ou il est abîmé.")
  }
  verifierVersion(sommaire)
  try {
    const extraire = (chemin: string, type: string) => {
      const donnees = contenu[chemin]
      if (!donnees) throw new Error(`Fichier absent : ${chemin}`)
      return new Blob([donnees], { type })
    }
    const projets = liste(sommaire.projets, lireProjet).map((projet) => ({
      projet,
      photo: projet.photoLe === null ? undefined : extraire(cheminPhoto(projet), 'image/jpeg'),
      patrons: Object.fromEntries(
        projet.patrons.map((p) => [
          p.id,
          Array.from({ length: p.type === 'pdf' ? 1 : p.pages }, (_, i) =>
            extraire(cheminPage(p, i), p.type === 'pdf' ? 'application/pdf' : 'image/jpeg'),
          ),
        ]),
      ),
    }))
    const creations = listeFacultative(sommaire.creations, lireCreation).map((creation) => ({
      creation,
      images: Object.fromEntries(
        imagesDe(creation).map((id) => [id, extraire(cheminImage(id), 'image/jpeg')]),
      ),
    }))
    return { projets, stock: listeFacultative(sommaire.stock, lireArticle), creations }
  } catch {
    throw new ErreurSauvegarde("Cette sauvegarde est incomplète. Rien n'a été importé.")
  }
}

/** Projets en texte, sans leurs fichiers : le format des fichiers Google Drive. */
export const ecrireTexte = (projets: Projet[]) =>
  JSON.stringify({ format: 'pelotine', version: versionProjets(projets), projets })

export function lireTexte(texte: string): Projet[] {
  const sommaire = objet(JSON.parse(texte))
  verifierVersion(sommaire)
  return liste(sommaire.projets, lireProjet)
}

/** Le stock a son propre fichier dans le Drive, que l'app d'avant laisse tranquille. */
export const ecrireStock = (stock: Article[]) =>
  JSON.stringify({ format: 'pelotine', version: VERSION_STOCK, stock })

export function lireTexteStock(texte: string): Article[] {
  const sommaire = objet(JSON.parse(texte))
  verifierVersion(sommaire)
  return liste(sommaire.stock, lireArticle)
}

/** Une image absente de l'appareil ne peut pas être copiée : son bloc non plus. */
export const sansImagesPerdues = ({ creation, images }: CreationComplete): Creation => ({
  ...creation,
  blocs: creation.blocs.filter((b) => b.type !== 'image' || images[b.image]),
})

/** Chaque création a son propre fichier dans le Drive, que l'app d'avant laisse tranquille. */
export const ecrireCreation = (creation: Creation) =>
  JSON.stringify({ format: 'pelotine', version: VERSION_CREATION, creation })

export function lireTexteCreation(texte: string): Creation {
  const sommaire = objet(JSON.parse(texte))
  verifierVersion(sommaire)
  return lireCreation(objet(sommaire.creation))
}

function verifierVersion({ version }: Objet) {
  if (typeof version !== 'number' || version > VERSION) {
    throw new ErreurSauvegarde(
      "Cette sauvegarde vient d'une version plus récente de Pelotine. Mettez l'app à jour, puis réessayez.",
    )
  }
}

// --- Vérification : le fichier peut avoir été modifié ou venir d'ailleurs. ---

type Objet = Record<string, unknown>

function objet(v: unknown): Objet {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error('Objet attendu')
  return v as Objet
}
function liste<T>(v: unknown, lire: (o: Objet) => T): T[] {
  if (!Array.isArray(v)) throw new Error('Liste attendue')
  return v.map((x) => lire(objet(x)))
}
function chaine(v: unknown): string {
  if (typeof v !== 'string') throw new Error('Texte attendu')
  return v
}
function identifiant(v: unknown): string {
  if (chaine(v) === '') throw new Error('Identifiant vide')
  return v as string
}
function reel(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error('Nombre attendu')
  return v
}
function entier(v: unknown, min = 0): number {
  if (!Number.isInteger(v) || (v as number) < min) throw new Error('Entier attendu')
  return v as number
}
const ouNul = <T>(v: unknown, lire: (v: unknown) => T) => (v === null ? null : lire(v))

function lireCompteur(o: Objet): Compteur {
  const commun = {
    id: identifiant(o.id),
    nom: chaine(o.nom),
    repetition: ouNul(o.repetition, (v) => entier(v, 1)),
  }
  if (o.type === 'libre') {
    return { ...commun, type: 'libre', valeur: entier(o.valeur), remiseAZero: o.remiseAZero === true }
  }
  if (o.type !== 'lie') throw new Error('Compteur inconnu')
  return { ...commun, type: 'lie', debut: entier(o.debut), fin: ouNul(o.fin, entier) }
}

const lireRappel = (o: Objet): Rappel => ({
  id: identifiant(o.id),
  texte: chaine(o.texte),
  rang: entier(o.rang),
  intervalle: ouNul(o.intervalle, (v) => entier(v, 1)),
  fin: facultatif(o.fin, null, (v) => ouNul(v, entier)),
})

/** Pour ce qui n'existait pas dans les premières versions. */
const facultatif = <T>(v: unknown, defaut: T, lire: (v: unknown) => T) =>
  v === undefined ? defaut : lire(v)
const listeFacultative = <T>(v: unknown, lire: (o: Objet) => T) =>
  facultatif<T[]>(v, [], (x) => liste(x, lire))

const lireLaine = (o: Objet): Laine => ({
  id: identifiant(o.id),
  nom: chaine(o.nom),
  pelotes: Math.max(0, reel(o.pelotes)),
  prix: ouNul(o.prix, entier),
})

const lireArticle = (o: Objet): Article => ({
  id: identifiant(o.id),
  genre: parmi<Genre>(GENRES, o.genre, 'fil'),
  nom: chaine(o.nom),
  quantite: Math.max(0, reel(o.quantite)),
  prix: ouNul(o.prix, entier),
  note: chaine(o.note),
  modifieLe: reel(o.modifieLe),
  supprime: o.supprime === true,
})

function parmi<T extends string>(choix: Record<T, unknown>, v: unknown, defaut: NoInfer<T>): T {
  return typeof v === 'string' && Object.hasOwn(choix, v) ? (v as T) : defaut
}
const lireQuart = (v: unknown) => facultatif(v, quart(0), (x) => quart(entier(x)))
const lirePoint = (o: Objet): Point => ({ x: reel(o.x), y: reel(o.y) })
function positif(v: unknown): number {
  if (reel(v) <= 0) throw new Error('Nombre positif attendu')
  return v as number
}
const lireRect = (v: unknown): Rect => {
  const o = objet(v)
  return { ...lirePoint(o), l: positif(o.l), h: positif(o.h) }
}

function lireAnnotation(o: Objet): Annotation {
  const commun = {
    id: identifiant(o.id),
    page: entier(o.page, 1),
    encre: parmi<Encre>(ENCRES, o.encre, 'noir'),
    taille: positif(o.taille),
  }
  if (o.type === 'texte') return { ...commun, type: 'texte', texte: chaine(o.texte), ...lirePoint(o) }
  if (o.type !== 'trait') throw new Error('Annotation inconnue')
  return { ...commun, type: 'trait', points: liste(o.points, lirePoint) }
}

const lireSignet = (o: Objet): Signet => ({
  id: identifiant(o.id),
  nom: chaine(o.nom),
  page: entier(o.page, 1),
  ...lirePoint(o),
})

function lireGrille(o: Objet): Grille {
  const cote = (v: unknown) => Math.min(CASES_MAX, entier(v, 1))
  return {
    id: identifiant(o.id),
    page: entier(o.page, 1),
    cadre: lireRect(o.cadre),
    quart: lireQuart(o.quart),
    colonnes: cote(o.colonnes),
    rangs: cote(o.rangs),
    mode: o.mode === 'c2c' ? 'c2c' : 'rangs',
    coin: parmi<Coin>(COINS, o.coin, 'bas-droite'),
    allerRetour: o.allerRetour === true,
    debut: ouNul(o.debut, entier),
    rang: entier(o.rang),
    maille: entier(o.maille),
  }
}

const lireFeuille = (o: Objet): Feuille => ({
  id: identifiant(o.id),
  page: entier(o.page, 1),
  quart: lireQuart(o.quart),
  cadre: lireRect(o.cadre),
})

const lireAssemblage = (o: Objet): Assemblage => ({
  page: entier(o.page, 1),
  rapport: positif(o.rapport),
  morceaux: liste(o.morceaux, (m) => ({
    page: entier(m.page, 1),
    quart: lireQuart(m.quart),
    source: lireRect(m.source),
    place: lireRect(m.place),
  })),
})

function lireJournal(v: unknown): Journal {
  return Object.fromEntries(
    Object.entries(objet(v)).map(([jour, x]) => {
      const { rangs, temps } = objet(x)
      return [jour, { rangs: entier(rangs), temps: Math.max(0, reel(temps)) }]
    }),
  )
}

function lirePatron(o: Objet): Patron {
  if (o.type !== 'pdf' && o.type !== 'photos') throw new Error('Patron inconnu')
  const pages = entier(o.pages, 1)
  const assemblages = listeFacultative(o.assemblages, lireAssemblage)
  const connue = (page: number) => page <= pages || assemblages.some((a) => a.page === page)
  return {
    id: identifiant(o.id),
    nom: chaine(o.nom),
    type: o.type,
    pages,
    annotations: listeFacultative(o.annotations, lireAnnotation),
    signets: listeFacultative(o.signets, lireSignet),
    grilles: listeFacultative(o.grilles, lireGrille),
    // Une feuille sans page ne pourrait pas s'afficher.
    feuilles: listeFacultative(o.feuilles, lireFeuille).filter((f) => connue(f.page)),
    assemblages,
    note: facultatif(o.note, null, (v) => ouNul(v, (n) => Math.min(5, entier(n, 1)))),
    avis: facultatif(o.avis, '', chaine),
    surligneurs: liste(o.surligneurs, (s) => {
      return borner({
        id: identifiant(s.id),
        page: entier(s.page, 1),
        y: reel(s.y),
        h: reel(s.h),
        couleur: parmi<Couleur>(COULEURS, s.couleur, 'jaune'),
        quart: lireQuart(s.quart),
      })
    }),
  }
}

function lireGrilleDessinee(o: Objet): GrilleDessinee {
  const palette = liste(o.palette, (t) => {
    if (!/^#[0-9a-f]{6}$/i.test(chaine(t.couleur))) throw new Error('Couleur attendue')
    return { couleur: t.couleur as string, nom: chaine(t.nom) }
  })
  const lignes = Array.isArray(o.lignes) ? o.lignes.map(chaine) : []
  const colonnes = lignes[0]?.length ?? 0
  const valide =
    palette.length > 0 &&
    palette.length <= TEINTES_MAX &&
    lignes.length <= COTE_MAX &&
    colonnes > 0 &&
    colonnes <= COTE_MAX &&
    lignes.every(
      (l) => l.length === colonnes && /^[0-9a-z]+$/.test(l) && Array.from(l).every((s) => teinteDe(s) < palette.length),
    )
  if (!valide) throw new Error('Grille abîmée')
  return { palette, lignes, forme: Math.min(FORME_MAX, Math.max(FORME_MIN, reel(o.forme))) }
}

function lireBloc(o: Objet): Bloc {
  const id = identifiant(o.id)
  switch (o.type) {
    case 'titre':
    case 'texte':
      return { id, type: o.type, texte: chaine(o.texte) }
    case 'image':
      return { id, type: 'image', image: identifiant(o.image), legende: chaine(o.legende) }
    case 'video': {
      const adresse = lireAdresse(chaine(o.adresse))
      if (!adresse) throw new Error('Adresse attendue')
      return { id, type: 'video', adresse, legende: chaine(o.legende) }
    }
    case 'grille':
      return { id, type: 'grille', legende: chaine(o.legende), ...lireGrilleDessinee(o) }
    default:
      throw new Error('Bloc inconnu')
  }
}

const lireCreation = (o: Objet): Creation => ({
  id: identifiant(o.id),
  nom: chaine(o.nom),
  blocs: liste(o.blocs, lireBloc),
  creeLe: reel(o.creeLe),
  modifieLe: reel(o.modifieLe),
  supprime: o.supprime === true,
})

function lireChrono(o: Objet): Chrono {
  return { cumul: Math.max(0, reel(o.cumul)), depuis: ouNul(o.depuis, reel) }
}

const lireSuivi = (o: Objet): Suivi => ({
  rang: entier(o.rang),
  compteurs: liste(o.compteurs, lireCompteur),
  rappels: liste(o.rappels, lireRappel),
  historique: liste(o.historique, (h) => ({
    rang: entier(h.rang),
    valeurs: Object.fromEntries(
      Object.entries(objet(h.valeurs)).map(([id, v]) => [id, entier(v)]),
    ),
    ...(h.le !== undefined && { le: reel(h.le) }),
    ...(h.piece !== undefined && { piece: entier(h.piece, 1), faits: entier(h.faits) }),
  })),
})

function lireParties(v: unknown): Partie[] {
  const parties = listeFacultative(v, (o): Partie => {
    const pieces = entier(o.pieces, 1)
    return {
      id: identifiant(o.id),
      nom: chaine(o.nom),
      pieces,
      piece: Math.min(pieces, entier(o.piece, 1)),
      rangsParPiece: ouNul(o.rangsParPiece, (n) => entier(n, 1)),
      faits: entier(o.faits),
      suivi: ouNul(o.suivi, (s) => lireSuivi(objet(s))),
    }
  })
  if (parties.length > 0 && parties.filter((x) => x.suivi === null).length !== 1) {
    throw new Error('Une seule partie ouverte attendue')
  }
  return parties
}

function lireProjet(o: Objet): Projet {
  return {
    id: identifiant(o.id),
    nom: chaine(o.nom),
    fil: chaine(o.fil),
    outil: chaine(o.outil),
    notes: chaine(o.notes),
    dossier: facultatif(o.dossier, '', chaine),
    archive: o.archive === true,
    creeLe: reel(o.creeLe),
    modifieLe: reel(o.modifieLe),
    photoLe: ouNul(o.photoLe, reel),
    ...lireSuivi(o),
    parties: lireParties(o.parties),
    laines: listeFacultative(o.laines, lireLaine),
    chrono: lireChrono(objet(o.chrono)),
    patrons: liste(o.patrons, lirePatron),
    journal: facultatif(o.journal, {}, lireJournal),
  }
}

// --- Comparaison avec l'appareil ---

export interface Tri {
  nouveaux: ProjetComplet[]
  differents: ProjetComplet[]
  identiques: ProjetComplet[]
}

export function trier(importes: ProjetComplet[], locaux: Projet[]): Tri {
  const tri: Tri = { nouveaux: [], differents: [], identiques: [] }
  for (const importe of importes) {
    const local = locaux.find((p) => p.id === importe.projet.id)
    if (!local) tri.nouveaux.push(importe)
    else if (local.modifieLe === importe.projet.modifieLe) tri.identiques.push(importe)
    else tri.differents.push(importe)
  }
  return tri
}

export interface TriCreations {
  nouveaux: CreationComplete[]
  differents: CreationComplete[]
}

/** Une création supprimée ici peut revenir. */
export function trierCreations(importees: CreationComplete[], locales: Creation[]): TriCreations {
  const tri: TriCreations = { nouveaux: [], differents: [] }
  for (const c of importees) {
    if (c.creation.supprime) continue
    const locale = locales.find((l) => l.id === c.creation.id)
    if (!locale || locale.supprime) tri.nouveaux.push(c)
    else if (locale.modifieLe !== c.creation.modifieLe) tri.differents.push(c)
  }
  return tri
}

// --- Date de la dernière copie ---

const CLE = 'pelotine.derniere-copie'
const DELAI = 7 * 24 * 60 * 60 * 1000

export function lireDerniereCopie(): number | null {
  return Number(localStorage.getItem(CLE)) || null
}
export const noterCopie = (date: number) => localStorage.setItem(CLE, String(date))

/** Vrai s'il y a des changements jamais copiés, ou copiés il y a trop longtemps. */
export function copieEnRetard(
  donnees: { modifieLe: number }[],
  derniere: number | null,
  maintenant: number,
) {
  if (derniere === null) return donnees.length > 0
  return maintenant - derniere > DELAI && donnees.some((p) => p.modifieLe > derniere)
}
