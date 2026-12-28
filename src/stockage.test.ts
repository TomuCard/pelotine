import { openDB } from 'idb'
import { expect, test, vi } from 'vitest'
import { nouveauProjet, type Projet } from './compteurs'

test('les projets de la première version survivent à la mise à jour', async () => {
  const v1 = await openDB('pelotine', 1, {
    upgrade(db) {
      db.createObjectStore('projets', { keyPath: 'id' })
      db.createObjectStore('photos')
    },
  })
  const { chrono, patrons, ...ancien } = {
    ...nouveauProjet({ nom: 'Écharpe', fil: '', outil: '', notes: '' }),
    rang: 42,
  }
  expect([chrono, patrons]).toBeTruthy()
  await v1.put('projets', ancien)
  v1.close()

  const { modifier, copier, lirePages, supprimer } = await import('./stockage')
  let projet!: Projet
  await vi.waitFor(async () => {
    expect(await modifier(ancien.id, (p) => (projet = p))).toBe(true)
  })
  expect(projet).toMatchObject({ nom: 'Écharpe', rang: 42, chrono: { cumul: 0 }, patrons: [] })

  // Une copie garde ses fichiers quand l'original est supprimé, puis restauré.
  const patron = { id: 'pdf', nom: 'P', type: 'pdf' as const, pages: 1, surligneurs: [] }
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
