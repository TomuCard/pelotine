import { useState } from 'react'
import type { Projet } from '../compteurs'
import { noterSeance, periodes, totaliser, type Journee, type Periode, type Unite } from '../journal'
import { BoutonRetour } from './BoutonRetour'

const UNITES: Record<Unite, string> = { jour: 'Jours', semaine: 'Semaines', mois: 'Mois' }
type Mesure = keyof Journee
const MESURES: Record<Mesure, string> = { rangs: 'Rangs', temps: 'Temps' }

const date = (d: Date, options: Intl.DateTimeFormatOptions) => d.toLocaleDateString('fr-FR', options)

function duree(ms: number) {
  const minutes = Math.round(ms / 60_000)
  const h = Math.floor(minutes / 60)
  return h === 0 ? `${minutes} min` : `${h} h ${String(minutes % 60).padStart(2, '0')}`
}
const afficher = (mesure: Mesure, v: number) =>
  mesure === 'temps' ? duree(v) : v > 1 ? `${v} rangs` : `${v} rang`

function court(mesure: Mesure, v: number) {
  if (v === 0) return ''
  if (mesure === 'rangs') return String(v)
  const h = v / 3_600_000
  return h < 1 ? `${Math.max(1, Math.round(v / 60_000))}m` : `${h.toLocaleString('fr-FR', { maximumFractionDigits: h < 10 ? 1 : 0 })}h`
}

const NOMS: Record<Unite, { axe: (p: Periode) => string; titre: (p: Periode) => string }> = {
  jour: {
    axe: (p) => date(p.debut, { weekday: 'short' }).replace('.', ''),
    titre: (p) => date(p.debut, { weekday: 'long', day: 'numeric', month: 'long' }),
  },
  semaine: {
    axe: (p) => date(p.debut, { day: 'numeric', month: 'numeric' }),
    titre: (p) => `Semaine du ${date(p.debut, { day: 'numeric', month: 'long' })}`,
  },
  mois: {
    axe: (p) => date(p.debut, { month: 'narrow' }),
    titre: (p) => date(p.debut, { month: 'long', year: 'numeric' }),
  },
}

export function Statistiques({ projets }: { projets: Projet[] }) {
  const [maintenant] = useState(Date.now)
  const [unite, setUnite] = useState<Unite>('jour')
  const [mesure, setMesure] = useState<Mesure>('rangs')
  const [choisie, setChoisie] = useState<number | null>(null)

  const liste = periodes(unite, maintenant)
  const n = choisie ?? liste.length - 1
  // La séance en cours compte déjà.
  const journaux = projets.map((p) => ({ p, journal: noterSeance(p.journal, p.chrono, maintenant) }))
  const parPeriode = liste.map((periode) =>
    journaux.map(({ p, journal }) => ({ p, valeur: totaliser(journal, periode)[mesure] })),
  )
  const totaux = parPeriode.map((x) => x.reduce((s, { valeur }) => s + valeur, 0))
  const max = Math.max(...totaux)
  const detail = parPeriode[n].filter((x) => x.valeur > 0).sort((a, b) => b.valeur - a.valeur)
  const noms = NOMS[unite]

  return (
    <>
      <nav>
        <BoutonRetour />
      </nav>
      <main>
        <h1>Statistiques</h1>
        <div className="filtres" role="group" aria-label="Mesure">
          {(Object.keys(MESURES) as Mesure[]).map((m) => (
            <button key={m} type="button" aria-pressed={m === mesure} onClick={() => setMesure(m)}>
              {MESURES[m]}
            </button>
          ))}
        </div>
        <div className="filtres" role="group" aria-label="Période">
          {(Object.keys(UNITES) as Unite[]).map((u) => (
            <button
              key={u}
              type="button"
              aria-pressed={u === unite}
              onClick={() => {
                setUnite(u)
                setChoisie(null)
              }}
            >
              {UNITES[u]}
            </button>
          ))}
        </div>

        <div className="barres" role="group" aria-label={`${MESURES[mesure]} par ${unite}`}>
          {liste.map((p, i) => (
            <button
              key={p.debut.getTime()}
              type="button"
              aria-pressed={i === n}
              aria-label={`${noms.titre(p)} : ${afficher(mesure, totaux[i])}`}
              onClick={() => setChoisie(i)}
            >
              <span>{court(mesure, totaux[i])}</span>
              <span className="colonne">
                {totaux[i] > 0 && <i style={{ height: `${Math.max(2, (totaux[i] / max) * 100)}%` }} />}
              </span>
              <span className="date">{noms.axe(p)}</span>
            </button>
          ))}
        </div>

        <section aria-live="polite">
          <h2>{noms.titre(liste[n]).replace(/^./, (c) => c.toUpperCase())}</h2>
          <p>{totaux[n] > 0 ? `${afficher(mesure, totaux[n])} en tout` : 'Rien de noté.'}</p>
          {detail.map(({ p, valeur }) => (
            <div key={p.id} className="bilan">
              <span>{p.nom}</span>
              <strong>{afficher(mesure, valeur)}</strong>
            </div>
          ))}
        </section>
        <p className="discret">
          Pelotine compte les rangs ajoutés un par un et le temps du chronomètre, depuis l'arrivée de
          cette page. Ce que vous corrigez à la main n'est pas ajouté.
        </p>
      </main>
    </>
  )
}
