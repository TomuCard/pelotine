import { useEffect, useRef, useState, type ReactNode } from 'react'
import { annuler, fixerRang, rappelsAuRang, type Projet } from '../compteurs'
import { listerParties, ouverte, partieFinie, pieceFinie, rangSuivant } from '../parties'
import { modifier, ouvrirPartie } from '../stockage'

/** Haut de la page d'un projet : parties, rang en cours et grande touche. */
export function Comptage(props: {
  projet: Projet
  corriger: () => void
  regler: () => void
  ajouter: () => void
  ouvrirPatron: () => void
}) {
  const { projet } = props
  const partie = ouverte(projet)
  const changer = (f: (p: Projet) => Projet) => void modifier(projet.id, f)
  const maintenant = rappelsAuRang(projet.rappels, projet.rang)
  const ensuite = rappelsAuRang(projet.rappels, projet.rang + 1)
  const finie = partieFinie(projet)

  return (
    <div className="comptage">
      <Onglets projet={projet} regler={props.regler} ajouter={props.ajouter} />
      <div className="commandes">
        <button
          type="button"
          aria-label="Rang précédent"
          disabled={projet.rang === 0}
          onClick={() => changer((p) => fixerRang(p, p.rang - 1))}
        >
          −1
        </button>
        <button type="button" onClick={props.ouvrirPatron}>
          <Icone d="M6 3h8l5 5v13H6zM14 3v5h5M9 13h7M9 17h7" />
          Patron
        </button>
        <button
          type="button"
          aria-label="Annuler la dernière action"
          disabled={projet.historique.length === 0}
          onClick={() => changer(annuler)}
        >
          <Icone d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />
          Annuler
        </button>
      </div>

      <section className="rang" aria-label="Rangs">
        <button
          type="button"
          className="valeur"
          onClick={props.corriger}
          aria-label={`Rang ${projet.rang}, corriger`}
        >
          <span className="intitule">
            {partie.pieces > 1 ? `Rangs · pièce ${partie.piece} sur ${partie.pieces}` : 'Rangs'}
            <Crayon />
          </span>
          <strong>{projet.rang}</strong>
          {partie.rangsParPiece !== null && <span className="objectif">sur {partie.rangsParPiece}</span>}
        </button>
        <p className="sr" aria-live="polite">
          Rang {projet.rang}
        </p>
        <DernierComptage date={projet.historique.at(-1)?.le} />
      </section>

      <div role="status">
        {maintenant.map((r) => (
          <p key={r.id} className="rappel">
            {r.texte}
          </p>
        ))}
        {pieceFinie(projet) && <Fin projet={projet} />}
      </div>
      {ensuite.length > 0 && !pieceFinie(projet) && (
        <p className="ensuite">Au prochain rang : {ensuite.map((r) => r.texte).join(', ')}</p>
      )}

      <button
        type="button"
        className="grande-touche"
        aria-label="Rang suivant"
        disabled={finie}
        onClick={() => changer((p) => rangSuivant(p))}
      >
        <strong>+1</strong>
        <span>{finie ? 'Partie terminée' : 'Touchez ici à chaque rang'}</span>
      </button>
    </div>
  )
}

function Onglets(props: { projet: Projet; regler: () => void; ajouter: () => void }) {
  const { projet } = props
  const partie = ouverte(projet)
  const actif = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    actif.current?.scrollIntoView?.({ block: 'nearest', inline: 'center' })
  }, [partie.id])
  return (
    <div className="onglets" role="group" aria-label="Parties">
      {listerParties(projet).map((x) => {
        const ouvert = x.id === partie.id
        const compte = x.pieces > 1 ? `${x.piece}/${x.pieces}` : ''
        const detail = [
          x.pieces > 1 && `pièce ${x.piece} sur ${x.pieces}`,
          partieFinie(projet, x) && 'terminée',
          ouvert && 'régler',
        ].filter(Boolean)
        return (
          <button
            key={x.id}
            ref={ouvert ? actif : undefined}
            type="button"
            aria-current={ouvert || undefined}
            aria-label={[x.nom, ...detail].join(', ')}
            onClick={() => (ouvert ? props.regler() : void ouvrirPartie(projet.id, x.id))}
          >
            {x.nom}
            {compte && <small>{compte}</small>}
            {partieFinie(projet, x) && <Icone d="M5 13l4 4L19 7" />}
            {ouvert && <Crayon />}
          </button>
        )
      })}
      <button type="button" className="ajouter" aria-label="Ajouter une partie" onClick={props.ajouter}>
        <Icone d="M12 5v14M5 12h14" />
        Partie
      </button>
    </div>
  )
}

/** Annonce la fin d'une pièce, puis propose les parties qui restent. */
function Fin({ projet }: { projet: Projet }) {
  const partie = ouverte(projet)
  const cle = `${partie.id} ${partie.piece}`
  const [cachee, setCachee] = useState<string | null>(null)
  if (cachee === cle) return null
  const finie = partieFinie(projet)
  const reste = finie ? projet.parties.filter((x) => !partieFinie(projet, x)) : []
  let suite: ReactNode = `Votre prochain rang commence la pièce ${partie.piece + 1}.`
  if (reste.length > 0) {
    suite = reste.map((x) => (
      <button key={x.id} type="button" className="lien" onClick={() => void ouvrirPartie(projet.id, x.id)}>
        Continuer avec {x.nom}
      </button>
    ))
  } else if (finie) {
    suite = projet.parties.length > 1 ? 'Toutes les parties sont faites.' : 'Tous les rangs sont faits.'
  }
  return (
    <div className="fin">
      <span className="coche">
        <Icone d="M5 13l4 4L19 7" />
      </span>
      <div>
        <strong>
          {finie ? `${partie.nom} : terminé` : `Pièce ${partie.piece} sur ${partie.pieces} terminée`}
        </strong>
        <div>{suite}</div>
      </div>
      <button type="button" className="fermer" aria-label="Masquer" onClick={() => setCachee(cle)}>
        <Icone d="M6 6l12 12M18 6L6 18" />
      </button>
    </div>
  )
}

const relatif = new Intl.RelativeTimeFormat('fr', { numeric: 'auto' })

function ilYA(ms: number) {
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 1) return "à l'instant"
  if (minutes < 60) return relatif.format(-minutes, 'minute')
  const heures = Math.floor(minutes / 60)
  return heures < 24 ? relatif.format(-heures, 'hour') : relatif.format(-Math.floor(heures / 24), 'day')
}

function DernierComptage({ date }: { date: number | undefined }) {
  const [maintenant, setMaintenant] = useState(Date.now)
  useEffect(() => {
    const minuterie = setInterval(() => setMaintenant(Date.now()), 30_000)
    return () => clearInterval(minuterie)
  }, [])
  return <p className="dernier">{date !== undefined && `Dernier comptage ${ilYA(maintenant - date)}`}</p>
}

const Icone = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
)
const Crayon = () => <Icone d="M4 20l1-5L16 4l4 4L9 19z" />
