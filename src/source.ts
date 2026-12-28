import { useEffect, useState } from 'react'
import { assemblageDe } from './feuilles'
import type { Patron } from './patrons'
import type { DocumentPdf } from './pdf'
import { lirePages } from './stockage'

/** Fichiers ouverts d'un patron, prêts à être dessinés. */
export type Source =
  | { type: 'pdf'; pdf: DocumentPdf['pdf'] }
  | { type: 'photos'; images: (() => Promise<HTMLImageElement>)[] }

export type Chargement = Source | 'attente' | 'erreur'

export function useSource(patron: string, type: Patron['type']): Chargement {
  const [source, setSource] = useState<Chargement>('attente')
  useEffect(() => {
    let abandonne = false
    let liberer = () => {}
    async function charger() {
      const pages = await lirePages(patron)
      if (!pages) throw new Error('Fichier absent')
      if (type === 'photos') {
        if (abandonne) return
        const urls = pages.map((p) => URL.createObjectURL(p))
        liberer = () => urls.forEach((u) => URL.revokeObjectURL(u))
        setSource({ type, images: urls.map(ouvrirImage) })
        return
      }
      const { ouvrirPdf } = await import('./pdf')
      const { pdf, fermer } = await ouvrirPdf(pages[0])
      if (abandonne) return fermer()
      liberer = fermer
      setSource({ type, pdf })
    }
    charger().catch(() => {
      if (!abandonne) setSource('erreur')
    })
    return () => {
      abandonne = true
      liberer()
    }
  }, [patron, type])
  return source
}

/** L'image n'est lue qu'à la première demande. */
function ouvrirImage(url: string) {
  let image: Promise<HTMLImageElement> | undefined
  return () =>
    (image ??= new Promise((resoudre, rejeter) => {
      const img = new Image()
      img.onload = () => resoudre(img)
      img.onerror = () => rejeter(new Error('Photo illisible'))
      img.src = url
    }))
}

/** Hauteur divisée par largeur d'une page d'origine. */
async function mesurer(source: Source, page: number) {
  if (source.type === 'photos') {
    const img = await source.images[page - 1]()
    return img.naturalHeight / img.naturalWidth
  }
  const { width, height } = (await source.pdf.getPage(page)).getViewport({ scale: 1 })
  return height / width
}

/** Proportions d'une page ou d'un assemblage, null tant qu'elles sont inconnues. */
export function useRapport(
  source: Chargement,
  patron: Patron,
  page: number | undefined,
  surErreur?: () => void,
): number | null {
  const [mesures, setMesures] = useState<Record<number, number>>({})
  const colle = page === undefined ? undefined : assemblageDe(patron, page)?.rapport
  const connu = page === undefined ? null : (colle ?? mesures[page] ?? null)
  useEffect(() => {
    if (typeof source !== 'object' || page === undefined || connu !== null) return
    let abandonne = false
    mesurer(source, page)
      .then((r) => {
        if (!abandonne) setMesures((m) => ({ ...m, [page]: r }))
      })
      .catch(() => {
        if (!abandonne) surErreur?.()
      })
    return () => {
      abandonne = true
    }
  }, [source, page, connu, surErreur])
  return connu
}
