import { useState, type KeyboardEvent } from 'react'
import { cleJour, decaler, type Journal } from '../journal'
import { accorder, date, duree, type Mesure } from './mesures'

const SEMAINES = 12
const FLECHES: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }

/** Une case par jour, une colonne par semaine : plus la case est marquée, plus la journée était remplie. */
export function Calendrier(props: { journal: Journal; mesure: Mesure; maintenant: number }) {
  const { journal, mesure } = props
  const aujourdhui = new Date(props.maintenant)
  const lundi = decaler(aujourdhui, -((aujourdhui.getDay() + 6) % 7))
  const premier = decaler(lundi, -7 * (SEMAINES - 1))
  const dernier = 7 * (SEMAINES - 1) + ((aujourdhui.getDay() + 6) % 7)
  const [choisi, setChoisi] = useState(dernier)

  const jours = Array.from({ length: dernier + 1 }, (_, i) => {
    const d = decaler(premier, i)
    return { d, fait: journal[cleJour(d)] ?? { rangs: 0, temps: 0 } }
  })
  const max = Math.max(...jours.map((j) => j.fait[mesure]))
  const decrire = ({ d, fait }: (typeof jours)[number]) => {
    const quoi = [fait.rangs > 0 && accorder(fait.rangs, 'rang'), fait.temps >= 60_000 && duree(fait.temps)]
    return `${date(d, { weekday: 'long', day: 'numeric', month: 'long' })} : ${quoi.filter(Boolean).join(', ') || 'rien de noté'}`
  }

  function deplacer(e: KeyboardEvent<HTMLDivElement>) {
    const cible = choisi + (FLECHES[e.key] ?? 0)
    if (!(e.key in FLECHES) || cible < 0 || cible > dernier) return
    e.preventDefault()
    setChoisi(cible)
    ;(e.currentTarget.querySelectorAll('button')[cible] as HTMLElement).focus()
  }

  return (
    <>
      <div className="calendrier" role="group" aria-label="Calendrier" onKeyDown={deplacer}>
        {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((j, i) => (
          <span key={i} aria-hidden="true">
            {j}
          </span>
        ))}
        {jours.map((jour, i) => (
          <button
            key={i}
            type="button"
            tabIndex={i === choisi ? 0 : -1}
            aria-pressed={i === choisi}
            aria-label={decrire(jour)}
            data-niveau={jour.fait[mesure] > 0 ? Math.ceil((jour.fait[mesure] / max) * 4) : 0}
            onClick={() => setChoisi(i)}
          />
        ))}
      </div>
      <div className="echelle" aria-hidden="true">
        Moins
        {[0, 1, 2, 3, 4].map((n) => (
          <i key={n} data-niveau={n} />
        ))}
        Plus
      </div>
      <p aria-live="polite">{decrire(jours[choisi]).replace(/^./, (c) => c.toUpperCase())}</p>
    </>
  )
}
