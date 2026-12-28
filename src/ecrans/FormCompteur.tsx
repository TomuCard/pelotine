import { useState, type FormEvent } from 'react'
import { fixerValeur, type Compteur, type Projet } from '../compteurs'
import { useSaisie } from '../saisie'
import { modifier } from '../stockage'
import { nombre, texte } from './champs'
import { Dialogue } from './Dialogue'

export function FormCompteur(props: { projet: Projet; compteur?: Compteur; fermer: () => void }) {
  useSaisie()
  const { projet, compteur, fermer } = props
  const [type, setType] = useState<Compteur['type']>(compteur?.type ?? 'libre')
  const [debut, setDebut] = useState(
    String(compteur?.type === 'lie' ? compteur.debut : Math.max(1, projet.rang)),
  )
  const libre = compteur?.type === 'libre' ? compteur : undefined

  async function valider(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const commun = {
      id: compteur?.id ?? crypto.randomUUID(),
      nom: texte(f, 'nom') || 'Compteur',
      repetition: nombre(f, 'repetition'),
    }
    const valeur = nombre(f, 'valeur') ?? 0
    const suivant: Compteur =
      type === 'lie'
        ? { ...commun, type, debut: Number(debut), fin: nombre(f, 'fin') }
        : { ...commun, type, valeur, remiseAZero: f.has('remiseAZero') }

    const reussi = await modifier(projet.id, (p) => {
      const existe = p.compteurs.some((c) => c.id === suivant.id)
      // La correction de la valeur passe par fixerValeur pour pouvoir être annulée.
      const base = suivant.type === 'libre' ? fixerValeur(p, suivant.id, suivant.valeur) : p
      return {
        ...base,
        compteurs: existe
          ? base.compteurs.map((c) => (c.id === suivant.id ? suivant : c))
          : [...base.compteurs, suivant],
      }
    })
    if (reussi) fermer()
  }

  async function supprimer() {
    const garder = (p: Projet) => ({
      ...p,
      compteurs: p.compteurs.filter((c) => c.id !== compteur!.id),
    })
    if (await modifier(projet.id, garder)) fermer()
  }

  return (
    <Dialogue titre={compteur ? 'Modifier le compteur' : 'Nouveau compteur'} fermer={fermer}>
      <form onSubmit={valider}>
        <label>
          Nom
          <input
            name="nom"
            required
            maxLength={40}
            defaultValue={compteur?.nom}
            placeholder="Torsade, augmentations…"
          />
        </label>
        <fieldset>
          <legend>Comment avance-t-il ?</legend>
          <label className="choix">
            <input
              type="radio"
              name="type"
              checked={type === 'libre'}
              onChange={() => setType('libre')}
            />
            À la main
          </label>
          <label className="choix">
            <input
              type="radio"
              name="type"
              checked={type === 'lie'}
              onChange={() => setType('lie')}
            />
            Tout seul, avec les rangs
          </label>
        </fieldset>
        {type === 'lie' ? (
          <div className="duo">
            <label>
              Du rang
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={99999}
                required
                value={debut}
                onChange={(e) => setDebut(e.target.value)}
              />
            </label>
            <label>
              Au rang <small>(facultatif)</small>
              <input
                name="fin"
                type="number"
                inputMode="numeric"
                min={Number(debut) || 1}
                max={99999}
                defaultValue={compteur?.type === 'lie' ? (compteur.fin ?? '') : ''}
              />
            </label>
          </div>
        ) : (
          <>
            <label>
              Valeur
              <input
                name="valeur"
                type="number"
                inputMode="numeric"
                min={0}
                max={99999}
                required
                defaultValue={libre?.valeur ?? 0}
              />
              {libre?.repetition && <small>Total, répétitions comprises.</small>}
            </label>
            <label className="choix">
              <input
                type="checkbox"
                name="remiseAZero"
                defaultChecked={libre?.remiseAZero ?? false}
              />
              Remettre à zéro à chaque nouveau rang
            </label>
          </>
        )}
        <label>
          Repart à 1 après <small>(facultatif)</small>
          <input
            name="repetition"
            type="number"
            inputMode="numeric"
            min={2}
            max={99999}
            defaultValue={compteur?.repetition ?? ''}
            placeholder="8"
          />
        </label>
        <button className="bouton">Enregistrer</button>
        <div className="actions">
          <button type="button" className="lien" onClick={fermer}>
            Annuler
          </button>
          {compteur && (
            <button type="button" className="lien danger" onClick={() => void supprimer()}>
              Supprimer ce compteur
            </button>
          )}
        </div>
      </form>
    </Dialogue>
  )
}
