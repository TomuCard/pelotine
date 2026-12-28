/** Ce qui se dessine par-dessus une feuille. */
import { useRef, useState, type PointerEvent } from 'react'
import {
  arrondir,
  ENCRES,
  simplifier,
  touche,
  type Encre,
  type Texte,
  type Trait,
} from '../annotations'
import { echelle, rectVersFeuille, versFeuille, versPage, type Feuille } from '../feuilles'
import type { Point, Rect } from '../geometrie'
import { nombreRangs, position, zones, type Grille } from '../grilles'

/** Rectangles en un seul tracé, dans un repère de largeur 1 et de hauteur `rapport`. */
const tracer = (rects: Rect[], rapport: number) =>
  rects
    .map((r) => `M${r.x} ${r.y * rapport}h${r.l}v${r.h * rapport}h${-r.l}z`)
    .join('')

export function CalqueGrille(props: {
  grille: Grille
  feuille: Feuille
  rapport: number
  rangProjet: number
  /** Montre toutes les cases, pour placer le cadre. */
  quadrillage: boolean
}) {
  const { grille: g, feuille, rapport } = props
  const { rang, maille } = position(g, props.rangProjet)
  const z = zones(g, rang, maille)
  const voir = (r: Rect) => rectVersFeuille(feuille, r, g.quart)
  const { x, y, l, h } = g.cadre
  const cases = props.quadrillage
    ? [
        ...Array.from({ length: g.colonnes }, (_, i) => ({ x: x + (i * l) / g.colonnes, y, l: l / g.colonnes, h })),
        ...Array.from({ length: g.rangs }, (_, i) => ({ x, y: y + (i * h) / g.rangs, l, h: h / g.rangs })),
      ]
    : []
  // Sur une grille en couleurs, la teinte du rang se voit mal : un contour le montre toujours.
  const contour = tracer((z.maille ? [...z.rang, z.maille] : z.rang).map(voir), rapport)
  return (
    <>
      <svg
        className="calque grille"
        viewBox={`0 0 1 ${rapport}`}
        role="img"
        aria-label={`Grille, rang ${Math.min(rang, nombreRangs(g))}, maille ${maille}`}
      >
        {props.quadrillage ? (
          <path className="cases" d={tracer(cases.map(voir), rapport)} />
        ) : (
          <>
            <path className="faites" d={tracer(z.faites.map(voir), rapport)} />
            <path className="rang-en-cours" d={tracer(z.rang.map(voir), rapport)} />
            {z.maille && <path className="maille-en-cours" d={tracer([voir(z.maille)], rapport)} />}
          </>
        )}
      </svg>
      {!props.quadrillage && (
        <svg className="calque reperes" viewBox={`0 0 1 ${rapport}`} aria-hidden="true">
          <path className="halo" d={contour} />
          <path d={contour} />
        </svg>
      )}
    </>
  )
}

export type OutilDessin = { type: 'trait'; encre: Encre; taille: number } | { type: 'gomme' }

export function CalqueDessin(props: {
  traits: Trait[]
  feuille: Feuille
  /** Proportions de la feuille, puis de la page. */
  rapport: number
  rapportPage: number
  outil: OutilDessin | null
  ajouter: (trait: Pick<Trait, 'points' | 'encre' | 'taille'>) => Promise<unknown>
  effacer: (ids: string[]) => Promise<unknown>
}) {
  const { feuille, rapport, outil } = props
  const facteur = echelle(feuille, props.rapportPage)
  const [encours, setEncours] = useState<Point[] | null>(null)
  /** Traits finis, en cours d'enregistrement. */
  const [attente, setAttente] = useState<Omit<Trait, 'id' | 'page' | 'type'>[]>([])
  const [effaces, setEffaces] = useState<string[]>([])
  const geste = useRef<number | null>(null)
  const ref = useRef<SVGSVGElement>(null)

  const doigt = (e: PointerEvent): Point => {
    const r = ref.current!.getBoundingClientRect()
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }
  }
  /** Repère où une unité vaut autant en largeur qu'en hauteur. */
  const carre = (p: Point): Point => ({ x: p.x, y: p.y * rapport })
  const surFeuille = (t: Pick<Trait, 'points'>) => t.points.map((p) => versFeuille(feuille, p))

  function gommer(p: Point) {
    const rayon = 16 / ref.current!.getBoundingClientRect().width
    const touches = props.traits
      .filter((t) => touche(surFeuille(t).map(carre), carre(p), rayon + (t.taille * facteur) / 2))
      .map((t) => t.id)
    if (touches.length > 0) setEffaces((ids) => [...new Set([...ids, ...touches])])
  }

  function arreter() {
    geste.current = null
    setEncours(null)
    setEffaces([])
  }

  function finir() {
    if (geste.current === null) return
    if (outil?.type === 'trait' && encours) {
      // Un appui sans bouger fait un point.
      const points = simplifier(encours.map(carre)).map((p) => ({ x: p.x, y: p.y / rapport }))
      const trait = {
        points: points.map((p) => arrondir(versPage(feuille, p))),
        encre: outil.encre,
        taille: outil.taille / facteur,
      }
      setAttente((liste) => [...liste, trait])
      void props
        .ajouter(trait)
        .then(() => setAttente((liste) => liste.filter((t) => t !== trait)))
    }
    geste.current = null
    setEncours(null)
    if (effaces.length > 0) void props.effacer(effaces).then(() => setEffaces([]))
  }

  const chemin = (points: Point[]) => {
    const [a, ...suite] = points.map(carre)
    return `M${a.x} ${a.y}${(suite.length ? suite : [a]).map((p) => `L${p.x} ${p.y}`).join('')}`
  }

  return (
    <svg
      ref={ref}
      className={outil ? 'calque dessin actif' : 'calque dessin'}
      viewBox={`0 0 1 ${rapport}`}
      aria-hidden={!outil}
      aria-label="Zone de dessin"
      onPointerDown={(e) => {
        // Deuxième doigt : la personne veut zoomer, pas dessiner.
        if (!e.isPrimary || e.button !== 0) return arreter()
        e.currentTarget.setPointerCapture(e.pointerId)
        geste.current = e.pointerId
        if (outil?.type === 'gomme') gommer(doigt(e))
        else setEncours([doigt(e)])
      }}
      onPointerMove={(e) => {
        if (geste.current !== e.pointerId) return
        const p = doigt(e)
        if (outil?.type === 'gomme') gommer(p)
        else setEncours((points) => points && [...points, p])
      }}
      onPointerUp={(e) => geste.current === e.pointerId && finir()}
      onPointerCancel={arreter}
    >
      {props.traits
        .filter((t) => !effaces.includes(t.id))
        .map((t) => (
          <path key={t.id} d={chemin(surFeuille(t))} stroke={ENCRES[t.encre]} strokeWidth={t.taille * facteur} />
        ))}
      {attente.map((t, i) => (
        <path key={i} d={chemin(surFeuille(t))} stroke={ENCRES[t.encre]} strokeWidth={t.taille * facteur} />
      ))}
      {encours && outil?.type === 'trait' && (
        <path d={chemin(encours)} stroke={ENCRES[outil.encre]} strokeWidth={outil.taille} />
      )}
    </svg>
  )
}

export function TextePose(props: {
  texte: Texte
  feuille: Feuille
  rapportPage: number
  ouvrir: () => void
  /** Reçoit la nouvelle position, sur la page. */
  deplacer: (p: Point) => Promise<unknown>
}) {
  const { texte: t, feuille } = props
  const depart = useRef<{ x: number; y: number } | null>(null)
  const [glisse, setGlisse] = useState<Point | null>(null)
  const bouge = useRef(false)
  const p = glisse ?? versFeuille(feuille, t)
  return (
    <button
      type="button"
      className="texte-pose"
      aria-label={`Note : ${t.texte}`}
      style={{
        left: `${p.x * 100}%`,
        top: `${p.y * 100}%`,
        color: ENCRES[t.encre],
        fontSize: `${t.taille * echelle(feuille, props.rapportPage) * 100}cqw`,
      }}
      onClick={() => {
        if (!bouge.current) props.ouvrir()
      }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        depart.current = { x: e.clientX, y: e.clientY }
        bouge.current = false
      }}
      onPointerMove={(e) => {
        const d = depart.current
        if (!d) return
        const [dx, dy] = [e.clientX - d.x, e.clientY - d.y]
        // Un doigt n'est jamais parfaitement immobile.
        if (!bouge.current && Math.hypot(dx, dy) < 6) return
        bouge.current = true
        const r = e.currentTarget.parentElement!.getBoundingClientRect()
        const origine = versFeuille(feuille, t)
        const dans = (v: number) => Math.min(0.98, Math.max(0, v))
        setGlisse({ x: dans(origine.x + dx / r.width), y: dans(origine.y + dy / r.height) })
      }}
      onPointerUp={() => {
        depart.current = null
        // On attend l'enregistrement, sinon le texte repasserait un instant à son ancienne place.
        if (glisse) {
          void props.deplacer(arrondir(versPage(feuille, glisse))).then(() => setGlisse(null))
        }
      }}
      onPointerCancel={() => {
        depart.current = null
        setGlisse(null)
      }}
    >
      {t.texte}
    </button>
  )
}
