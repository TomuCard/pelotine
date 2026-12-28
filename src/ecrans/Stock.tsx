import { useState, type FormEvent } from 'react'
import { coutTotal, ecrirePelotes, euros, totalPelotes } from '../laines'
import { useSaisie } from '../saisie'
import { GENRES, visibles, type Article, type Genre } from '../stock'
import { enregistrerArticles, useStockage } from '../stockage'
import { centimes, DECIMAL, decimal, ecrireDecimal, ecrirePrix, texte } from './champs'
import { Dialogue } from './Dialogue'

export function Stock() {
  const { stock } = useStockage()
  const [fenetre, setFenetre] = useState<{ genre: Genre; article?: Article } | null>(null)
  const fils = visibles(stock, 'fil')
  const materiel = visibles(stock, 'materiel')
  const enLaines = fils.map((a) => ({ ...a, pelotes: a.quantite }))
  const valeur = coutTotal(enLaines)
  const ligne = (a: Article, details: string[]) => (
    <li key={a.id}>
      <button type="button" onClick={() => setFenetre({ genre: a.genre, article: a })}>
        <strong>{a.nom}</strong>
        <span>{details.join(' · ')}</span>
        {a.note && <span>{a.note}</span>}
      </button>
    </li>
  )

  return (
    <>
      <section>
        <h2>Fils</h2>
        <ul className="rappels">
          {fils.map((a) =>
            ligne(a, [
              a.quantite === 0 ? 'Épuisé' : ecrirePelotes(a.quantite),
              ...(a.prix === null ? [] : [`${euros(a.prix)} la pelote`]),
            ]),
          )}
        </ul>
        {fils.length > 0 && (
          <p className="total">
            <span>En stock{valeur > 0 && <small>Valeur : {euros(valeur)}</small>}</span>
            <strong>{ecrirePelotes(totalPelotes(enLaines))}</strong>
          </p>
        )}
        <button type="button" className="ajout" onClick={() => setFenetre({ genre: 'fil' })}>
          Ajouter un fil
        </button>
        <p className="discret">
          Dans un projet, « Ajouter des pelotes » permet de les prendre dans ce stock.
        </p>
      </section>
      <section>
        <h2>Matériel</h2>
        <ul className="rappels">
          {materiel.map((a) =>
            ligne(a, [
              `Quantité : ${ecrireDecimal(a.quantite)}`,
              ...(a.prix === null ? [] : [`${euros(a.prix)} pièce`]),
            ]),
          )}
        </ul>
        <button type="button" className="ajout" onClick={() => setFenetre({ genre: 'materiel' })}>
          Ajouter du matériel
        </button>
      </section>
      {fenetre && <FormArticle {...fenetre} fermer={() => setFenetre(null)} />}
    </>
  )
}

function FormArticle(props: { genre: Genre; article?: Article; fermer: () => void }) {
  useSaisie()
  const { genre, article, fermer } = props
  const fil = genre === 'fil'

  async function valider(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const suivant = {
      id: article?.id ?? crypto.randomUUID(),
      genre,
      nom: texte(f, 'nom') || GENRES[genre],
      quantite: decimal(f, 'quantite') ?? 0,
      prix: centimes(f, 'prix'),
      note: texte(f, 'note'),
      supprime: false,
    }
    if (await enregistrerArticles([suivant])) fermer()
  }

  async function supprimer() {
    if (await enregistrerArticles([{ ...article!, supprime: true }])) fermer()
  }

  return (
    <Dialogue
      titre={article ? `Modifier « ${article.nom} »` : fil ? 'Ajouter un fil' : 'Ajouter du matériel'}
      fermer={fermer}
    >
      <form onSubmit={valider}>
        <label>
          Nom
          <input
            name="nom"
            required
            maxLength={200}
            placeholder={fil ? 'Coton rose' : 'Crochet 4 mm'}
            defaultValue={article?.nom}
          />
        </label>
        <div className="duo">
          <label>
            {fil ? 'Pelotes en stock' : 'Quantité'}
            <input
              name="quantite"
              required
              {...DECIMAL}
              defaultValue={article ? ecrireDecimal(article.quantite) : '1'}
            />
          </label>
          <label>
            {fil ? "Prix d'une pelote (€)" : 'Prix (€)'} <small>(facultatif)</small>
            <input name="prix" {...DECIMAL} placeholder="4,95" defaultValue={ecrirePrix(article?.prix ?? null)} />
          </label>
        </div>
        <label>
          Note <small>(facultatif)</small>
          <input
            name="note"
            maxLength={300}
            placeholder={fil ? 'Bain 1204, 125 m, crochet 4 mm' : 'Dans la trousse bleue'}
            defaultValue={article?.note}
          />
        </label>
        <button className="bouton">Enregistrer</button>
        <div className="actions">
          <button type="button" className="lien" onClick={fermer}>
            Annuler
          </button>
          {article && (
            <button type="button" className="lien danger" onClick={() => void supprimer()}>
              Supprimer du stock
            </button>
          )}
        </div>
      </form>
    </Dialogue>
  )
}
