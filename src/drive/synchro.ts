import type { Projet } from '../compteurs'
import type { Patron } from '../patrons'
import { dupliquer, imagesDe, type CreationComplete } from '../creations'
import {
  ecrireCreation,
  ecrireStock,
  ecrireTexte,
  lireTexte,
  lireTexteCreation,
  lireTexteStock,
  sansImagesPerdues,
  type ProjetComplet,
} from '../sauvegarde'
import { empreinte, type Article } from '../stock'
import type { Drive, FichierDrive } from './api'

/**
 * Dans le Drive :
 *   projet-<id>          le projet en texte ; `version` = modifieLe, ou SUPPRIME
 *   photo-<id>-<date>    une photo, jamais modifiée
 *   patron-<id>-<n>      une page de patron, jamais modifiée
 *   archive-<jour>       tous les projets en texte, une fois par jour
 *   stock                tous les articles du stock ; le plus récent de chacun gagne
 *   creation-<id>        un patron écrit dans l'app ; `version` = modifieLe. Supprimé, il
 *                        reste, vide, pour que les autres appareils le sachent
 *   image-<id>           une image d'un de ces patrons, jamais modifiée
 *
 * Pour chaque projet et chaque création, on compare trois versions : celle de l'appareil, celle du
 * Drive, et la « base », la dernière vue identique des deux côtés.
 */
const SUPPRIME = 'supprime'
const ARCHIVES_GARDEES = 10
const UN_JOUR = 86_400_000

/** Un accès simple au Drive, pour pouvoir le remplacer dans les tests. */
export type Distant = Pick<Drive, 'lister' | 'telecharger' | 'envoyer' | 'supprimer'>

export interface Appareil {
  lireTout: () => Promise<ProjetComplet[]>
  appliquer: (id: string, p: ProjetComplet | null, attendu: number | null) => Promise<boolean>
  lireBases: () => Record<string, string>
  noterBase: (id: string, version: string | null) => void
  /** Projets supprimés volontairement sur cet appareil. */
  lireSuppressions: () => string[]
  /** Garde la version la plus récente de chaque article, et renvoie le résultat. */
  fusionnerStock: (recus: Article[]) => Promise<Article[]>
  noterStock: (empreinte: string) => void
  lireCreations: () => Promise<CreationComplete[]>
  appliquerCreation: (c: CreationComplete, attendu: number | null) => Promise<boolean>
  lireBasesCreations: () => Record<string, string>
  noterBaseCreation: (id: string, version: string) => void
}

export interface Bilan {
  /** Projets et créations modifiés des deux côtés : la version du Drive est gardée en copie. */
  conflits: string[]
}

const nomPhoto = (p: Projet) => `photo-${p.id}-${p.photoLe}`
const nomPage = (p: Patron, i: number) => `patron-${p.id}-${i + 1}`
const nomsPages = (p: Patron) =>
  Array.from({ length: p.type === 'pdf' ? 1 : p.pages }, (_, i) => nomPage(p, i))
const nomsPieces = (p: Projet) => [
  ...(p.photoLe === null ? [] : [nomPhoto(p)]),
  ...p.patrons.flatMap(nomsPages),
]
const enBlob = (projets: Projet[]) => new Blob([ecrireTexte(projets)], { type: 'application/json' })

/** Le Drive tel qu'il est maintenant, par nom. */
async function indexer(drive: Distant) {
  const index = new Map<string, FichierDrive>()
  // Liste du plus récent au plus ancien : en cas de doublon, le plus récent gagne.
  for (const f of await drive.lister()) if (!index.has(f.name)) index.set(f.name, f)
  return index
}
type Index = Awaited<ReturnType<typeof indexer>>

async function completer(drive: Distant, index: Index, projet: Projet): Promise<ProjetComplet> {
  const lire = async (nom: string, type: string) => {
    const fichier = index.get(nom)
    if (!fichier) throw new Error(`Absent du Drive : ${nom}`)
    return new Blob([await drive.telecharger(fichier.id)], { type })
  }
  const patrons: Record<string, Blob[]> = {}
  for (const p of projet.patrons) {
    patrons[p.id] = []
    for (const nom of nomsPages(p)) {
      patrons[p.id].push(await lire(nom, p.type === 'pdf' ? 'application/pdf' : 'image/jpeg'))
    }
  }
  const photo = projet.photoLe === null ? undefined : await lire(nomPhoto(projet), 'image/jpeg')
  return { projet, photo, patrons }
}

async function recevoir(drive: Distant, index: Index, fichier: FichierDrive) {
  const [projet] = lireTexte(await (await drive.telecharger(fichier.id)).text())
  return completer(drive, index, projet)
}

async function envoyerProjet(drive: Distant, index: Index, complet: ProjetComplet) {
  const { photo, patrons } = complet
  // Un patron dont le fichier manque sur l'appareil ne peut pas être sauvegardé.
  const projet = {
    ...complet.projet,
    photoLe: photo ? complet.projet.photoLe : null,
    patrons: complet.projet.patrons.filter((p) => patrons[p.id]),
  }
  const deposer = async (nom: string, contenu: Blob) => {
    if (!index.has(nom)) index.set(nom, await drive.envoyer(nom, contenu))
  }
  // Les pièces d'abord : le texte ne doit jamais citer un fichier absent.
  if (photo) await deposer(nomPhoto(projet), photo)
  for (const p of projet.patrons) {
    for (const [i, page] of patrons[p.id].entries()) await deposer(nomPage(p, i), page)
  }
  await ecrireProjet(drive, index, projet.id, String(projet.modifieLe), enBlob([projet]))
}

async function ecrireProjet(
  drive: Distant,
  index: Index,
  id: string,
  version: string,
  contenu: Blob,
) {
  const nom = `projet-${id}`
  const fichier = await drive.envoyer(nom, contenu, { version }, index.get(nom)?.id)
  index.set(nom, { ...fichier, name: nom, appProperties: { version } })
}

function copieDeConflit(complet: ProjetComplet, maintenant: number): ProjetComplet {
  const patrons: Record<string, Blob[]> = {}
  const projet: Projet = {
    ...complet.projet,
    id: crypto.randomUUID(),
    nom: `${complet.projet.nom} (autre appareil)`,
    modifieLe: maintenant,
    patrons: complet.projet.patrons.map((p) => {
      const id = crypto.randomUUID()
      patrons[id] = complet.patrons[p.id]
      return { ...p, id }
    }),
  }
  return { projet, photo: complet.photo, patrons }
}

export async function synchroniser(
  drive: Distant,
  appareil: Appareil,
  maintenant = Date.now(),
): Promise<Bilan> {
  const index = await indexer(drive)
  const locaux = new Map((await appareil.lireTout()).map((c) => [c.projet.id, c]))
  const bases = appareil.lireBases()
  const supprimes = new Set(appareil.lireSuppressions())
  const bilan: Bilan = { conflits: [] }
  const envoyer = async (complet: ProjetComplet) => {
    await envoyerProjet(drive, index, complet)
    appareil.noterBase(complet.projet.id, String(complet.projet.modifieLe))
  }

  const ids = new Set([...locaux.keys(), ...Object.keys(bases)])
  for (const nom of index.keys()) if (nom.startsWith('projet-')) ids.add(nom.slice(7))

  for (const id of ids) {
    const local = locaux.get(id)
    const versionLocale = local ? String(local.projet.modifieLe) : null
    const fichier = index.get(`projet-${id}`)
    const versionDrive = fichier?.appProperties?.version ?? null
    const base = bases[id] ?? null

    if (!fichier || versionDrive === null) {
      if (local) await envoyer(local)
      else appareil.noterBase(id, null)
    } else if (versionLocale === versionDrive) {
      if (base !== versionDrive) appareil.noterBase(id, versionDrive)
    } else if (versionDrive === SUPPRIME) {
      // Supprimé ailleurs. S'il a changé ici depuis, on le garde.
      if (!local) appareil.noterBase(id, SUPPRIME)
      else if (versionLocale !== base) await envoyer(local)
      else if (await appareil.appliquer(id, null, local.projet.modifieLe)) {
        appareil.noterBase(id, SUPPRIME)
      }
    } else if (!local) {
      if (base === versionDrive && supprimes.has(id)) {
        // Supprimé ici, et inchangé ailleurs.
        await ecrireProjet(drive, index, id, SUPPRIME, new Blob([' ']))
        appareil.noterBase(id, SUPPRIME)
      } else if (await appareil.appliquer(id, await recevoir(drive, index, fichier), null)) {
        appareil.noterBase(id, versionDrive)
      }
    } else if (versionDrive === base) {
      await envoyer(local)
    } else {
      const distant = await recevoir(drive, index, fichier)
      if (versionLocale === base) {
        if (await appareil.appliquer(id, distant, local.projet.modifieLe)) {
          appareil.noterBase(id, versionDrive)
        }
      } else {
        // Modifié des deux côtés : on garde les deux, rien n'est perdu.
        const copie = copieDeConflit(distant, maintenant)
        if (await appareil.appliquer(copie.projet.id, copie, null)) {
          await envoyer(copie)
          await envoyer(local)
          bilan.conflits.push(local.projet.nom)
        }
      }
    }
  }

  await synchroniserStock(drive, index, appareil)
  await synchroniserCreations(drive, index, appareil, bilan)
  await archiver(drive, index, appareil, maintenant)
  return bilan
}

async function synchroniserStock(drive: Distant, index: Index, appareil: Appareil) {
  const fichier = index.get('stock')
  const recus = fichier ? lireTexteStock(await (await drive.telecharger(fichier.id)).text()) : []
  const fusion = await appareil.fusionnerStock(recus)
  const suivante = empreinte(fusion)
  // Si deux appareils écrivent en même temps, chacun garde ses articles et les renverra.
  if (suivante !== empreinte(recus)) {
    const contenu = new Blob([ecrireStock(fusion)], { type: 'application/json' })
    await drive.envoyer('stock', contenu, {}, fichier?.id)
  }
  appareil.noterStock(suivante)
}

async function synchroniserCreations(
  drive: Distant,
  index: Index,
  appareil: Appareil,
  bilan: Bilan,
) {
  const locales = new Map((await appareil.lireCreations()).map((c) => [c.creation.id, c]))
  const bases = appareil.lireBasesCreations()

  async function envoyer(complete: CreationComplete) {
    const { images } = complete
    const creation = sansImagesPerdues(complete)
    // Les images d'abord : le texte ne doit jamais citer un fichier absent.
    for (const image of imagesDe(creation)) {
      const nom = `image-${image}`
      if (!index.has(nom)) index.set(nom, await drive.envoyer(nom, images[image]))
    }
    const nom = `creation-${creation.id}`
    const version = String(creation.modifieLe)
    const contenu = new Blob([ecrireCreation(creation)], { type: 'application/json' })
    const fichier = await drive.envoyer(nom, contenu, { version }, index.get(nom)?.id)
    index.set(nom, { ...fichier, name: nom, appProperties: { version } })
    appareil.noterBaseCreation(creation.id, version)
  }

  async function recevoirCreation(fichier: FichierDrive): Promise<CreationComplete> {
    const creation = lireTexteCreation(await (await drive.telecharger(fichier.id)).text())
    const images: Record<string, Blob> = {}
    for (const image of imagesDe(creation)) {
      const piece = index.get(`image-${image}`)
      if (!piece) throw new Error(`Absente du Drive : image-${image}`)
      images[image] = new Blob([await drive.telecharger(piece.id)], { type: 'image/jpeg' })
    }
    return { creation, images }
  }

  const ids = new Set(locales.keys())
  for (const nom of index.keys()) if (nom.startsWith('creation-')) ids.add(nom.slice(9))

  for (const id of ids) {
    const locale = locales.get(id)
    const versionLocale = locale ? String(locale.creation.modifieLe) : null
    const fichier = index.get(`creation-${id}`)
    const versionDrive = fichier?.appProperties?.version ?? null
    const base = bases[id] ?? null

    if (versionLocale === versionDrive) {
      if (base !== versionDrive) appareil.noterBaseCreation(id, versionDrive!)
      continue
    }
    if (locale && (!fichier || versionDrive === null || versionDrive === base)) {
      await envoyer(locale)
      continue
    }
    const distante = await recevoirCreation(fichier!)
    const conflit = locale !== undefined && versionLocale !== base
    // Une suppression ne l'emporte jamais sur un changement fait ailleurs.
    if (!conflit || locale.creation.supprime) {
      if (await appareil.appliquerCreation(distante, locale?.creation.modifieLe ?? null)) {
        appareil.noterBaseCreation(id, versionDrive ?? String(distante.creation.modifieLe))
      }
      continue
    }
    if (!distante.creation.supprime) {
      const copie = dupliquer(distante, `${distante.creation.nom} (autre appareil)`)
      if (!(await appareil.appliquerCreation(copie, null))) continue
      await envoyer(copie)
      bilan.conflits.push(locale.creation.nom)
    }
    await envoyer(locale)
  }
}

/** Une archive par jour, puis ménage des archives et des pièces devenues inutiles. */
async function archiver(drive: Distant, index: Index, appareil: Appareil, maintenant: number) {
  const nom = `archive-${new Date(maintenant).toLocaleDateString('sv')}`
  if (index.has(nom)) return
  const complets = await appareil.lireTout()
  const projets = complets.map((c) => c.projet).filter((p) => nomsPieces(p).every((n) => index.has(n)))
  // Un appareil vidé n'a rien d'utile à archiver.
  if (projets.length === 0) return
  index.set(nom, await drive.envoyer(nom, enBlob(projets)))

  const archives = nomsArchives(index)
  for (const ancienne of archives.slice(ARCHIVES_GARDEES)) {
    await drive.supprimer(index.get(ancienne)!.id)
    index.delete(ancienne)
  }

  const utiles = new Set<string>()
  for (const [n, fichier] of index) {
    if (n.startsWith('creation-')) {
      const texte = await (await drive.telecharger(fichier.id)).text()
      imagesDe(lireTexteCreation(texte)).forEach((image) => utiles.add(`image-${image}`))
      continue
    }
    const projet = n.startsWith('projet-') && fichier.appProperties?.version !== SUPPRIME
    if (!projet && !n.startsWith('archive-')) continue
    const texte = await (await drive.telecharger(fichier.id)).text()
    lireTexte(texte).forEach((p) => nomsPieces(p).forEach((piece) => utiles.add(piece)))
  }
  for (const [n, fichier] of index) {
    if (!/^(photo|patron|image)-/.test(n) || utiles.has(n)) continue
    // Trop récente : un autre appareil est peut-être en train d'envoyer son projet.
    if (maintenant - Date.parse(fichier.createdTime ?? '') > UN_JOUR) {
      await drive.supprimer(fichier.id)
    }
  }
}

const nomsArchives = (index: Index) =>
  [...index.keys()].filter((n) => n.startsWith('archive-')).sort().reverse()

/** Jours des sauvegardes précédentes, de la plus récente à la plus ancienne. */
export async function listerArchives(drive: Distant) {
  return nomsArchives(await indexer(drive)).map((n) => n.slice(8))
}

export async function lireArchive(drive: Distant, jour: string): Promise<ProjetComplet[]> {
  const index = await indexer(drive)
  const fichier = index.get(`archive-${jour}`)
  if (!fichier) throw new Error('Archive absente')
  const projets = lireTexte(await (await drive.telecharger(fichier.id)).text())
  const complets: ProjetComplet[] = []
  for (const p of projets) complets.push(await completer(drive, index, p))
  return complets
}
