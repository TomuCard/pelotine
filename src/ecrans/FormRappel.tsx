import { useState, type FormEvent } from 'react'
import type { Projet, Rappel } from '../compteurs'
import { useSaisie } from '../saisie'
import { modifier } from '../stockage'
import { nombre, texte } from './champs'
import { Dialogue } from './Dialogue'

export function FormRappel(props: { projet: Projet; rappel?: Rappel; fermer: () => void }) {
  useSaisie()
  const { projet, rappel, fermer } = props
  const [rang, setRang] = useState(String(rappel?.rang ?? projet.rang + 1))
  const [intervalle, setIntervalle] = useState(String(rappel?.intervalle ?? ''))

  async function valider(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const suivant: Rappel = {
      id: rappel?.id ?? crypto.randomUUID(),
      texte: texte(f, 'texte') || 'Rappel',
      rang: nombre(f, 'rang') ?? 1,
      intervalle: nombre(f, 'intervalle'),
      fin: intervalle === '' ? null : nombre(f, 'fin'),
    }
    const reussi = await modifier(projet.id, (p) => ({
      ...p,
      rappels: [...p.rappels.filter((r) => r.id !== suivant.id), suivant].sort(
        (a, b) => a.rang - b.rang,
      ),
    }))
    if (reussi) fermer()
  }

  async function supprimer() {
    const garder = (p: Projet) => ({ ...p, rappels: p.rappels.filter((r) => r.id !== rappel!.id) })
    if (await modifier(projet.id, garder)) fermer()
  }

  return (
    <Dialogue titre={rappel ? 'Modifier le rappel' : 'Nouveau rappel'} fermer={fermer}>
      <form onSubmit={valider}>
        <label>
          À ne pas oublier
          <textarea
            name="texte"
            required
            rows={2}
            maxLength={300}
            defaultValue={rappel?.texte}
            placeholder="Changer de couleur"
          />
        </label>
        <div className="duo">
          <label>
            Au rang
            <input
              name="rang"
              type="number"
              inputMode="numeric"
              min={1}
              max={99999}
              required
              value={rang}
              onChange={(e) => setRang(e.target.value)}
            />
          </label>
          <label>
            Puis tous les… rangs <small>(facultatif)</small>
            <input
              name="intervalle"
              type="number"
              inputMode="numeric"
              min={1}
              max={99999}
              value={intervalle}
              onChange={(e) => setIntervalle(e.target.value)}
            />
          </label>
        </div>
        {intervalle !== '' && (
          <label>
            Jusqu'au rang <small>(facultatif)</small>
            <input
              name="fin"
              type="number"
              inputMode="numeric"
              min={Number(rang) || 1}
              max={99999}
              defaultValue={rappel?.fin ?? ''}
            />
          </label>
        )}
        <button className="bouton">Enregistrer</button>
        <div className="actions">
          <button type="button" className="lien" onClick={fermer}>
            Annuler
          </button>
          {rappel && (
            <button type="button" className="lien danger" onClick={() => void supprimer()}>
              Supprimer ce rappel
            </button>
          )}
        </div>
      </form>
    </Dialogue>
  )
}
