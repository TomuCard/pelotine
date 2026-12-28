import { useState, type FormEvent } from 'react'
import {
  ajouter,
  annuler,
  fixerRang,
  lire,
  rappelsAuRang,
  type Compteur,
  type Projet,
  type Rappel,
} from '../compteurs'
import {
  garderEcranAllume,
  lireEcranAllume,
  peutGarderAllume,
  useEcranAllume,
} from '../ecranAllume'
import { cout, coutTotal, ecrirePelotes, euros, totalPelotes, type Laine } from '../laines'
import type { Patron } from '../patrons'
import { remplacerPar } from '../route'
import { useSaisie } from '../saisie'
import { copier, modifier, usePhoto } from '../stockage'
import { BoutonRetour } from './BoutonRetour'
import { nombre } from './champs'
import { BoutonTheme } from './BoutonTheme'
import { Dialogue } from './Dialogue'
import { FormCompteur } from './FormCompteur'
import { FormLaine } from './FormLaine'
import { FormPatron } from './FormPatron'
import { FormRappel } from './FormRappel'
import { LigneChrono } from './LigneChrono'

type Fenetre =
  | { type: 'rang' }
  | { type: 'compteur'; compteur?: Compteur }
  | { type: 'rappel'; rappel?: Rappel }
  | { type: 'laine'; laine?: Laine }
  | { type: 'patron'; patron?: Patron }
  | { type: 'rappels' }
  | { type: 'suppression' }

/** Au-delà, la liste est repliée : l'assistant peut en ajouter beaucoup. */
const RAPPELS_VISIBLES = 6

export function PageProjet(props: { projet: Projet; supprimer: (projet: Projet) => void }) {
  const { projet } = props
  const photo = usePhoto(projet)
  const [fenetre, setFenetre] = useState<Fenetre | null>(null)
  const [ecranAllume, setEcranAllume] = useState(lireEcranAllume)
  useEcranAllume(ecranAllume)

  const fermer = () => setFenetre(null)
  const changer = (f: (p: Projet) => Projet) => void modifier(projet.id, f)
  const maintenant = rappelsAuRang(projet.rappels, projet.rang)
  const ensuite = rappelsAuRang(projet.rappels, projet.rang + 1)

  const sansPrix = projet.laines.filter((l) => l.prix === null).length

  const listeRappels = (
    <ul className="rappels">
      {projet.rappels.map((r) => (
        <li key={r.id}>
          <button type="button" onClick={() => setFenetre({ type: 'rappel', rappel: r })}>
            <strong>{r.texte}</strong>
            <span>
              Rang {r.rang}
              {r.intervalle !== null &&
                (r.intervalle === 1
                  ? ', puis à chaque rang'
                  : `, puis tous les ${r.intervalle} rangs`)}
              {r.intervalle !== null && r.fin !== null && `, jusqu'au rang ${r.fin}`}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )

  return (
    <>
      <nav>
        <BoutonRetour />
        <div className="actions-nav">
          <BoutonTheme />
          <a href={`#/projet/${projet.id}/modifier`}>Modifier</a>
        </div>
      </nav>
      <main>
        <h1>{projet.nom}</h1>
        {projet.archive && <p className="discret">Ce projet est archivé.</p>}

        <section className="rang" aria-label="Rangs">
          <button
            type="button"
            className="valeur"
            onClick={() => setFenetre({ type: 'rang' })}
            aria-label={`Rang ${projet.rang}, corriger`}
          >
            <span>Rang</span>
            <strong>{projet.rang}</strong>
          </button>
          <p className="sr" aria-live="polite">
            Rang {projet.rang}
          </p>
          <div role="status">
            {maintenant.map((r) => (
              <p key={r.id} className="rappel">
                {r.texte}
              </p>
            ))}
          </div>
          {ensuite.length > 0 && (
            <p className="ensuite">Au prochain rang : {ensuite.map((r) => r.texte).join(', ')}</p>
          )}
          <div className="touches">
            <button
              type="button"
              className="moins"
              aria-label="Rang précédent"
              disabled={projet.rang === 0}
              onClick={() => changer((p) => fixerRang(p, p.rang - 1))}
            >
              −
            </button>
            <button
              type="button"
              className="plus"
              aria-label="Rang suivant"
              onClick={() => changer((p) => fixerRang(p, p.rang + 1))}
            >
              +
            </button>
          </div>
        </section>

        <LigneChrono projet={projet} />

        <section>
          <h2>Patrons</h2>
          <ul className="patrons">
            {projet.patrons.map((p) => (
              <li key={p.id}>
                <a href={`#/projet/${projet.id}/patron/${p.id}`}>
                  <strong>{p.nom}</strong>
                  <span>
                    {p.pages === 1 ? '1 page' : `${p.pages} pages`}
                    {p.note !== null && (
                      <span aria-label={`, note : ${p.note} sur 5`}> · {'★'.repeat(p.note)}</span>
                    )}
                  </span>
                  {p.avis && <span>{p.avis}</span>}
                </a>
                <button
                  type="button"
                  className="lien"
                  aria-label={`${p.nom} : modifier`}
                  onClick={() => setFenetre({ type: 'patron', patron: p })}
                >
                  Modifier
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="ajout" onClick={() => setFenetre({ type: 'patron' })}>
            Ajouter un patron
          </button>
        </section>

        <section>
          <h2>Compteurs</h2>
          <ul className="compteurs">
            {projet.compteurs.map((c) => (
              <LigneCompteur
                key={c.id}
                compteur={c}
                rang={projet.rang}
                ajouter={(pas) => changer((p) => ajouter(p, c.id, pas))}
                ouvrir={() => setFenetre({ type: 'compteur', compteur: c })}
              />
            ))}
          </ul>
          <button type="button" className="ajout" onClick={() => setFenetre({ type: 'compteur' })}>
            Ajouter un compteur
          </button>
          <a className="ajout" href={`#/projet/${projet.id}/assistant`}>
            Régler depuis un patron
          </a>
        </section>

        <section>
          <h2>Rappels</h2>
          {projet.rappels.length > RAPPELS_VISIBLES ? (
            <details>
              <summary>Voir les {projet.rappels.length} rappels</summary>
              {listeRappels}
              <button
                type="button"
                className="lien danger"
                onClick={() => setFenetre({ type: 'rappels' })}
              >
                Supprimer tous les rappels
              </button>
            </details>
          ) : (
            listeRappels
          )}
          <button type="button" className="ajout" onClick={() => setFenetre({ type: 'rappel' })}>
            Ajouter un rappel
          </button>
        </section>

        <section>
          <h2>Pelotes et coût</h2>
          <ul className="rappels">
            {projet.laines.map((l) => (
              <li key={l.id}>
                <button
                  type="button"
                  className="laine"
                  onClick={() => setFenetre({ type: 'laine', laine: l })}
                >
                  <strong>{l.nom}</strong>
                  <strong>{l.prix !== null && euros(cout(l)!)}</strong>
                  <span>
                    {ecrirePelotes(l.pelotes)}
                    {l.prix === null ? ' · prix à compléter' : ` à ${euros(l.prix)}`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {projet.laines.length > sansPrix && (
            <p className="total">
              <span>
                Coût du projet
                <small>
                  {ecrirePelotes(totalPelotes(projet.laines))}
                  {sansPrix > 0 && `, dont ${sansPrix === 1 ? '1 fil' : `${sansPrix} fils`} sans prix`}
                </small>
              </span>
              <strong>{euros(coutTotal(projet.laines))}</strong>
            </p>
          )}
          <button type="button" className="ajout" onClick={() => setFenetre({ type: 'laine' })}>
            Ajouter des pelotes
          </button>
        </section>

        {(photo || projet.fil || projet.outil || projet.notes) && (
          <section>
            <h2>Détails</h2>
            {photo && <img className="photo" src={photo} alt="Photo du projet" />}
            <dl>
              {projet.fil && (
                <>
                  <dt>Fil</dt>
                  <dd>{projet.fil}</dd>
                </>
              )}
              {projet.outil && (
                <>
                  <dt>Crochet ou aiguilles</dt>
                  <dd>{projet.outil}</dd>
                </>
              )}
              {projet.notes && (
                <>
                  <dt>Notes</dt>
                  <dd>{projet.notes}</dd>
                </>
              )}
            </dl>
          </section>
        )}

        <section className="gestion">
          {peutGarderAllume && (
            <label className="choix">
              <input
                type="checkbox"
                checked={ecranAllume}
                onChange={(e) => {
                  setEcranAllume(e.target.checked)
                  garderEcranAllume(e.target.checked)
                }}
              />
              Garder l'écran allumé sur cette page
            </label>
          )}
          <button
            type="button"
            className="lien"
            onClick={async () => {
              const copie = await copier(projet)
              if (copie) remplacerPar(`projet/${copie.id}`)
            }}
          >
            Dupliquer
          </button>
          <button
            type="button"
            className="lien"
            onClick={() => changer((p) => ({ ...p, archive: !p.archive }))}
          >
            {projet.archive ? 'Désarchiver' : 'Archiver'}
          </button>
          <button
            type="button"
            className="lien danger"
            onClick={() => setFenetre({ type: 'suppression' })}
          >
            Supprimer
          </button>
        </section>

        <section>
          <button
            type="button"
            className="lien"
            disabled={projet.historique.length === 0}
            onClick={() => changer(annuler)}
          >
            Annuler la dernière action
          </button>
        </section>
      </main>

      {fenetre?.type === 'rang' && <FormRang projet={projet} fermer={fermer} />}
      {fenetre?.type === 'compteur' && (
        <FormCompteur projet={projet} compteur={fenetre.compteur} fermer={fermer} />
      )}
      {fenetre?.type === 'rappel' && (
        <FormRappel projet={projet} rappel={fenetre.rappel} fermer={fermer} />
      )}
      {fenetre?.type === 'laine' && (
        <FormLaine projet={projet} laine={fenetre.laine} fermer={fermer} />
      )}
      {fenetre?.type === 'patron' && (
        <FormPatron projet={projet} patron={fenetre.patron} fermer={fermer} />
      )}
      {fenetre?.type === 'rappels' && (
        <Dialogue titre="Supprimer tous les rappels ?" fermer={fermer}>
          <p>Les {projet.rappels.length} rappels de ce projet seront supprimés.</p>
          <button
            type="button"
            className="bouton rouge"
            onClick={async () => {
              if (await modifier(projet.id, (p) => ({ ...p, rappels: [] }))) fermer()
            }}
          >
            Supprimer
          </button>
          <button type="button" className="lien" onClick={fermer}>
            Garder les rappels
          </button>
        </Dialogue>
      )}
      {fenetre?.type === 'suppression' && (
        <Dialogue titre={`Supprimer « ${projet.nom} » ?`} fermer={fermer}>
          <p>Ses compteurs, ses patrons et sa photo seront supprimés aussi.</p>
          <button
            type="button"
            className="bouton rouge"
            onClick={() => {
              fermer()
              props.supprimer(projet)
            }}
          >
            Supprimer
          </button>
          <button type="button" className="lien" onClick={fermer}>
            Garder le projet
          </button>
        </Dialogue>
      )}
    </>
  )
}

function LigneCompteur(props: {
  compteur: Compteur
  rang: number
  ajouter: (pas: 1 | -1) => void
  ouvrir: () => void
}) {
  const { compteur } = props
  const { etat, position, tour } = lire(compteur, props.rang)
  const details: string[] = []
  if (compteur.type === 'lie' && etat === 'avant') details.push(`Commence au rang ${compteur.debut}`)
  if (etat === 'fini') details.push('Terminé')
  if (tour !== null && etat !== 'avant') details.push(`Répétition ${tour}`)
  if (compteur.type === 'lie' && etat === 'en-cours') details.push('Suit les rangs')

  return (
    <li className={etat === 'en-cours' ? undefined : 'inactif'}>
      <button
        type="button"
        className="compteur-nom"
        onClick={props.ouvrir}
        aria-label={`${compteur.nom}, modifier`}
      >
        <strong>{compteur.nom}</strong>
        {details.length > 0 && <span>{details.join(' · ')}</span>}
      </button>
      {compteur.type === 'libre' && (
        <button
          type="button"
          className="moins"
          aria-label={`${compteur.nom} : enlever 1`}
          disabled={compteur.valeur === 0}
          onClick={() => props.ajouter(-1)}
        >
          −
        </button>
      )}
      <output aria-label={compteur.nom}>
        {position}
        {compteur.repetition !== null && <small>/{compteur.repetition}</small>}
      </output>
      {compteur.type === 'libre' && (
        <button
          type="button"
          className="plus"
          aria-label={`${compteur.nom} : ajouter 1`}
          onClick={() => props.ajouter(1)}
        >
          +
        </button>
      )}
    </li>
  )
}

function FormRang({ projet, fermer }: { projet: Projet; fermer: () => void }) {
  useSaisie()
  async function valider(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const rang = nombre(new FormData(e.currentTarget), 'rang') ?? 0
    if (await modifier(projet.id, (p) => fixerRang(p, rang))) fermer()
  }
  return (
    <Dialogue titre="Corriger le rang" fermer={fermer}>
      <form onSubmit={valider}>
        <label>
          Rang en cours
          <input
            name="rang"
            type="number"
            inputMode="numeric"
            min={0}
            max={99999}
            required
            defaultValue={projet.rang}
          />
        </label>
        <button className="bouton">Enregistrer</button>
        <button type="button" className="lien" onClick={fermer}>
          Annuler
        </button>
      </form>
    </Dialogue>
  )
}
