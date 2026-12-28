import { openDB, type DBSchema, type IDBPTransaction } from 'idb'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { CHRONO_VIDE } from './chrono'
import { dupliquer, type Projet } from './compteurs'
import { ouvrir } from './parties'
import { PATRON_VIDE } from './patrons'
import { imagesDe, type Creation, type CreationComplete } from './creations'
import type { ProjetComplet } from './sauvegarde'
import { fusionner, retirer, type Article } from './stock'
import { noterSuppression } from './suppressions'

interface Schema extends DBSchema {
  projets: { key: string; value: Projet }
  photos: { key: string; value: Blob }
  /** Pages d'un patron : un seul PDF, ou une photo par page. Aussi les images des créations. */
  fichiers: { key: string; value: Blob[] }
  stock: { key: string; value: Article }
  creations: { key: string; value: Creation }
}

export interface Etat {
  /** null tant que la lecture n'est pas terminée. */
  projets: Projet[] | null
  /** Avec les articles supprimés, que les autres appareils doivent connaître. */
  stock: Article[]
  /** Patrons écrits dans l'app, avec les supprimés, pour la même raison. */
  creations: Creation[]
  erreur: string | null
}

let etat: Etat = { projets: null, stock: [], creations: [], erreur: null }
const abonnes = new Set<() => void>()
/** Prévient les autres onglets ouverts sur Pelotine. */
const canal = new BroadcastChannel('pelotine')
canal.onmessage = () => void charger()

function publier(suite: Partial<Etat>) {
  etat = { ...etat, ...suite }
  abonnes.forEach((prevenir) => prevenir())
}

const base = openDB<Schema>('pelotine', 7, {
  async upgrade(db, ancienne, _nouvelle, tx) {
    if (ancienne < 1) {
      db.createObjectStore('projets', { keyPath: 'id' })
      db.createObjectStore('photos')
    }
    if (ancienne < 2) {
      db.createObjectStore('fichiers')
      // Les projets de la version 1 n'avaient ni chronomètre ni patrons.
      const projets = tx.objectStore('projets')
      for (const p of await projets.getAll()) {
        await projets.put({ ...p, chrono: CHRONO_VIDE, patrons: [] })
      }
    }
    if (ancienne < 3) {
      // Ajoute ce qui n'existait pas encore. `modifieLe` ne change pas : ce n'est
      // pas une modification à renvoyer dans le Drive.
      const projets = tx.objectStore('projets')
      for (const p of await projets.getAll()) {
        await projets.put({
          ...p,
          dossier: '',
          journal: {},
          patrons: p.patrons.map((x) => ({
            ...PATRON_VIDE,
            ...x,
            surligneurs: x.surligneurs.map((s) => ({ ...s, quart: 0 })),
          })),
        })
      }
    }
    if (ancienne < 4) {
      const projets = tx.objectStore('projets')
      for (const p of await projets.getAll()) await projets.put({ ...p, laines: [] })
    }
    if (ancienne < 5) db.createObjectStore('stock', { keyPath: 'id' })
    if (ancienne < 6) {
      db.createObjectStore('creations', { keyPath: 'id' })
      const projets = tx.objectStore('projets')
      for (const p of await projets.getAll()) {
        await projets.put({ ...p, rappels: p.rappels.map((r) => ({ ...r, fin: null })) })
      }
    }
    if (ancienne < 7) {
      const projets = tx.objectStore('projets')
      for (const p of await projets.getAll()) await projets.put({ ...p, parties: [] })
    }
  },
  // Un autre onglet a une version plus récente de l'app : on lui laisse la place.
  blocking: (_actuelle, _bloquee, evenement) => {
    ;(evenement.target as IDBDatabase).close()
    window.location.reload()
  },
})

async function charger() {
  try {
    const db = await base
    publier({
      projets: await db.getAll('projets'),
      stock: await db.getAll('stock'),
      creations: await db.getAll('creations'),
    })
  } catch {
    publier({
      erreur:
        "Pelotine ne peut pas lire vos projets. Vérifiez que vous n'êtes pas en navigation privée, puis rouvrez l'app.",
    })
  }
}
void charger()

/** Renvoie false, et affiche une erreur, si l'enregistrement a échoué. */
async function ecrire(action: () => Promise<void>): Promise<boolean> {
  try {
    await action()
    canal.postMessage(null)
    if (etat.erreur) publier({ erreur: null })
    return true
  } catch {
    publier({
      erreur:
        "Le dernier changement n'a pas pu être enregistré. Vérifiez qu'il reste de la place sur votre appareil, puis réessayez.",
    })
    return false
  }
}

function remplacer(projet: Projet) {
  const autres = (etat.projets ?? []).filter((p) => p.id !== projet.id)
  publier({ projets: [...autres, projet] })
}

/** Fichiers à changer en même temps que le projet : null supprime. */
export interface Pieces {
  photo?: Blob | null
  patrons?: Record<string, Blob[] | null>
}

const MAGASINS = ['projets', 'photos', 'fichiers'] as const
type Transaction = IDBPTransaction<Schema, typeof MAGASINS, 'readwrite'>

const commencer = async () => (await base).transaction(MAGASINS, 'readwrite')

function rangerPieces(tx: Transaction, id: string, { photo, patrons = {} }: Pieces) {
  if (photo) void tx.objectStore('photos').put(photo, id)
  if (photo === null) void tx.objectStore('photos').delete(id)
  for (const [patron, pages] of Object.entries(patrons)) {
    if (pages) void tx.objectStore('fichiers').put(pages, patron)
    else void tx.objectStore('fichiers').delete(patron)
  }
}

export function enregistrer(projet: Projet, pieces: Pieces = {}) {
  return ecrire(async () => {
    const tx = await commencer()
    const { photo } = pieces
    const complet =
      photo === undefined ? projet : { ...projet, photoLe: photo ? Date.now() : null }
    rangerPieces(tx, projet.id, pieces)
    void tx.objectStore('projets').put(complet)
    await tx.done
    remplacer(complet)
  })
}

/**
 * Relit le projet juste avant de le changer : deux appuis rapides, ou deux
 * onglets, ne s'écrasent donc jamais.
 */
export function modifier(id: string, changer: (projet: Projet) => Projet, pieces: Pieces = {}) {
  return ecrire(async () => {
    const tx = await commencer()
    const actuel = await tx.objectStore('projets').get(id)
    if (!actuel) throw new Error('Projet introuvable')
    const { photo } = pieces
    let suivant = changer(actuel)
    if (photo !== undefined) suivant = { ...suivant, photoLe: photo ? Date.now() : null }
    if (suivant !== actuel) {
      suivant = { ...suivant, modifieLe: Date.now() }
      void tx.objectStore('projets').put(suivant)
    }
    rangerPieces(tx, id, pieces)
    await tx.done
    remplacer(suivant)
  })
}

/**
 * Ouvre une autre partie. Ce n'est pas une modification : la date ne change pas,
 * sinon regarder un onglet sur deux appareils créerait un conflit.
 */
export function ouvrirPartie(id: string, partie: string) {
  return ecrire(async () => {
    const tx = await commencer()
    const actuel = await tx.objectStore('projets').get(id)
    if (!actuel) throw new Error('Projet introuvable')
    const suivant = ouvrir(actuel, partie)
    void tx.objectStore('projets').put(suivant)
    await tx.done
    remplacer(suivant)
  })
}

export async function lirePhoto(id: string) {
  return (await base).get('photos', id)
}

export async function lirePages(patron: string) {
  return (await base).get('fichiers', patron)
}

async function lirePieces(projet: Projet) {
  const patrons: Record<string, Blob[] | null> = {}
  for (const { id } of projet.patrons) {
    const pages = await lirePages(id)
    if (pages) patrons[id] = pages
  }
  return { photo: await lirePhoto(projet.id), patrons }
}

export async function copier(projet: Projet) {
  const copie = dupliquer(projet)
  const reussi = await ecrire(async () => {
    const { photo, patrons } = await lirePieces(projet)
    const pieces: Pieces = { photo, patrons: {} }
    projet.patrons.forEach((p, i) => {
      if (patrons[p.id]) pieces.patrons![copie.patrons[i].id] = patrons[p.id]
    })
    if (!(await enregistrer(copie, pieces))) throw new Error('Copie impossible')
  })
  return reussi ? copie : null
}

/** Supprime le projet et renvoie de quoi annuler, ou null en cas d'échec. */
export async function supprimer(projet: Projet): Promise<(() => Promise<boolean>) | null> {
  let pieces: Pieces = {}
  const reussi = await ecrire(async () => {
    pieces = await lirePieces(projet)
    const tx = await commencer()
    void tx.objectStore('projets').delete(projet.id)
    rangerPieces(tx, projet.id, {
      photo: null,
      patrons: Object.fromEntries(projet.patrons.map((p) => [p.id, null])),
    })
    await tx.done
    noterSuppression(projet.id, true)
    publier({ projets: (etat.projets ?? []).filter((p) => p.id !== projet.id) })
  })
  if (!reussi) return null
  return () => {
    noterSuppression(projet.id, false)
    return enregistrer(projet, pieces)
  }
}

export async function lireTout(): Promise<ProjetComplet[]> {
  const tx = (await base).transaction(MAGASINS)
  const complets: ProjetComplet[] = []
  for (const projet of await tx.objectStore('projets').getAll()) {
    const patrons: Record<string, Blob[]> = {}
    for (const { id } of projet.patrons) {
      const pages = await tx.objectStore('fichiers').get(id)
      if (pages) patrons[id] = pages
    }
    complets.push({ projet, photo: await tx.objectStore('photos').get(projet.id), patrons })
  }
  return complets
}

/**
 * Applique un changement venu d'un autre appareil. `attendu` est la version
 * locale connue (null : absente). Si elle a changé entre-temps, on ne touche à
 * rien : la prochaine synchronisation tranchera.
 */
export async function appliquerDistant(
  id: string,
  complet: ProjetComplet | null,
  attendu: number | null,
): Promise<boolean> {
  const tx = await commencer()
  const local = await tx.objectStore('projets').get(id)
  if ((local?.modifieLe ?? null) !== attendu) {
    await tx.done
    return false
  }
  rangerPieces(tx, id, {
    photo: complet?.photo ?? null,
    patrons: {
      ...Object.fromEntries((local?.patrons ?? []).map((p) => [p.id, null])),
      ...complet?.patrons,
    },
  })
  if (complet) void tx.objectStore('projets').put(complet.projet)
  else void tx.objectStore('projets').delete(id)
  await tx.done
  canal.postMessage(null)
  if (complet) remplacer(complet.projet)
  else publier({ projets: (etat.projets ?? []).filter((p) => p.id !== id) })
  return true
}

/** Ajoute ou remplace ces projets : tous, ou aucun en cas d'échec. */
export function importerProjets(complets: ProjetComplet[]) {
  return ecrire(async () => {
    const tx = await commencer()
    for (const { projet, photo, patrons } of complets) {
      const ancien = await tx.objectStore('projets').get(projet.id)
      rangerPieces(tx, projet.id, {
        photo: photo ?? null,
        patrons: {
          ...Object.fromEntries((ancien?.patrons ?? []).map((p) => [p.id, null])),
          ...patrons,
        },
      })
      void tx.objectStore('projets').put(projet)
    }
    await tx.done
    complets.forEach(({ projet }) => remplacer(projet))
  })
}

// --- Stock ---

/** Relit le stock juste avant de le changer, puis range seulement ce qui a changé. */
async function changerStock(changer: (actuels: Article[]) => Article[]) {
  const tx = (await base).transaction('stock', 'readwrite')
  const actuels = await tx.store.getAll()
  const suivants = changer(actuels)
  const connus = new Set(actuels)
  const changes = suivants.filter((a) => !connus.has(a))
  for (const a of changes) void tx.store.put(a)
  await tx.done
  if (changes.length > 0) publier({ stock: suivants })
  return { stock: suivants, change: changes.length > 0 }
}

export const lireStock = async () => (await base).getAll('stock')

/** Pour la synchronisation : l'erreur est transmise, et l'appareil garde le plus récent. */
export async function fusionnerStock(recus: Article[]) {
  const { stock, change } = await changerStock((actuels) => fusionner(actuels, recus))
  if (change) canal.postMessage(null)
  return stock
}

/** Ajoute ou remplace ces articles, datés de maintenant pour l'emporter partout. */
export const enregistrerArticles = (articles: Omit<Article, 'modifieLe'>[]) =>
  ecrire(async () => {
    await changerStock((actuels) => {
      const nouveaux = articles.map((a) => {
        const avant = actuels.find((x) => x.id === a.id)?.modifieLe ?? 0
        return { ...a, modifieLe: Math.max(Date.now(), avant + 1) }
      })
      return fusionner(actuels, nouveaux)
    })
  })

export const retirerDuStock = (id: string, pelotes: number) =>
  ecrire(async () => {
    await changerStock((actuels) => actuels.map((a) => (a.id === id ? retirer(a, pelotes) : a)))
  })

// --- Patrons écrits dans l'app ---

function remplacerCreation(creation: Creation) {
  publier({ creations: [...etat.creations.filter((c) => c.id !== creation.id), creation] })
}

/** Remplace une création et range ses images. Celles qui ne servent plus sont supprimées. */
async function rangerCreation(
  id: string,
  changer: (actuelle: Creation | undefined) => Creation | null,
  images: Record<string, Blob>,
) {
  const tx = (await base).transaction(['creations', 'fichiers'], 'readwrite')
  const actuelle = await tx.objectStore('creations').get(id)
  const suivante = changer(actuelle)
  if (suivante && suivante !== actuelle) {
    const utiles = new Set(imagesDe(suivante))
    for (const image of actuelle ? imagesDe(actuelle) : []) {
      if (!utiles.has(image)) void tx.objectStore('fichiers').delete(image)
    }
    for (const [image, blob] of Object.entries(images)) {
      void tx.objectStore('fichiers').put([blob], image)
    }
    void tx.objectStore('creations').put(suivante)
  }
  await tx.done
  if (suivante && suivante !== actuelle) remplacerCreation(suivante)
  return suivante !== null
}

const datee = (c: Creation, avant = 0): Creation => ({
  ...c,
  modifieLe: Math.max(Date.now(), avant + 1),
})

/** Ajoute ou remplace ces créations, datées de maintenant pour l'emporter partout. */
export const enregistrerCreations = (completes: CreationComplete[]) =>
  ecrire(async () => {
    for (const { creation, images } of completes) {
      await rangerCreation(creation.id, (avant) => datee(creation, avant?.modifieLe), images)
    }
  })

/** Relit la création juste avant de la changer, comme `modifier` pour un projet. */
export const modifierCreation = (
  id: string,
  changer: (creation: Creation) => Creation,
  images: Record<string, Blob> = {},
) =>
  ecrire(async () => {
    const trouvee = await rangerCreation(
      id,
      (actuelle) => {
        if (!actuelle || actuelle.supprime) return null
        const suivante = changer(actuelle)
        return suivante === actuelle ? actuelle : datee(suivante, actuelle.modifieLe)
      },
      images,
    )
    if (!trouvee) throw new Error('Création introuvable')
  })

export const supprimerCreation = (id: string) =>
  modifierCreation(id, (c) => ({ ...c, blocs: [], supprime: true }))

export async function lireImage(id: string) {
  return (await lirePages(id))?.[0]
}

export async function completerCreation(creation: Creation): Promise<CreationComplete> {
  const images: Record<string, Blob> = {}
  for (const id of imagesDe(creation)) {
    const image = await lireImage(id)
    if (image) images[id] = image
  }
  return { creation, images }
}

export async function lireCreations(): Promise<CreationComplete[]> {
  return Promise.all((await (await base).getAll('creations')).map(completerCreation))
}

/** Comme `appliquerDistant`, pour une création. */
export async function appliquerCreation(complete: CreationComplete, attendu: number | null) {
  const { creation, images } = complete
  const faite = await rangerCreation(
    creation.id,
    (locale) => ((locale?.modifieLe ?? null) === attendu ? creation : null),
    images,
  )
  if (faite) canal.postMessage(null)
  return faite
}

export function useImage(id: string | null) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (id === null) return
    let adresse: string | null = null
    let abandonne = false
    lireImage(id)
      .then((image) => {
        if (!image || abandonne) return
        adresse = URL.createObjectURL(image)
        setUrl(adresse)
      })
      .catch(() => {})
    return () => {
      abandonne = true
      if (adresse) URL.revokeObjectURL(adresse)
    }
  }, [id])
  return url
}

export function surChangement(prevenir: () => void) {
  abonnes.add(prevenir)
  return () => {
    abonnes.delete(prevenir)
  }
}

export const lireEtat = () => etat

export function useStockage() {
  return useSyncExternalStore(
    surChangement,
    () => etat,
  )
}

export function usePhoto(projet: Projet | undefined) {
  const [url, setUrl] = useState<string | null>(null)
  const id = projet?.id
  const version = projet?.photoLe ?? null
  useEffect(() => {
    if (!id || version === null) return
    let adresse: string | null = null
    let abandonne = false
    lirePhoto(id)
      .then((photo) => {
        if (!photo || abandonne) return
        adresse = URL.createObjectURL(photo)
        setUrl(adresse)
      })
      .catch(() => {})
    return () => {
      abandonne = true
      if (adresse) URL.revokeObjectURL(adresse)
    }
  }, [id, version])
  return version === null ? null : url
}
