import { beforeEach, expect, test } from 'vitest'
import { fixerRang, nouveauProjet, type Projet } from '../compteurs'
import { nouvelleCreation, type Creation, type CreationComplete } from '../creations'
import { PATRON_VIDE } from '../patrons'
import type { ProjetComplet } from '../sauvegarde'
import { empreinte, fusionner, type Article } from '../stock'
import type { FichierDrive } from './api'
import { lireArchive, listerArchives, synchroniser, type Appareil, type Distant } from './synchro'

let horloge = 1000
const JOUR = 86_400_000

class FauxDrive implements Distant {
  fichiers = new Map<string, FichierDrive & { contenu: Blob }>()
  envois = 0
  panne = false
  lister = async () => [...this.fichiers.values()].reverse()
  telecharger = async (id: string) => this.fichiers.get(id)!.contenu
  envoyer: Distant['envoyer'] = async (name, contenu, appProperties = {}, id) => {
    if (this.panne) throw new Error('panne')
    this.envois++
    const createdTime = new Date(0).toISOString()
    const f = { id: id ?? crypto.randomUUID(), name, createdTime, appProperties, contenu }
    this.fichiers.set(f.id, f)
    return f
  }
  supprimer = async (id: string) => void this.fichiers.delete(id)
  noms = (debut: string) =>
    [...this.fichiers.values()].filter((f) => f.name.startsWith(debut)).map((f) => f.name)
}

class FauxTelephone implements Appareil {
  projets = new Map<string, ProjetComplet>()
  bases: Record<string, string> = {}
  lireTout = async () => [...this.projets.values()]
  appliquer: Appareil['appliquer'] = async (id, p, attendu) => {
    if ((this.projets.get(id)?.projet.modifieLe ?? null) !== attendu) return false
    if (p) this.projets.set(id, p)
    else this.projets.delete(id)
    return true
  }
  stock: Article[] = []
  envoye = ''
  fusionnerStock = async (recus: Article[]) => (this.stock = fusionner(this.stock, recus))
  noterStock = (e: string) => void (this.envoye = e)
  creations = new Map<string, CreationComplete>()
  basesCreations: Record<string, string> = {}
  lireCreations = async () => [...this.creations.values()]
  appliquerCreation: Appareil['appliquerCreation'] = async (c, attendu) => {
    if ((this.creations.get(c.creation.id)?.creation.modifieLe ?? null) !== attendu) return false
    this.creations.set(c.creation.id, c)
    return true
  }
  lireBasesCreations = () => ({ ...this.basesCreations })
  noterBaseCreation = (id: string, v: string) => void (this.basesCreations[id] = v)
  ecrire(c: CreationComplete) {
    this.creations.set(c.creation.id, { ...c, creation: { ...c.creation, modifieLe: ++horloge } })
  }
  changer(id: string, suite: Partial<Creation>) {
    const c = this.creations.get(id)!
    this.ecrire({ ...c, creation: { ...c.creation, ...suite } })
  }
  noms = () => [...this.creations.values()].filter((c) => !c.creation.supprime).map((c) => c.creation.nom).sort()
  supprimes: string[] = []
  lireSuppressions = () => this.supprimes
  supprimer(id: string) {
    this.projets.delete(id)
    this.supprimes.push(id)
  }
  lireBases = () => ({ ...this.bases })
  noterBase = (id: string, v: string | null) => {
    if (v === null) delete this.bases[id]
    else this.bases[id] = v
  }
  poser(projet: Projet, patrons: Record<string, Blob[]> = {}, photo?: Blob) {
    this.projets.set(projet.id, { projet: { ...projet, modifieLe: ++horloge }, patrons, photo })
  }
  avancer(id: string, rang: number) {
    const c = this.projets.get(id)!
    this.poser(fixerRang(c.projet, rang), c.patrons, c.photo)
  }
  rang = (id: string) => this.projets.get(id)?.projet.rang
}

let drive: FauxDrive, a: FauxTelephone, b: FauxTelephone, bonnet: Projet
const synchro = (t: FauxTelephone, jour = 0) => synchroniser(drive, t, jour * JOUR + 5)

beforeEach(async () => {
  drive = new FauxDrive()
  a = new FauxTelephone()
  b = new FauxTelephone()
  bonnet = {
    ...nouveauProjet({ nom: 'Bonnet', fil: '', outil: '', notes: '' }),
    photoLe: 7,
    patrons: [{ ...PATRON_VIDE, id: 'pdf', nom: 'P', type: 'pdf', pages: 4 }],
  }
  a.poser(bonnet, { pdf: [new Blob(['%PDF'])] }, new Blob(['photo']))
  await synchro(a)
  await synchro(b)
})

test('un téléphone neuf retrouve projet, photo et patron', async () => {
  const recu = b.projets.get(bonnet.id)!
  expect(recu.projet).toEqual(a.projets.get(bonnet.id)!.projet)
  expect(await recu.photo!.text()).toBe('photo')
  expect(await recu.patrons.pdf[0].text()).toBe('%PDF')
})

test('sans changement, rien n’est renvoyé ; un rang ne renvoie pas le PDF', async () => {
  drive.envois = 0
  await synchro(a)
  await synchro(b)
  expect(drive.envois).toBe(0)
  a.avancer(bonnet.id, 3)
  await synchro(a)
  expect(drive.envois).toBe(1)
  await synchro(b)
  expect(b.rang(bonnet.id)).toBe(3)
})

test('modifié des deux côtés : les deux versions sont gardées partout', async () => {
  a.avancer(bonnet.id, 10)
  b.avancer(bonnet.id, 20)
  await synchro(a)
  expect((await synchro(b)).conflits).toEqual(['Bonnet'])
  await synchro(a)
  for (const t of [a, b]) {
    const lus = [...t.projets.values()].map((c) => [c.projet.nom, c.projet.rang])
    expect(lus.sort((x, y) => Number(y[1]) - Number(x[1]))).toEqual([['Bonnet', 20], ['Bonnet (autre appareil)', 10]])
  }
  expect((await synchro(a)).conflits).toEqual([])
})

test('une suppression se propage, sauf si le projet a avancé ailleurs', async () => {
  a.supprimer(bonnet.id)
  await synchro(a)
  await synchro(b)
  expect(b.projets.size).toBe(0)

  const autre = nouveauProjet({ nom: 'Pull', fil: '', outil: '', notes: '' })
  a.poser(autre)
  await synchro(a)
  await synchro(b)
  a.supprimer(autre.id)
  b.avancer(autre.id, 5)
  await synchro(a)
  await synchro(b)
  await synchro(a)
  expect([a.rang(autre.id), b.rang(autre.id)]).toEqual([5, 5])
})

test('restaurer un projet dont la suppression est déjà sauvegardée', async () => {
  const garde = a.projets.get(bonnet.id)!
  a.supprimer(bonnet.id)
  await synchro(a)
  a.projets.set(bonnet.id, garde)
  await synchro(a)
  await synchro(b)
  expect([a.projets.size, b.projets.size]).toEqual([1, 1])
})

test('projets perdus par le navigateur : ils reviennent, même si les repères sont restés', async () => {
  a.projets.clear()
  await synchro(a)
  expect(a.projets.size).toBe(1)
  await synchro(b)
  expect(b.projets.size).toBe(1)
})

test('données locales effacées : tout revient et rien n’est supprimé du Drive', async () => {
  a = new FauxTelephone()
  await synchro(a, 1)
  expect(a.projets.size).toBe(1)
})

test('une panne au milieu ne perd rien et la suite reprend', async () => {
  a.avancer(bonnet.id, 8)
  drive.panne = true
  await expect(synchro(a)).rejects.toThrow('panne')
  drive.panne = false
  expect((await synchro(a)).conflits).toEqual([])
  await synchro(b)
  expect(b.rang(bonnet.id)).toBe(8)
})

test('un changement pendant la synchronisation n’est pas écrasé', async () => {
  b.avancer(bonnet.id, 9)
  await synchro(b)
  const appliquer = a.appliquer
  a.appliquer = async (...args) => {
    a.appliquer = appliquer
    a.avancer(bonnet.id, 4)
    return appliquer(...args)
  }
  await synchro(a)
  expect(a.rang(bonnet.id)).toBe(4)
  expect((await synchro(a)).conflits).toEqual(['Bonnet'])
})

test('les archives permettent de revenir en arrière, puis sont nettoyées', async () => {
  a.supprimer(bonnet.id)
  a.poser(nouveauProjet({ nom: 'Reste', fil: '', outil: '', notes: '' }))
  await synchro(a, 1)
  const [, premier] = await listerArchives(drive)
  const [ancien] = await lireArchive(drive, premier)
  expect(ancien.projet.nom).toBe('Bonnet')
  expect(await ancien.patrons.pdf[0].text()).toBe('%PDF')

  // Tant qu'une archive cite le PDF, il reste. Ensuite il est supprimé.
  for (let jour = 2; jour < 10; jour++) await synchro(a, jour)
  expect(drive.noms('patron-')).toHaveLength(1)
  await synchro(a, 10)
  expect(drive.noms('archive-')).toHaveLength(10)
  expect(drive.noms('patron-')).toHaveLength(0)
  expect(drive.noms('photo-')).toHaveLength(0)
})

const article = (id: string, quantite: number, modifieLe: number, supprime = false): Article => ({
  id, genre: 'fil', nom: id, quantite, prix: null, note: '', modifieLe, supprime,
})
const quantites = (t: FauxTelephone) =>
  Object.fromEntries(t.stock.filter((x) => !x.supprime).map((x) => [x.id, x.quantite]))

test('le stock se partage article par article, le plus récent gagne', async () => {
  a.stock = [article('coton', 5, 1), article('lin', 2, 1)]
  b.stock = [article('laine', 3, 1)]
  for (const t of [a, b, a]) await synchro(t)
  expect(quantites(a)).toEqual({ coton: 5, lin: 2, laine: 3 })
  expect(quantites(b)).toEqual(quantites(a))

  // Modifiés chacun de son côté, dont une suppression.
  a.stock = fusionner(a.stock, [article('coton', 4, 2), article('lin', 2, 3, true)])
  b.stock = fusionner(b.stock, [article('coton', 1, 3), article('laine', 9, 2)])
  for (const t of [a, b, a]) await synchro(t)
  expect(quantites(a)).toEqual({ coton: 1, laine: 9 })
  expect(quantites(b)).toEqual(quantites(a))
  expect(a.envoye).toBe(empreinte(b.stock))

  drive.envois = 0
  await synchro(a)
  await synchro(b)
  expect(drive.envois).toBe(0)
})

test('un téléphone vidé retrouve son stock', async () => {
  a.stock = [article('coton', 5, 1)]
  await synchro(a)
  a = new FauxTelephone()
  await synchro(a)
  expect(quantites(a)).toEqual({ coton: 5 })
})

const ours = (): CreationComplete => ({
  creation: nouvelleCreation('Ours', [{ id: 'b', type: 'image', image: 'img', legende: '' }]),
  images: { img: new Blob(['jpeg']) },
})

test('un patron écrit arrive avec ses images, puis suit les changements sans les renvoyer', async () => {
  const c = ours()
  const { id } = c.creation
  a.ecrire(c)
  await synchro(a)
  await synchro(b)
  expect(b.creations.get(id)!.creation).toEqual(a.creations.get(id)!.creation)
  expect(await b.creations.get(id)!.images.img.text()).toBe('jpeg')
  drive.envois = 0
  await synchro(a)
  await synchro(b)
  expect(drive.envois).toBe(0)
  b.changer(id, { nom: 'Ourson' })
  await synchro(b)
  expect(drive.envois).toBe(1)
  await synchro(a)
  expect(a.noms()).toEqual(['Ourson'])
})

test('un patron écrit changé des deux côtés est gardé en double', async () => {
  const c = ours()
  const { id } = c.creation
  a.ecrire(c)
  await synchro(a)
  await synchro(b)
  a.changer(id, { nom: 'Ours A' })
  b.changer(id, { nom: 'Ours B' })
  await synchro(a)
  expect((await synchro(b)).conflits).toEqual(['Ours B'])
  await synchro(a)
  expect(a.noms()).toEqual(['Ours A (autre appareil)', 'Ours B'])
  expect(b.noms()).toEqual(a.noms())
  const copie = [...a.creations.values()].find((x) => x.creation.id !== id)!
  expect(await Object.values(copie.images)[0].text()).toBe('jpeg')
  for (const t of [a, b]) expect((await synchro(t)).conflits).toEqual([])
})

test('supprimer un patron écrit se propage, sauf s’il a changé ailleurs', async () => {
  const c = ours()
  const { id } = c.creation
  a.ecrire(c)
  await synchro(a)
  await synchro(b)
  a.changer(id, { supprime: true, blocs: [] })
  b.changer(id, { nom: 'Ours fini' })
  for (const t of [a, b, a]) await synchro(t)
  expect([a.noms(), b.noms()]).toEqual([['Ours fini'], ['Ours fini']])
  // Dans l'autre ordre : le changement arrive avant la suppression.
  a.changer(id, { nom: 'Ours final' })
  b.changer(id, { supprime: true, blocs: [] })
  for (const t of [a, b, a]) await synchro(t)
  expect([a.noms(), b.noms()]).toEqual([['Ours final'], ['Ours final']])

  a.changer(id, { supprime: true, blocs: [] })
  for (const t of [a, b]) await synchro(t)
  expect(b.noms()).toEqual([])
  // Son image ne sert plus : elle est retirée du Drive avec l'archive suivante.
  await synchro(a, 2)
  expect(drive.noms('image-')).toEqual([])
})

test('un téléphone vidé retrouve ses patrons écrits, même si les repères sont restés', async () => {
  a.ecrire(ours())
  await synchro(a)
  a.creations.clear()
  await synchro(a)
  expect(a.noms()).toEqual(['Ours'])
})
