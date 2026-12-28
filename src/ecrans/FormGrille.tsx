import { useState, type FormEvent } from 'react'
import { CASES_MAX, COINS, type Coin, type Grille } from '../grilles'
import { useSaisie } from '../saisie'
import { nombre, texte } from './champs'
import { Dialogue } from './Dialogue'

export type ReglagesGrille = Pick<
  Grille,
  'colonnes' | 'rangs' | 'mode' | 'coin' | 'allerRetour' | 'debut'
>

export function FormGrille(props: {
  grille?: Grille
  rangProjet: number
  valider: (reglages: ReglagesGrille) => Promise<boolean>
  replacer: () => void
  supprimer: () => Promise<boolean>
  fermer: () => void
}) {
  useSaisie()
  const { grille, fermer } = props
  const [mode, setMode] = useState(grille?.mode ?? 'rangs')
  const [suit, setSuit] = useState(grille ? grille.debut !== null : true)

  async function valider(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const reussi = await props.valider({
      colonnes: nombre(f, 'colonnes')!,
      rangs: nombre(f, 'rangs')!,
      mode,
      coin: texte(f, 'coin') as Coin,
      allerRetour: mode === 'c2c' || f.get('allerRetour') === 'on',
      debut: suit ? (nombre(f, 'debut') ?? 1) : null,
    })
    if (reussi) fermer()
  }

  return (
    <Dialogue titre={grille ? 'Régler la grille' : 'Suivre une grille'} fermer={fermer}>
      <form onSubmit={valider}>
        <div className="duo">
          <label>
            Cases en largeur
            <input name="colonnes" type="number" inputMode="numeric" min={1} max={CASES_MAX} required defaultValue={grille?.colonnes} />
          </label>
          <label>
            Cases en hauteur
            <input name="rangs" type="number" inputMode="numeric" min={1} max={CASES_MAX} required defaultValue={grille?.rangs} />
          </label>
        </div>
        <fieldset>
          <legend>Sens du travail</legend>
          <label className="choix">
            <input type="radio" name="mode" checked={mode === 'rangs'} onChange={() => setMode('rangs')} />
            Rang par rang
          </label>
          <label className="choix">
            <input type="radio" name="mode" checked={mode === 'c2c'} onChange={() => setMode('c2c')} />
            C2C, en diagonale de coin à coin
          </label>
        </fieldset>
        <label>
          Le premier rang commence
          <select name="coin" defaultValue={grille?.coin ?? 'bas-droite'}>
            {Object.entries(COINS).map(([coin, nom]) => (
              <option key={coin} value={coin}>
                {nom}
              </option>
            ))}
          </select>
        </label>
        {mode === 'rangs' && (
          <label className="choix">
            <input type="checkbox" name="allerRetour" defaultChecked={grille?.allerRetour ?? true} />
            Aller-retour (à décocher si vous travaillez en rond)
          </label>
        )}
        <label className="choix">
          <input type="checkbox" checked={suit} onChange={(e) => setSuit(e.target.checked)} />
          Suivre le compteur de rangs du projet
        </label>
        {suit && (
          <label>
            La grille commence au rang
            <input
              name="debut"
              type="number"
              inputMode="numeric"
              min={1}
              max={99999}
              required
              defaultValue={grille?.debut ?? Math.max(1, props.rangProjet)}
            />
          </label>
        )}
        <button className="bouton">{grille ? 'Enregistrer' : 'Placer la grille'}</button>
        <div className="actions">
          <button type="button" className="lien" onClick={fermer}>
            Annuler
          </button>
          {grille && (
            <>
              <button type="button" className="lien" onClick={props.replacer}>
                Replacer le cadre
              </button>
              <button
                type="button"
                className="lien danger"
                onClick={async () => {
                  if (await props.supprimer()) fermer()
                }}
              >
                Supprimer la grille
              </button>
            </>
          )}
        </div>
      </form>
    </Dialogue>
  )
}
