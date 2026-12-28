import { useState, type FormEvent } from 'react'
import { trouverFeuille } from '../feuilles'
import type { Patron, Signet } from '../patrons'
import { useSaisie } from '../saisie'
import { texte } from './champs'
import { Dialogue } from './Dialogue'

export function Signets(props: {
  patron: Patron
  aller: (signet: Signet) => void
  poser: (nom: string) => Promise<boolean>
  modifier: (id: string, nom: string | null) => Promise<boolean>
  fermer: () => void
}) {
  useSaisie()
  const { patron } = props
  const [choisi, setChoisi] = useState<Signet | null>(null)
  // Un signet posé sur une page retirée reste gardé, mais ne mène nulle part.
  const visibles = patron.signets
    .map((signet) => ({ signet, feuille: trouverFeuille(patron, signet.page, signet) }))
    .filter((s) => s.feuille >= 0)
    .sort((a, b) => a.feuille - b.feuille || a.signet.y - b.signet.y)

  async function valider(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const formulaire = e.currentTarget
    const nom = texte(new FormData(formulaire), 'nom')
    if (!nom) return
    if (choisi) {
      if (await props.modifier(choisi.id, nom)) setChoisi(null)
    } else if (await props.poser(nom)) props.fermer()
  }

  return (
    <Dialogue titre={choisi ? 'Modifier le signet' : 'Signets'} fermer={props.fermer}>
      {!choisi && (
        <ul className="signets">
          {visibles.map(({ signet, feuille }) => (
            <li key={signet.id}>
              <button type="button" onClick={() => props.aller(signet)}>
                <strong>{signet.nom}</strong>
                <span>Page {feuille + 1}</span>
              </button>
              <button
                type="button"
                className="lien"
                aria-label={`${signet.nom} : modifier`}
                onClick={() => setChoisi(signet)}
              >
                Modifier
              </button>
            </li>
          ))}
        </ul>
      )}
      <form key={choisi?.id ?? 'nouveau'} onSubmit={valider}>
        <label>
          {choisi ? 'Nom' : 'Nouveau signet à cet endroit'}
          <input
            name="nom"
            maxLength={60}
            required
            placeholder="Par exemple : début du col"
            defaultValue={choisi?.nom}
          />
        </label>
        <button className="bouton">{choisi ? 'Enregistrer' : 'Poser le signet'}</button>
        <div className="actions">
          <button
            type="button"
            className="lien"
            onClick={() => (choisi ? setChoisi(null) : props.fermer())}
          >
            {choisi ? 'Annuler' : 'Fermer'}
          </button>
          {choisi && (
            <button
              type="button"
              className="lien danger"
              onClick={async () => {
                if (await props.modifier(choisi.id, null)) setChoisi(null)
              }}
            >
              Supprimer ce signet
            </button>
          )}
        </div>
      </form>
    </Dialogue>
  )
}
