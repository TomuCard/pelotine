import { useState, type FormEvent } from 'react'
import type { Projet } from '../compteurs'
import { ErreurImport, importer } from '../importer'
import type { Patron } from '../patrons'
import { useSaisie } from '../saisie'
import { modifier } from '../stockage'
import { oublierVue } from '../vue'
import { texte } from './champs'
import { Dialogue } from './Dialogue'

export function FormPatron(props: { projet: Projet; patron?: Patron; fermer: () => void }) {
  useSaisie()
  const { projet, patron, fermer } = props
  const [nom, setNom] = useState(patron?.nom ?? '')
  const [nomChoisi, setNomChoisi] = useState(false)
  const [note, setNote] = useState(patron?.note ?? null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [occupe, setOccupe] = useState(false)

  async function valider(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const choisi = texte(f, 'nom') || 'Patron'
    setOccupe(true)
    setErreur(null)
    try {
      let reussi: boolean
      if (patron) {
        reussi = await modifier(projet.id, (p) => ({
          ...p,
          patrons: p.patrons.map((x) => (x.id === patron.id ? { ...x, nom: choisi, note, avis: texte(f, 'avis') } : x)),
        }))
      } else {
        const fichiers = f.getAll('fichiers').filter((x) => x instanceof File && x.size > 0)
        const { patron: nouveau, pages } = await importer(fichiers as File[], choisi)
        reussi = await modifier(
          projet.id,
          (p) => ({ ...p, patrons: [...p.patrons, nouveau] }),
          { patrons: { [nouveau.id]: pages } },
        )
      }
      if (reussi) fermer()
    } catch (e) {
      setErreur(e instanceof ErreurImport ? e.message : "Ce patron n'a pas pu être importé.")
    }
    setOccupe(false)
  }

  async function supprimer() {
    const { id } = patron!
    const reussi = await modifier(
      projet.id,
      (p) => ({ ...p, patrons: p.patrons.filter((x) => x.id !== id) }),
      { patrons: { [id]: null } },
    )
    if (!reussi) return
    oublierVue(id)
    fermer()
  }

  return (
    <Dialogue titre={patron ? 'Modifier le patron' : 'Ajouter un patron'} fermer={fermer}>
      <form onSubmit={valider}>
        {!patron && (
          <label>
            Un PDF, ou une ou plusieurs photos
            <input
              name="fichiers"
              type="file"
              accept="application/pdf,.pdf,image/*"
              multiple
              required
              onChange={(e) => {
                const premier = e.target.files?.[0]
                setErreur(null)
                if (premier && !nomChoisi) setNom(premier.name.replace(/\.[^.]+$/, '').slice(0, 80))
              }}
            />
          </label>
        )}
        <label>
          Nom
          <input
            name="nom"
            maxLength={80}
            value={nom}
            onChange={(e) => {
              setNom(e.target.value)
              setNomChoisi(e.target.value !== '')
            }}
          />
        </label>
        {patron && (
          <>
            <fieldset>
              <legend>Votre note</legend>
              <div className="etoiles">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-label={n === 1 ? '1 étoile' : `${n} étoiles`}
                    aria-pressed={note === n}
                    // Toucher la même étoile enlève la note.
                    onClick={() => setNote(note === n ? null : n)}
                  >
                    {note !== null && n <= note ? '★' : '☆'}
                  </button>
                ))}
              </div>
            </fieldset>
            <label>
              Votre avis <small>(facultatif)</small>
              <textarea name="avis" rows={3} maxLength={1000} defaultValue={patron.avis} />
            </label>
          </>
        )}
        {erreur && (
          <p role="alert" className="danger">
            {erreur}
          </p>
        )}
        <button className="bouton" disabled={occupe}>
          {patron ? 'Enregistrer' : occupe ? 'Import en cours…' : 'Ajouter'}
        </button>
        <div className="actions">
          <button type="button" className="lien" onClick={fermer}>
            Annuler
          </button>
          {patron && (
            <button type="button" className="lien danger" onClick={() => void supprimer()}>
              Supprimer ce patron
            </button>
          )}
        </div>
      </form>
    </Dialogue>
  )
}
