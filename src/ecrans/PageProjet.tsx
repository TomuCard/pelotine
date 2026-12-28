import { useRef, useState } from 'react'
import {
  ajouter,
  lire,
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
import { coutTotal, ecrirePelotes, totalPelotes, type Laine } from '../laines'
import type { Patron } from '../patrons'
import { deduireParties, ouverte, transformer } from '../parties'
import { allerVers, remplacerPar } from '../route'
import { copier, modifier, usePhoto } from '../stockage'
import { BoutonRetour } from './BoutonRetour'
import { BoutonTheme } from './BoutonTheme'
import { Comptage } from './Comptage'
import { Dialogue } from './Dialogue'
import { FormCompteur } from './FormCompteur'
import { FormLaine } from './FormLaine'
import { FormPartie, FormRang } from './FormPartie'
import { FormPatron } from './FormPatron'
import { FormRappel } from './FormRappel'
import { LigneChrono } from './LigneChrono'
import { Montant } from './Montant'

type Fenetre =
  | { type: 'rang' }
  | { type: 'partie' }
  | { type: 'nouvelle' }
  | { type: 'transformer' }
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
  const [coutVisible, setCoutVisible] = useState(false)
  const [fenetre, setFenetre] = useState<Fenetre | null>(null)
  const [ecranAllume, setEcranAllume] = useState(lireEcranAllume)
  useEcranAllume(ecranAllume)

  const fermer = () => setFenetre(null)
  const changer = (f: (p: Projet) => Projet) => void modifier(projet.id, f)
  const patrons = useRef<HTMLElement>(null)
  const deduites = deduireParties(projet)
  const deLaPartie = projet.parties.length > 1 ? ` · ${ouverte(projet).nom}` : ''

  function ouvrirPatron() {
    if (projet.patrons.length === 0) setFenetre({ type: 'patron' })
    else if (projet.patrons.length === 1) allerVers(`projet/${projet.id}/patron/${projet.patrons[0].id}`)
    else patrons.current?.scrollIntoView({ behavior: 'smooth' })
  }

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
    <div className="page-projet">
      <nav>
        <BoutonRetour />
        <h1>
          <a href={`#/projet/${projet.id}/modifier`} aria-label={`${projet.nom}, modifier le projet`}>
            <span>{projet.nom}</span>
            <small>{projet.archive ? 'Archivé' : projet.outil || 'Modifier'}</small>
          </a>
        </h1>
        <BoutonTheme />
      </nav>
      <main>
        <Comptage
          projet={projet}
          corriger={() => setFenetre({ type: 'rang' })}
          regler={() => setFenetre({ type: 'partie' })}
          ajouter={() => setFenetre({ type: 'nouvelle' })}
          ouvrirPatron={ouvrirPatron}
        />

        {deduites && (
          <div className="info espace">
            <p>
              {deduites.map((x) => x.nom).join(' et ')} peuvent devenir des parties, chacune avec son
              propre rang.
            </p>
            <button type="button" className="lien" onClick={() => setFenetre({ type: 'transformer' })}>
              Voir le changement
            </button>
          </div>
        )}
        <LigneChrono projet={projet} />

        <section ref={patrons}>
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
          <h2>Compteurs{deLaPartie}</h2>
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
          <h2>Rappels{deLaPartie}</h2>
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
                  onClick={() => setFenetre({ type: 'laine', laine: l })}
                >
                  <strong>{l.nom}</strong>
                  <span>
                    {ecrirePelotes(l.pelotes)}
                    {l.prix === null && ' · prix à compléter'}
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
              <Montant
                centimes={coutTotal(projet.laines)}
                visible={coutVisible}
                basculer={() => setCoutVisible(!coutVisible)}
              />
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
      </main>

      {fenetre?.type === 'rang' && <FormRang projet={projet} fermer={fermer} />}
      {(fenetre?.type === 'partie' || fenetre?.type === 'nouvelle') && (
        <FormPartie projet={projet} nouvelle={fenetre.type === 'nouvelle'} fermer={fermer} />
      )}
      {fenetre?.type === 'transformer' && deduites && (
        <Dialogue titre="Passer aux parties ?" fermer={fermer}>
          <ul>
            {deduites.map((x) => (
              <li key={x.id}>
                <strong>{x.nom}</strong> : pièce {x.piece} sur {x.pieces}, rang {x.suivi!.rang} sur{' '}
                {x.rangsParPiece}
              </li>
            ))}
          </ul>
          <p className="espace">
            Ces parties remplacent les compteurs du même nom. Le nombre de pièces se corrige ensuite.
          </p>
          <button
            type="button"
            className="bouton"
            onClick={async () => {
              if (await modifier(projet.id, transformer)) fermer()
            }}
          >
            Créer ces parties
          </button>
          <button type="button" className="lien" onClick={fermer}>
            Garder les compteurs
          </button>
        </Dialogue>
      )}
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
          <p>Les {projet.rappels.length} rappels{deLaPartie && ` de « ${ouverte(projet).nom} »`} seront
            supprimés.</p>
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
    </div>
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
