import { Fragment, useState, type ReactNode } from 'react'
import { ecoule } from '../chrono'
import type { Projet } from '../compteurs'
import { totalRangs } from '../parties'
import {
  cleJour,
  decaler,
  jourFavori,
  joursActifs,
  noterSeance,
  NOMBRE_PERIODES,
  periodes,
  reunir,
  series,
  totaliser,
  vitesse,
  type Journal,
  type Periode,
  type Unite,
} from '../journal'
import { cout, coutTotal, ecrirePelotes, totalPelotes } from '../laines'
import { BoutonRetour } from './BoutonRetour'
import { Calendrier } from './Calendrier'
import { Montant } from './Montant'
import { accorder, afficher, date, duree, MESURES, parHeure, type Mesure } from './mesures'

const UNITES: Record<Unite, string> = { jour: 'jours', semaine: 'semaines', mois: 'mois' }
const JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']
const etendue = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })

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

function Chiffre(props: { nom: string; valeur: ReactNode; note?: string }) {
  return (
    <div>
      <dt>{props.nom}</dt>
      <dd>
        <strong>{props.valeur}</strong>
        {props.note && <small>{props.note}</small>}
      </dd>
    </div>
  )
}

interface Suivi {
  p: Projet
  /** Avec la séance en cours, qui compte déjà. */
  journal: Journal
}

export function Statistiques({ projets }: { projets: Projet[] }) {
  const [maintenant] = useState(Date.now)
  const [unite, setUnite] = useState<Unite>('jour')
  const [recul, setRecul] = useState(0)
  const [mesure, setMesure] = useState<Mesure>('rangs')
  const [choisie, setChoisie] = useState<number | null>(null)

  const suivis = projets.map((p) => ({ p, journal: noterSeance(p.journal, p.chrono, maintenant) }))
  const journaux = suivis.map((s) => s.journal)
  const total = reunir(journaux)
  const actifs = joursActifs(total)

  const liste = periodes(unite, maintenant, recul)
  const vue: Periode = { debut: liste[0].debut, fin: liste.at(-1)!.fin }
  const precedentes = periodes(unite, maintenant, recul + 1)
  const avant: Periode = { debut: precedentes[0].debut, fin: vue.debut }

  const demain = decaler(new Date(maintenant), 1)
  const fin = vue.fin < demain ? vue.fin : demain
  const compterActifs = (p: Periode) =>
    actifs.filter((j) => j >= cleJour(p.debut) && j < cleJour(p.fin)).length
  // Arrondi : un changement d'heure ajoute ou enlève une heure.
  const joursEcoules = Math.round((fin.getTime() - vue.debut.getTime()) / 86_400_000)

  const [fait, faitAvant] = [totaliser(total, vue), totaliser(total, avant)]
  const [allure, allureAvant] = [vitesse(journaux, vue), vitesse(journaux, avant)]
  const comparer = compterActifs(avant) > 0
  const note = (valeur: string) => (comparer ? `avant : ${valeur}` : undefined)

  const totaux = liste.map((p) => totaliser(total, p)[mesure])
  const max = Math.max(...totaux)
  const noms = NOMS[unite]
  const detail = choisie === null ? vue : liste[choisie]
  const titreDetail = choisie === null ? 'Par projet' : noms.titre(detail).replace(/^./, (c) => c.toUpperCase())
  const parProjet = suivis
    .map(({ p, journal }) => ({ p, valeur: totaliser(journal, detail)[mesure] }))
    .filter((x) => x.valeur > 0)
    .sort((a, b) => b.valeur - a.valeur)

  const serie = series(total, maintenant)
  const favori = jourFavori(total, mesure)

  function changerVue(u: Unite, r: number) {
    setUnite(u)
    setRecul(r)
    setChoisie(null)
  }

  return (
    <>
      <nav>
        <BoutonRetour />
      </nav>
      <main>
        <h1>Statistiques</h1>
        <div className="filtres" role="group" aria-label="Période">
          {(Object.keys(UNITES) as Unite[]).map((u) => (
            <button key={u} type="button" aria-pressed={u === unite} onClick={() => changerVue(u, 0)}>
              {NOMBRE_PERIODES[u]} {UNITES[u]}
            </button>
          ))}
        </div>
        <div className="filtres" role="group" aria-label="Mesure">
          {(Object.keys(MESURES) as Mesure[]).map((m) => (
            <button key={m} type="button" aria-pressed={m === mesure} onClick={() => setMesure(m)}>
              {MESURES[m]}
            </button>
          ))}
        </div>

        <div className="fenetre">
          <button
            type="button"
            aria-label="Période précédente"
            disabled={!(actifs[0] < cleJour(vue.debut))}
            onClick={() => changerVue(unite, recul + 1)}
          >
            ‹
          </button>
          <strong aria-live="polite">{etendue.formatRange(vue.debut, decaler(vue.fin, -1))}</strong>
          <button
            type="button"
            aria-label="Période suivante"
            disabled={recul === 0}
            onClick={() => changerVue(unite, recul - 1)}
          >
            ›
          </button>
        </div>

        <dl className="chiffres">
          <Chiffre nom="Temps" valeur={duree(fait.temps)} note={note(duree(faitAvant.temps))} />
          <Chiffre
            nom="Rangs"
            valeur={fait.rangs.toLocaleString('fr-FR')}
            note={note(faitAvant.rangs.toLocaleString('fr-FR'))}
          />
          <Chiffre
            nom="Vitesse"
            valeur={allure === null ? '–' : parHeure(allure)}
            note={allureAvant === null ? undefined : note(parHeure(allureAvant))}
          />
          <Chiffre
            nom="Jours d'ouvrage"
            valeur={`${compterActifs(vue)} sur ${joursEcoules}`}
            note={note(String(compterActifs(avant)))}
          />
        </dl>

        <div className="barres" role="group" aria-label={`${MESURES[mesure]} par ${unite}`}>
          {liste.map((p, i) => (
            <button
              key={p.debut.getTime()}
              type="button"
              aria-pressed={i === choisie}
              aria-label={`${noms.titre(p)} : ${afficher(mesure, totaux[i])}`}
              onClick={() => setChoisie(i === choisie ? null : i)}
            >
              <span>{court(mesure, totaux[i])}</span>
              <span className="colonne">
                {totaux[i] > 0 && (
                  <i
                    className={choisie === null || i === choisie ? undefined : 'efface'}
                    style={{ height: `${Math.max(2, (totaux[i] / max) * 100)}%` }}
                  />
                )}
              </span>
              <span className="date">{noms.axe(p)}</span>
            </button>
          ))}
        </div>

        <section>
          <h2>{titreDetail}</h2>
          {parProjet.length === 0 && <p>Rien de noté.</p>}
          {parProjet.map(({ p, valeur }) => (
            <div key={p.id} className="bilan">
              <a href={`#/projet/${p.id}`}>{p.nom}</a>
              <strong>{afficher(mesure, valeur)}</strong>
              <i style={{ width: `${(valeur / parProjet[0].valeur) * 100}%` }} />
            </div>
          ))}
        </section>

        <section>
          <h2>Régularité</h2>
          <dl className="chiffres">
            <Chiffre nom="Série en cours" valeur={accorder(serie.actuelle, 'jour')} />
            <Chiffre nom="Plus longue série" valeur={accorder(serie.record, 'jour')} />
            {favori !== null && <Chiffre nom="Jour favori" valeur={JOURS[favori]} />}
          </dl>
          <h3>{MESURES[mesure]}, 12 dernières semaines</h3>
          <Calendrier journal={total} mesure={mesure} maintenant={maintenant} />
        </section>

        <DepuisLeDebut suivis={suivis} maintenant={maintenant} />

        <p className="discret">
          Les graphiques comptent les rangs ajoutés un par un et le temps du chronomètre. Ce que vous
          corrigez à la main n'y figure pas, mais compte dans les totaux depuis le début. La vitesse
          utilise seulement les jours où un projet a des rangs et du temps.
        </p>
      </main>
    </>
  )
}

function DepuisLeDebut({ suivis, maintenant }: { suivis: Suivi[]; maintenant: number }) {
  // Un seul réglage : afficher un montant les affiche tous.
  const [visible, setVisible] = useState(false)
  const montant = (centimes: number) => (
    <Montant centimes={centimes} visible={visible} basculer={() => setVisible(!visible)} />
  )
  const temps = (p: Projet) => ecoule(p.chrono, maintenant)
  const projets = suivis.map((s) => s.p)
  const laines = projets.flatMap((p) => p.laines)
  const sansPrix = laines.filter((l) => l.pelotes > 0 && cout(l) === null).length
  const tries = [...suivis].sort((a, b) => temps(b.p) - temps(a.p) || totalRangs(b.p) - totalRangs(a.p))

  return (
    <section>
      <h2>Depuis le début</h2>
      <dl className="chiffres">
        <Chiffre nom="Temps" valeur={duree(projets.reduce((s, p) => s + temps(p), 0))} />
        <Chiffre nom="Rangs" valeur={projets.reduce((s, p) => s + totalRangs(p), 0).toLocaleString('fr-FR')} />
        <Chiffre nom="Pelotes utilisées" valeur={totalPelotes(laines).toLocaleString('fr-FR')} />
        <Chiffre
          nom="Coût des pelotes"
          valeur={montant(coutTotal(laines))}
          note={sansPrix > 0 ? `${accorder(sansPrix, 'fil')} sans prix` : undefined}
        />
      </dl>
      <ul className="fiches">
        {tries.map(({ p, journal }) => {
          const allure = vitesse([journal])
          const infos = [
            duree(temps(p)),
            accorder(totalRangs(p), 'rang'),
            allure !== null && parHeure(allure),
            totalPelotes(p.laines) > 0 && ecrirePelotes(totalPelotes(p.laines)),
            coutTotal(p.laines) > 0 && montant(coutTotal(p.laines)),
          ].filter(Boolean)
          return (
            <li key={p.id}>
              <a href={`#/projet/${p.id}`}>{p.nom}</a>
              <span>
                {infos.map((info, i) => (
                  <Fragment key={i}>
                    {i > 0 && ' · '}
                    {info}
                  </Fragment>
                ))}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
