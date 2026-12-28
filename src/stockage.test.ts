import { openDB } from 'idb'
import { expect, test, vi } from 'vitest'
import { nouveauProjet, type Projet } from './compteurs'
import { ajouterPartie } from './parties'
import { PATRON_VIDE } from './patrons'

test('les projets des versions précédentes survivent à la mise à jour', async () => {
  const v1 = await openDB('pelotine', 1, {
    upgrade(db) {
      db.createObjectStore('projets', { keyPath: 'id' })
      db.createObjectStore('photos')
    },
  })
  const { chrono, patrons, laines, ...ancien } = {
    ...nouveauProjet({ nom: 'Écharpe', fil: '', outil: '', notes: '' }),
    rang: 42,
  }
  expect([chrono, patrons, laines]).toBeTruthy()
  await v1.put('projets', ancien)
  v1.close()
  // Puis la version 2, avec un patron surligné.
  const surligneur = { id: 's', page: 1, y: 0.4, h: 0.02, couleur: 'rose' }
  const deuxieme = {
    ...ancien,
    id: 'v2',
    rappels: [{ id: 'r', texte: 'Motif', rang: 2, intervalle: 4 }],
    modifieLe: 5,
    chrono: { cumul: 9, depuis: null },
    patrons: [{ id: 'x', nom: 'P', type: 'pdf', pages: 2, surligneurs: [surligneur] }],
  }
  const v2 = await openDB('pelotine', 2, {
    async upgrade(db, _a, _n, tx) {
      db.createObjectStore('fichiers')
      await tx.objectStore('projets').put({ ...ancien, chrono: { cumul: 0, depuis: null }, patrons: [] })
      await tx.objectStore('projets').put(deuxieme)
    },
  })
  v2.close()

  const { modifier, copier, lireEtat, lirePages, ouvrirPartie, supprimer } = await import('./stockage')
  let projet!: Projet
  await vi.waitFor(async () => {
    expect(await modifier(ancien.id, (p) => (projet = p))).toBe(true)
  })
  expect(projet).toMatchObject({ nom: 'Écharpe', rang: 42, chrono: { cumul: 0 }, patrons: [], dossier: '', journal: {}, laines: [], parties: [] })

  await vi.waitFor(() => expect(lireEtat().projets).toHaveLength(2))
  expect(lireEtat().projets!.find((p) => p.id === 'v2')).toEqual({
    ...deuxieme,
    dossier: '',
    journal: {},
    laines: [],
    parties: [],
    rappels: [{ ...deuxieme.rappels[0], fin: null }],
    patrons: [{ ...PATRON_VIDE, ...deuxieme.patrons[0], surligneurs: [{ ...surligneur, quart: 0 }] }],
  })

  // Regarder un onglet n'est pas une modification, sinon deux appareils seraient en conflit.
  await modifier(ancien.id, (p) => (projet = ajouterPartie(p, { nom: 'Bleu', pieces: 2, rangsParPiece: 5 })))
  const lu = () => lireEtat().projets!.find((p) => p.id === ancien.id)!
  const { modifieLe, parties } = lu()
  await ouvrirPartie(ancien.id, parties[0].id)
  expect(lu()).toMatchObject({ rang: 42, modifieLe })

  // Une copie garde ses fichiers quand l'original est supprimé, puis restauré.
  const patron = { ...PATRON_VIDE, id: 'pdf', nom: 'P', type: 'pdf' as const, pages: 1 }
  await modifier(ancien.id, (p) => (projet = { ...p, patrons: [patron] }), {
    patrons: { pdf: [new Blob(['%PDF'])] },
  })
  const copie = (await copier(projet))!
  const restaurer = (await supprimer(projet))!
  expect(await lirePages('pdf')).toBeUndefined()
  expect(await lirePages(copie.patrons[0].id)).toHaveLength(1)
  await restaurer()
  expect(await lirePages('pdf')).toHaveLength(1)
})
