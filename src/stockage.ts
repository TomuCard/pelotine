import { openDB, type DBSchema } from 'idb'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { dupliquer, type Projet } from './compteurs'

interface Schema extends DBSchema {
  projets: { key: string; value: Projet }
  photos: { key: string; value: Blob }
}

export interface Etat {
  /** null tant que la lecture n'est pas terminée. */
  projets: Projet[] | null
  erreur: string | null
}

let etat: Etat = { projets: null, erreur: null }
const abonnes = new Set<() => void>()
/** Prévient les autres onglets ouverts sur Pelotine. */
const canal = new BroadcastChannel('pelotine')
canal.onmessage = () => void charger()

function publier(suite: Partial<Etat>) {
  etat = { ...etat, ...suite }
  abonnes.forEach((prevenir) => prevenir())
}

const base = openDB<Schema>('pelotine', 1, {
  upgrade(db) {
    db.createObjectStore('projets', { keyPath: 'id' })
    db.createObjectStore('photos')
  },
})

async function charger() {
  try {
    publier({ projets: await (await base).getAll('projets') })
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

/** `photo` : une image à enregistrer, null pour l'enlever, absente pour ne rien changer. */
export function enregistrer(projet: Projet, photo?: Blob | null) {
  return ecrire(async () => {
    const tx = (await base).transaction(['projets', 'photos'], 'readwrite')
    const complet =
      photo === undefined ? projet : { ...projet, photoLe: photo ? Date.now() : null }
    if (photo) void tx.objectStore('photos').put(photo, projet.id)
    if (photo === null) void tx.objectStore('photos').delete(projet.id)
    void tx.objectStore('projets').put(complet)
    await tx.done
    remplacer(complet)
  })
}

/**
 * Relit le projet juste avant de le changer : deux appuis rapides, ou deux
 * onglets, ne s'écrasent donc jamais.
 */
export function modifier(id: string, changer: (projet: Projet) => Projet, photo?: Blob | null) {
  return ecrire(async () => {
    const tx = (await base).transaction(['projets', 'photos'], 'readwrite')
    const actuel = await tx.objectStore('projets').get(id)
    if (!actuel) throw new Error('Projet introuvable')
    let suivant = changer(actuel)
    if (photo !== undefined) suivant = { ...suivant, photoLe: photo ? Date.now() : null }
    if (suivant !== actuel) {
      suivant = { ...suivant, modifieLe: Date.now() }
      void tx.objectStore('projets').put(suivant)
    }
    if (photo) void tx.objectStore('photos').put(photo, id)
    if (photo === null) void tx.objectStore('photos').delete(id)
    await tx.done
    remplacer(suivant)
  })
}

export async function lirePhoto(id: string) {
  return (await base).get('photos', id)
}

export async function copier(projet: Projet) {
  const copie = dupliquer(projet)
  const reussi = await ecrire(async () => {
    const photo = projet.photoLe ? await lirePhoto(projet.id) : undefined
    if (!(await enregistrer(copie, photo))) throw new Error('Copie impossible')
  })
  return reussi ? copie : null
}

/** Supprime le projet et renvoie de quoi annuler, ou null en cas d'échec. */
export async function supprimer(projet: Projet): Promise<(() => Promise<boolean>) | null> {
  let photo: Blob | undefined
  const reussi = await ecrire(async () => {
    const tx = (await base).transaction(['projets', 'photos'], 'readwrite')
    photo = await tx.objectStore('photos').get(projet.id)
    void tx.objectStore('projets').delete(projet.id)
    void tx.objectStore('photos').delete(projet.id)
    await tx.done
    publier({ projets: (etat.projets ?? []).filter((p) => p.id !== projet.id) })
  })
  return reussi ? () => enregistrer(projet, photo) : null
}

export function useStockage() {
  return useSyncExternalStore(
    (prevenir) => {
      abonnes.add(prevenir)
      return () => abonnes.delete(prevenir)
    },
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
