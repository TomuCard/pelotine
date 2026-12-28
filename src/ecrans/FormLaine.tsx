import type { FormEvent } from 'react'
import type { Projet } from '../compteurs'
import type { Laine } from '../laines'
import { useSaisie } from '../saisie'
import { modifier } from '../stockage'
import { decimal, texte } from './champs'
import { Dialogue } from './Dialogue'

/** Un champ texte, car un champ nombre refuse la virgule sur certains téléphones. */
const DECIMAL = {
  inputMode: 'decimal',
  pattern: '\\s*[0-9]{1,4}([.,][0-9]{1,2})?\\s*',
  title: 'Un nombre, avec deux chiffres au plus après la virgule',
  autoComplete: 'off',
} as const
const ecrire = (n: number) => String(n).replace('.', ',')

export function FormLaine(props: { projet: Projet; laine?: Laine; fermer: () => void }) {
  useSaisie()
  const { projet, laine, fermer } = props
  const prix = laine?.prix ?? null

  async function valider(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const prixSaisi = decimal(f, 'prix')
    const suivante: Laine = {
      id: laine?.id ?? crypto.randomUUID(),
      nom: texte(f, 'nom') || 'Fil',
      pelotes: decimal(f, 'pelotes') ?? 0,
      prix: prixSaisi === null ? null : Math.round(prixSaisi * 100),
    }
    const reussi = await modifier(projet.id, (p) => ({
      ...p,
      laines: p.laines.some((l) => l.id === suivante.id)
        ? p.laines.map((l) => (l.id === suivante.id ? suivante : l))
        : [...p.laines, suivante],
    }))
    if (reussi) fermer()
  }

  async function supprimer() {
    const garder = (p: Projet) => ({ ...p, laines: p.laines.filter((l) => l.id !== laine!.id) })
    if (await modifier(projet.id, garder)) fermer()
  }

  return (
    <Dialogue titre={laine ? 'Modifier les pelotes' : 'Ajouter des pelotes'} fermer={fermer}>
      <form onSubmit={valider}>
        <label>
          Fil
          <input
            name="nom"
            required
            maxLength={200}
            placeholder="Coton rose"
            defaultValue={laine?.nom ?? (projet.laines.length === 0 ? projet.fil : '')}
          />
        </label>
        <div className="duo">
          <label>
            Pelotes utilisées
            <input
              name="pelotes"
              required
              {...DECIMAL}
              defaultValue={laine ? ecrire(laine.pelotes) : '1'}
            />
          </label>
          <label>
            Prix d'une pelote (€) <small>(facultatif)</small>
            <input
              name="prix"
              {...DECIMAL}
              placeholder="4,95"
              defaultValue={prix === null ? '' : (prix / 100).toFixed(2).replace('.', ',')}
            />
          </label>
        </div>
        <button className="bouton">Enregistrer</button>
        <div className="actions">
          <button type="button" className="lien" onClick={fermer}>
            Annuler
          </button>
          {laine && (
            <button type="button" className="lien danger" onClick={() => void supprimer()}>
              Supprimer ces pelotes
            </button>
          )}
        </div>
      </form>
    </Dialogue>
  )
}
