import { useState, type FormEvent } from 'react'
import type { Projet } from '../compteurs'
import { listerDossiers, type Filtre } from '../dossiers'
import { useSaisie } from '../saisie'
import { modifier } from '../stockage'
import { texte } from './champs'
import { Dialogue } from './Dialogue'

const NOUVEAU = '\n'

/** Choix du dossier dans la fiche d'un projet. */
export function ChoixDossier({ projets, depart }: { projets: Projet[]; depart: string }) {
  const dossiers = listerDossiers(projets)
  const [choix, setChoix] = useState(depart)
  return (
    <>
      <label>
        Dossier <small>(facultatif)</small>
        <select
          name={choix === NOUVEAU ? undefined : 'dossier'}
          value={choix}
          onChange={(e) => setChoix(e.target.value)}
        >
          <option value="">Aucun</option>
          {dossiers.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
          <option value={NOUVEAU}>Nouveau dossier…</option>
        </select>
      </label>
      {choix === NOUVEAU && (
        <label>
          Nom du nouveau dossier
          <input name="dossier" maxLength={40} autoFocus />
        </label>
      )}
    </>
  )
}

/** Recherche et dossiers, au-dessus de la liste des projets. */
export function Filtres(props: {
  projets: Projet[]
  filtre: Filtre
  changer: (filtre: Filtre) => void
}) {
  const { projets, filtre, changer } = props
  const [renomme, setRenomme] = useState(false)
  const dossiers = listerDossiers(projets)
  const choix = [
    { nom: 'Tous', dossier: null },
    ...dossiers.map((d) => ({ nom: d, dossier: d })),
    ...(projets.some((p) => !p.dossier) ? [{ nom: 'Sans dossier', dossier: '' }] : []),
  ]
  return (
    <div role="search">
      <input
        type="search"
        aria-label="Chercher un projet"
        placeholder="Chercher un projet"
        value={filtre.recherche}
        onChange={(e) => changer({ ...filtre, recherche: e.target.value })}
      />
      {dossiers.length > 0 && (
        <div className="filtres" role="group" aria-label="Dossiers">
          {choix.map((c) => (
            <button
              key={c.dossier ?? NOUVEAU}
              type="button"
              aria-pressed={filtre.dossier === c.dossier}
              onClick={() => changer({ ...filtre, dossier: c.dossier })}
            >
              {c.nom}
            </button>
          ))}
        </div>
      )}
      {filtre.dossier && (
        <button type="button" className="lien" onClick={() => setRenomme(true)}>
          Renommer ce dossier
        </button>
      )}
      {renomme && filtre.dossier && (
        <Renommer
          dossier={filtre.dossier}
          projets={projets}
          fini={(dossier) => changer({ ...filtre, dossier })}
          fermer={() => setRenomme(false)}
        />
      )}
    </div>
  )
}

function Renommer(props: {
  dossier: string
  projets: Projet[]
  fini: (dossier: string | null) => void
  fermer: () => void
}) {
  useSaisie()
  const { dossier, fermer } = props
  async function changer(nom: string) {
    for (const p of props.projets.filter((x) => x.dossier === dossier)) {
      if (!(await modifier(p.id, (x) => ({ ...x, dossier: nom })))) return
    }
    fermer()
    props.fini(nom || null)
  }
  return (
    <Dialogue titre="Renommer le dossier" fermer={fermer}>
      <form
        onSubmit={(e: FormEvent<HTMLFormElement>) => {
          e.preventDefault()
          const nom = texte(new FormData(e.currentTarget), 'nom')
          if (nom) void changer(nom)
        }}
      >
        <label>
          Nom
          <input name="nom" maxLength={40} required defaultValue={dossier} />
        </label>
        <button className="bouton">Enregistrer</button>
        <div className="actions">
          <button type="button" className="lien" onClick={fermer}>
            Annuler
          </button>
          <button type="button" className="lien" onClick={() => void changer('')}>
            Défaire le dossier, en gardant ses projets
          </button>
        </div>
      </form>
    </Dialogue>
  )
}
