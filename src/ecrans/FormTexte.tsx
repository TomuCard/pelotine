import { useState, type FormEvent } from 'react'
import { ENCRES, TAILLES, type Encre } from '../annotations'
import { useSaisie } from '../saisie'
import { texte } from './champs'
import { Dialogue } from './Dialogue'

export interface SaisieTexte {
  texte: string
  encre: Encre
  taille: keyof typeof TAILLES
}

export function FormTexte(props: {
  depart: SaisieTexte
  nouveau: boolean
  valider: (saisie: SaisieTexte) => Promise<boolean>
  supprimer: () => Promise<boolean>
  fermer: () => void
}) {
  useSaisie()
  const { depart, fermer } = props
  const [encre, setEncre] = useState(depart.encre)

  async function valider(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const saisie = {
      texte: texte(f, 'texte'),
      encre,
      taille: texte(f, 'taille') as SaisieTexte['taille'],
    }
    if (saisie.texte && (await props.valider(saisie))) fermer()
  }

  return (
    <Dialogue titre={props.nouveau ? 'Écrire sur le patron' : 'Modifier le texte'} fermer={fermer}>
      <form onSubmit={valider}>
        <label>
          Texte
          <textarea name="texte" rows={3} maxLength={500} required defaultValue={depart.texte} />
        </label>
        <Encres encre={encre} choisir={setEncre} />
        <fieldset>
          <legend>Taille</legend>
          <div className="choix-ligne">
            {Object.keys(TAILLES).map((t) => (
              <label key={t} className="choix">
                <input type="radio" name="taille" value={t} defaultChecked={t === depart.taille} />
                {t[0].toUpperCase() + t.slice(1)}
              </label>
            ))}
          </div>
        </fieldset>
        <button className="bouton">{props.nouveau ? 'Ajouter' : 'Enregistrer'}</button>
        <div className="actions">
          <button type="button" className="lien" onClick={fermer}>
            Annuler
          </button>
          {!props.nouveau && (
            <button
              type="button"
              className="lien danger"
              onClick={async () => {
                if (await props.supprimer()) fermer()
              }}
            >
              Supprimer ce texte
            </button>
          )}
        </div>
      </form>
    </Dialogue>
  )
}

export function Encres(props: { encre: Encre | null; choisir: (encre: Encre) => void }) {
  return (
    <div className="encres" role="group" aria-label="Couleur">
      {(Object.keys(ENCRES) as Encre[]).map((c) => (
        <button
          key={c}
          type="button"
          className="pastille"
          aria-label={`Couleur ${c}`}
          aria-pressed={c === props.encre}
          style={{ background: ENCRES[c] }}
          onClick={() => props.choisir(c)}
        />
      ))}
    </div>
  )
}
