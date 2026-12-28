import { useRef, useState, type FormEvent } from 'react'
import type { Projet } from '../compteurs'
import { ecrirePelotes, type Laine } from '../laines'
import { useSaisie } from '../saisie'
import { visibles } from '../stock'
import { modifier, retirerDuStock, useStockage } from '../stockage'
import { centimes, DECIMAL, decimal, ecrireDecimal, ecrirePrix, texte } from './champs'
import { Dialogue } from './Dialogue'

export function FormLaine(props: { projet: Projet; laine?: Laine; fermer: () => void }) {
  useSaisie()
  const { projet, laine, fermer } = props
  const { stock } = useStockage()
  const fils = visibles(stock, 'fil').filter((a) => a.quantite > 0)
  const [source, setSource] = useState('')
  const pris = fils.find((a) => a.id === source)
  const champNom = useRef<HTMLInputElement>(null)
  const champPrix = useRef<HTMLInputElement>(null)

  function choisir(id: string) {
    setSource(id)
    const article = fils.find((a) => a.id === id)
    if (!article) return
    champNom.current!.value = article.nom
    champPrix.current!.value = ecrirePrix(article.prix)
  }

  async function valider(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const suivante: Laine = {
      id: laine?.id ?? crypto.randomUUID(),
      nom: texte(f, 'nom') || 'Fil',
      pelotes: decimal(f, 'pelotes') ?? 0,
      prix: centimes(f, 'prix'),
    }
    const reussi = await modifier(projet.id, (p) => ({
      ...p,
      laines: p.laines.some((l) => l.id === suivante.id)
        ? p.laines.map((l) => (l.id === suivante.id ? suivante : l))
        : [...p.laines, suivante],
    }))
    if (!reussi) return
    if (pris) await retirerDuStock(pris.id, suivante.pelotes)
    fermer()
  }

  async function supprimer() {
    const garder = (p: Projet) => ({ ...p, laines: p.laines.filter((l) => l.id !== laine!.id) })
    if (await modifier(projet.id, garder)) fermer()
  }

  return (
    <Dialogue titre={laine ? 'Modifier les pelotes' : 'Ajouter des pelotes'} fermer={fermer}>
      <form onSubmit={valider}>
        {!laine && fils.length > 0 && (
          <label>
            Prendre dans le stock
            <select value={source} onChange={(e) => choisir(e.target.value)}>
              <option value="">Non</option>
              {fils.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nom} ({ecrirePelotes(a.quantite)})
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Fil
          <input
            ref={champNom}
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
              defaultValue={laine ? ecrireDecimal(laine.pelotes) : '1'}
            />
          </label>
          <label>
            Prix d'une pelote (€) <small>(facultatif)</small>
            <input
              ref={champPrix}
              name="prix"
              {...DECIMAL}
              placeholder="4,95"
              defaultValue={ecrirePrix(laine?.prix ?? null)}
            />
          </label>
        </div>
        {pris && (
          <p className="discret">
            Ces pelotes seront retirées du stock. Si vous changez leur nombre plus tard, corrigez
            aussi le stock.
          </p>
        )}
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
