import { useEffect, useRef, type CanvasHTMLAttributes } from 'react'
import { colonnesDe, suites, type GrilleDessinee } from '../creations'

/** Au-delà, les iPhone refusent de dessiner. */
const PIXELS_MAX = 12_000_000

interface Props extends CanvasHTMLAttributes<HTMLCanvasElement> {
  grille: GrilleDessinee
  /** Largeur affichée, en pixels CSS. */
  largeur: number
  nom: string
}

export function DessinGrille({ grille, largeur, nom, ...reste }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const colonnes = colonnesDe(grille)
  const rangs = grille.lignes.length
  const rapport = (rangs * grille.forme) / colonnes

  useEffect(() => {
    const toile = ref.current!
    if (largeur === 0) return
    const l = Math.round(Math.min(largeur * window.devicePixelRatio, Math.sqrt(PIXELS_MAX / rapport)))
    toile.width = l
    toile.height = Math.max(1, Math.round(l * rapport))
    const dessin = toile.getContext('2d')
    if (!dessin) return
    // Bords arrondis au pixel, sinon un filet apparaît entre deux cases de même couleur.
    const x = (i: number) => Math.round((i / colonnes) * toile.width)
    const y = (i: number) => Math.round((i / rangs) * toile.height)
    grille.lignes.forEach((ligne, i) => {
      for (const s of suites(ligne)) {
        dessin.fillStyle = grille.palette[s.teinte].couleur
        dessin.fillRect(x(s.debut), y(i), x(s.debut + s.n) - x(s.debut), y(i + 1) - y(i))
      }
    })
    if (toile.width / colonnes < 5 * window.devicePixelRatio) return
    // Repères tous les 10, comptés depuis le bas et la droite comme sur le PDF.
    for (let i = 1; i < colonnes; i++) {
      dessin.fillStyle = (colonnes - i) % 10 === 0 ? 'rgb(0 0 0 / 0.75)' : 'rgb(110 110 110 / 0.45)'
      dessin.fillRect(x(i), 0, 1, toile.height)
    }
    for (let i = 1; i < rangs; i++) {
      dessin.fillStyle = (rangs - i) % 10 === 0 ? 'rgb(0 0 0 / 0.75)' : 'rgb(110 110 110 / 0.45)'
      dessin.fillRect(0, y(i), toile.width, 1)
    }
  }, [grille, largeur, colonnes, rangs, rapport])

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={nom}
      {...reste}
      style={{ width: largeur || '100%', aspectRatio: 1 / rapport }}
    />
  )
}
