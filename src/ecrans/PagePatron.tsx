import { useEffect, useRef, useState } from 'react'
import type { Morceau } from '../feuilles'
import type { Source } from '../source'

/** Au-delà, les iPhone refusent de dessiner. */
const PIXELS_MAX = 12_000_000

interface Props {
  source: Source
  morceaux: Morceau[]
  /** Hauteur divisée par largeur. */
  rapport: number
  /** Largeur affichée, en pixels CSS. */
  largeur: number
  nom: string
  surErreur: () => void
}

/** Dessine une feuille à partir de ses morceaux de pages. */
export function PagePatron({ source, morceaux, rapport, largeur, nom, surErreur }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [dessinee, setDessinee] = useState(false)
  // Le projet est relu à chaque changement : on ne redessine que si la feuille a vraiment changé.
  const cle = JSON.stringify(morceaux)

  useEffect(() => {
    if (largeur === 0) return
    let abandonne = false
    let arreter = () => {}
    async function dessiner() {
      const voulue = largeur * window.devicePixelRatio
      const l = Math.round(Math.min(voulue, Math.sqrt(PIXELS_MAX / rapport)))
      // On dessine à côté, pour garder l'ancienne image visible en attendant.
      const brouillon = creer(l, l * rapport)
      const dessin = brouillon.getContext('2d')!
      dessin.fillStyle = '#fff'
      dessin.fillRect(0, 0, brouillon.width, brouillon.height)
      const liste = JSON.parse(cle) as Morceau[]
      for (const m of liste) {
        const place = {
          x: m.place.x * brouillon.width,
          y: m.place.y * brouillon.height,
          l: m.place.l * brouillon.width,
          h: m.place.h * brouillon.height,
        }
        // Un seul morceau occupe toute la feuille : inutile de passer par une autre toile.
        const seul = liste.length === 1
        const toile = seul ? brouillon : creer(place.l, place.h)
        await dessinerMorceau(source, m, toile, (f) => (arreter = f))
        if (abandonne) return
        if (seul) continue
        dessin.drawImage(toile, place.x, place.y, place.l, place.h)
        toile.width = 0
      }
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
  }, [source, cle, rapport, largeur, surErreur])

  return <canvas ref={ref} role="img" aria-label={nom} data-prete={dessinee} />
}

function creer(l: number, h: number) {
  const toile = document.createElement('canvas')
  toile.width = Math.max(1, Math.round(l))
  toile.height = Math.max(1, Math.round(h))
  return toile
}

/** Remplit la toile avec la partie demandée de la page. */
async function dessinerMorceau(
  source: Source,
  { page, quart, source: partie }: Morceau,
  toile: HTMLCanvasElement,
  surArret: (arreter: () => void) => void,
) {
  // Taille qu'aurait la page entière, une fois tournée.
  const l = toile.width / partie.l
  const h = toile.height / partie.h
  if (source.type === 'pdf') {
    const feuille = await source.pdf.getPage(page)
    const rotation = (feuille.rotate + quart * 90) % 360
    const scale = l / feuille.getViewport({ scale: 1, rotation }).width
    const viewport = feuille.getViewport({
      scale,
      rotation,
      offsetX: -partie.x * l,
      offsetY: -partie.y * h,
    })
    const tache = feuille.render({ canvas: toile, viewport })
    surArret(() => tache.cancel())
    await tache.promise
    return
  }
  const image = await source.images[page - 1]()
  const dessin = toile.getContext('2d')!
  dessin.translate(-partie.x * l + l / 2, -partie.y * h + h / 2)
  dessin.rotate((quart * Math.PI) / 2)
  const [largeur, hauteur] = quart % 2 ? [h, l] : [l, h]
  dessin.drawImage(image, -largeur / 2, -hauteur / 2, largeur, hauteur)
}
