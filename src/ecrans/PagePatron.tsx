import { useEffect, useRef, useState } from 'react'
import type { DocumentPdf } from '../pdf'

export type Source = { type: 'pdf'; pdf: DocumentPdf['pdf'] } | { type: 'photos'; urls: string[] }

/** Au-delà, les iPhone refusent de dessiner. */
const PIXELS_MAX = 12_000_000

interface Props {
  source: Source
  page: number
  /** Largeur affichée, en pixels CSS. */
  largeur: number
  /** Appelé quand on connaît les proportions (hauteur / largeur). */
  surRapport: (rapport: number) => void
  surErreur: () => void
}

export function PagePatron(props: Props) {
  const { source, page, surRapport, surErreur } = props
  if (source.type === 'pdf') return <PagePdf {...props} pdf={source.pdf} />
  return (
    <img
      src={source.urls[page - 1]}
      alt={`Page ${page} du patron`}
      draggable={false}
      onLoad={(e) => surRapport(e.currentTarget.naturalHeight / e.currentTarget.naturalWidth)}
      onError={surErreur}
    />
  )
}

function PagePdf(props: Props & { pdf: DocumentPdf['pdf'] }) {
  const { pdf, page, largeur, surRapport, surErreur } = props
  const ref = useRef<HTMLCanvasElement>(null)
  const [dessinee, setDessinee] = useState(false)

  useEffect(() => {
    if (largeur === 0) return
    let abandonne = false
    let arreter = () => {}
    async function dessiner() {
      const feuille = await pdf.getPage(page)
      if (abandonne) return
      const base = feuille.getViewport({ scale: 1 })
      surRapport(base.height / base.width)
      const voulue = (largeur * window.devicePixelRatio) / base.width
      const limite = Math.sqrt(PIXELS_MAX / (base.width * base.height))
      const viewport = feuille.getViewport({ scale: Math.min(voulue, limite) })
      // On dessine à côté, pour garder l'ancienne image visible en attendant.
      const brouillon = document.createElement('canvas')
      brouillon.width = Math.round(viewport.width)
      brouillon.height = Math.round(viewport.height)
      const tache = feuille.render({ canvas: brouillon, viewport })
      arreter = () => tache.cancel()
      await tache.promise
      const toile = ref.current
      if (abandonne || !toile) return
      toile.width = brouillon.width
      toile.height = brouillon.height
      toile.getContext('2d')!.drawImage(brouillon, 0, 0)
      // Safari ne libère vite la mémoire que si la toile est vidée.
      brouillon.width = 0
      setDessinee(true)
    }
    dessiner().catch(() => {
      if (!abandonne) surErreur()
    })
    return () => {
      abandonne = true
      arreter()
    }
  }, [pdf, page, largeur, surRapport, surErreur])

  return <canvas ref={ref} role="img" aria-label={`Page ${page} du patron`} data-prete={dessinee} />
}
