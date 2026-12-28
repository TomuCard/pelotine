import { useState, type FormEvent } from 'react'
import { nouvelleCreation, visibles, type Creation } from '../creations'
import { allerVers } from '../route'
import { useSaisie } from '../saisie'
import { enregistrerCreations, useStockage } from '../stockage'
import { BoutonRetour } from './BoutonRetour'
import { texte } from './champs'
import { Dialogue } from './Dialogue'

const compter = (n: number, un: string) => (n === 0 ? [] : [n === 1 ? `1 ${un}` : `${n} ${un}s`])

function contenu({ blocs }: Creation) {
  const n = (...types: string[]) => blocs.filter((b) => types.includes(b.type)).length
  const parties = [
    ...compter(n('texte'), 'texte'),
    ...compter(n('grille'), 'grille'),
    ...compter(n('image'), 'photo'),
    ...compter(n('video'), 'vidéo'),
  ]
  return parties.join(' · ') || 'Vide pour le moment'
}

export function Creations() {
  const creations = visibles(useStockage().creations)
  const [nouveau, setNouveau] = useState(false)
  return (
    <>
      <nav>
        <BoutonRetour />
      </nav>
      <main>
        <h1>Mes patrons et grilles</h1>
        <p>
          Écrivez vos propres patrons, ou transformez une image en grille. Vous pourrez ensuite les
          suivre dans un projet ou les partager en PDF.
        </p>
        <ul className="patrons">
          {creations.map((c) => (
            <li key={c.id}>
              <a href={`#/creations/${c.id}`}>
                <strong>{c.nom}</strong>
                <span>{contenu(c)}</span>
              </a>
            </li>
          ))}
        </ul>
        <button type="button" className="bouton" onClick={() => setNouveau(true)}>
          Écrire un patron
        </button>
        <a className="ajout" href="#/creations/grille">
          Transformer une image en grille
        </a>
      </main>
      {nouveau && <FormNom fermer={() => setNouveau(false)} />}
    </>
  )
}

function FormNom({ fermer }: { fermer: () => void }) {
  useSaisie()
  async function valider(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const creation = nouvelleCreation(texte(new FormData(e.currentTarget), 'nom') || 'Patron')
    if (await enregistrerCreations([{ creation, images: {} }])) {
      allerVers(`creations/${creation.id}`)
    }
  }
  return (
    <Dialogue titre="Écrire un patron" fermer={fermer}>
      <form onSubmit={valider}>
        <label>
          Nom
          <input name="nom" required maxLength={80} placeholder="Ours en coton" />
        </label>
        <button className="bouton">Créer le patron</button>
        <button type="button" className="lien" onClick={fermer}>
          Annuler
        </button>
      </form>
    </Dialogue>
  )
}
