import { useState, type FormEvent } from 'react'
import type { Projet } from '../compteurs'
import {
  ajouterPartie,
  commencerPiece,
  corriger,
  deplacerPartie,
  ouverte,
  reglerPartie,
  retirerPartie,
  type Reglages,
} from '../parties'
import { useSaisie } from '../saisie'
import { modifier } from '../stockage'
import { nombre, texte } from './champs'
import { Dialogue } from './Dialogue'

const ENTIER = { type: 'number', inputMode: 'numeric', max: 99999 } as const

/** Réglages de la partie ouverte, ou d'une nouvelle. */
export function FormPartie(props: { projet: Projet; nouvelle: boolean; fermer: () => void }) {
  useSaisie()
  const { projet, nouvelle, fermer } = props
  const partie = ouverte(projet)
  const place = projet.parties.findIndex((x) => x.id === partie.id)
  const [pieces, setPieces] = useState(nouvelle ? '1' : String(partie.pieces))
  const [retrait, setRetrait] = useState(false)
  // Les pièces déjà commencées ne peuvent pas disparaître.
  const min = nouvelle ? 1 : partie.piece
  const actuel = Math.max(min, Number(pieces) || min)
  const changer = (f: (p: Projet) => Projet) => void modifier(projet.id, f)

  async function valider(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const reglages: Reglages = {
      nom: texte(f, 'nom') || 'Partie',
      pieces: nombre(f, 'pieces') ?? 1,
      rangsParPiece: nombre(f, 'rangsParPiece'),
    }
    const reussi = await modifier(projet.id, (p) =>
      nouvelle ? ajouterPartie(p, reglages) : reglerPartie(p, reglages),
    )
    if (reussi) fermer()
  }

  if (retrait) {
    return (
      <Dialogue titre={`Supprimer « ${partie.nom} » ?`} fermer={fermer}>
        <p>Son rang, ses compteurs et ses rappels seront supprimés. Les autres parties restent.</p>
        <button
          type="button"
          className="bouton rouge"
          onClick={async () => {
            if (await modifier(projet.id, retirerPartie)) fermer()
          }}
        >
          Supprimer
        </button>
        <button type="button" className="lien" onClick={() => setRetrait(false)}>
          Garder cette partie
        </button>
      </Dialogue>
    )
  }

  return (
    <Dialogue titre={nouvelle ? 'Nouvelle partie' : 'Régler la partie'} fermer={fermer}>
      <form onSubmit={valider}>
        <label>
          Nom
          <input
            name="nom"
            required
            maxLength={40}
            placeholder="Bleu, manche, dos…"
            defaultValue={nouvelle ? '' : partie.nom}
          />
        </label>
        <div>
          <label htmlFor="pieces">
            Pièces <small>(2 pour des manches ou des chaussettes)</small>
          </label>
          <div className="pas">
            <button
              type="button"
              aria-label="Une pièce de moins"
              disabled={actuel <= min}
              onClick={() => setPieces(String(actuel - 1))}
            >
              −
            </button>
            <input
              id="pieces"
              name="pieces"
              {...ENTIER}
              min={min}
              required
              value={pieces}
              onChange={(e) => setPieces(e.target.value)}
            />
            <button type="button" aria-label="Une pièce de plus" onClick={() => setPieces(String(actuel + 1))}>
              +
            </button>
          </div>
        </div>
        <label>
          Rangs par pièce <small>(facultatif)</small>
          <input
            name="rangsParPiece"
            {...ENTIER}
            min={1}
            placeholder="20"
            defaultValue={nouvelle ? '' : (partie.rangsParPiece ?? '')}
          />
          <small className="discret">
            Pelotine annonce la fin de chaque pièce, et le rang suivant repart à 1.
          </small>
        </label>
        <button className="bouton">{nouvelle ? 'Ajouter la partie' : 'Enregistrer'}</button>
        <button type="button" className="lien" onClick={fermer}>
          Annuler
        </button>
      </form>

      {!nouvelle && partie.piece < partie.pieces && (
        <section className="bloc">
          <p>
            Pièce {partie.piece} sur {partie.pieces} en cours, rang {projet.rang}.
          </p>
          <button type="button" className="ajout" onClick={() => changer((p) => commencerPiece(p))}>
            Commencer la pièce {partie.piece + 1}
          </button>
        </section>
      )}
      {!nouvelle && projet.parties.length > 1 && (
        <section className="bloc">
          <p>
            Partie {place + 1} sur {projet.parties.length}
          </p>
          <div className="duo">
            <button type="button" className="ajout" disabled={place === 0} onClick={() => changer((p) => deplacerPartie(p, -1))}>
              Avancer
            </button>
            <button
              type="button"
              className="ajout"
              disabled={place === projet.parties.length - 1}
              onClick={() => changer((p) => deplacerPartie(p, 1))}
            >
              Reculer
            </button>
          </div>
          <button type="button" className="lien danger" onClick={() => setRetrait(true)}>
            Supprimer cette partie
          </button>
        </section>
      )}
    </Dialogue>
  )
}

export function FormRang({ projet, fermer }: { projet: Projet; fermer: () => void }) {
  useSaisie()
  const { piece, pieces } = ouverte(projet)
  async function valider(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const suivant = (p: Projet) => corriger(p, nombre(f, 'rang') ?? 0, nombre(f, 'piece') ?? piece)
    if (await modifier(projet.id, suivant)) fermer()
  }
  return (
    <Dialogue titre="Corriger le rang" fermer={fermer}>
      <form onSubmit={valider}>
        <label>
          Rang en cours
          <input name="rang" {...ENTIER} min={0} required defaultValue={projet.rang} />
        </label>
        {pieces > 1 && (
          <label>
            Pièce en cours <small>(sur {pieces})</small>
            <input name="piece" {...ENTIER} min={1} max={pieces} required defaultValue={piece} />
          </label>
        )}
        <button className="bouton">Enregistrer</button>
        <button type="button" className="lien" onClick={fermer}>
          Annuler
        </button>
      </form>
    </Dialogue>
  )
}
