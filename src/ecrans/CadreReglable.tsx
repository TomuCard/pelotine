import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import type { Rect } from '../geometrie'

const COINS = [
  { nom: 'en haut à gauche', gauche: true, haut: true },
  { nom: 'en haut à droite', gauche: false, haut: true },
  { nom: 'en bas à gauche', gauche: true, haut: false },
  { nom: 'en bas à droite', gauche: false, haut: false },
]
const MIN = 0.03
const PAS = 0.002

/** Rectangle posé sur une feuille, réglé par ses quatre coins. */
export function CadreReglable(props: {
  cadre: Rect
  changer: (cadre: Rect) => void
  /** Assombrit ce qui est en dehors. */
  voile?: boolean
}) {
  const { cadre, changer } = props
  const ref = useRef<HTMLDivElement>(null)
  const prise = useRef<{ x: number; y: number } | null>(null)

  function placer({ gauche, haut }: (typeof COINS)[number], x: number, y: number) {
    const droite = cadre.x + cadre.l
    const bas = cadre.y + cadre.h
    const x1 = gauche ? Math.min(droite - MIN, Math.max(0, x)) : cadre.x
    const y1 = haut ? Math.min(bas - MIN, Math.max(0, y)) : cadre.y
    const x2 = gauche ? droite : Math.max(cadre.x + MIN, Math.min(1, x))
    const y2 = haut ? bas : Math.max(cadre.y + MIN, Math.min(1, y))
    changer({ x: x1, y: y1, l: x2 - x1, h: y2 - y1 })
  }
  const position = (c: (typeof COINS)[number]) => ({
    x: c.gauche ? cadre.x : cadre.x + cadre.l,
    y: c.haut ? cadre.y : cadre.y + cadre.h,
  })
  const doigt = (e: PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }
  }

  return (
    <div className="reglage" ref={ref}>
      <div
        className={props.voile ? 'contour voile' : 'contour'}
        style={{
          left: `${cadre.x * 100}%`,
          top: `${cadre.y * 100}%`,
          width: `${cadre.l * 100}%`,
          height: `${cadre.h * 100}%`,
        }}
      />
      {COINS.map((c) => {
        const p = position(c)
        return (
          <button
            key={c.nom}
            type="button"
            className="coin"
            aria-label={`Coin ${c.nom}`}
            style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              const d = doigt(e)
              prise.current = { x: p.x - d.x, y: p.y - d.y }
            }}
            onPointerMove={(e) => {
              if (!prise.current) return
              const d = doigt(e)
              placer(c, d.x + prise.current.x, d.y + prise.current.y)
            }}
            onPointerUp={() => (prise.current = null)}
            onPointerCancel={() => (prise.current = null)}
            onKeyDown={(e: KeyboardEvent) => {
              const dx = { ArrowLeft: -PAS, ArrowRight: PAS }[e.key] ?? 0
              const dy = { ArrowUp: -PAS, ArrowDown: PAS }[e.key] ?? 0
              if (!dx && !dy) return
              e.preventDefault()
              placer(c, p.x + dx, p.y + dy)
            }}
          />
        )
      })}
    </div>
  )
}
