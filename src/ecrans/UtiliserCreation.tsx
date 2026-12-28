import { useEffect, useState, type FormEvent } from 'react'
import { nouveauProjet } from '../compteurs'
import type { Creation } from '../creations'
import { allerVers } from '../route'
import { useSaisie } from '../saisie'
import { enregistrer, modifier, useStockage } from '../stockage'
import { enPatron, fabriquerPdf, SENS, telecharger, type Sens } from '../utiliser'
import { texte } from './champs'
import { Dialogue } from './Dialogue'

const ECHEC = "Le PDF n'a pas pu être créé. Rouvrez l'app avec du réseau, puis réessayez."

export function FormUtiliser({ creation, fermer }: { creation: Creation; fermer: () => void }) {
  useSaisie()
  const projets = (useStockage().projets ?? [])
    .filter((p) => !p.archive)
    .sort((a, b) => b.modifieLe - a.modifieLe)
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const avecGrille = creation.blocs.some((b) => b.type === 'grille')

  async function valider(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const sens = (texte(f, 'sens') || 'allerRetour') as Sens
    const choisi = projets.find((p) => p.id === texte(f, 'projet'))
    setOccupe(true)
    setErreur(null)
    try {
      const pdf = await fabriquerPdf(creation)
      const projet = choisi ?? nouveauProjet({ nom: creation.nom, fil: '', outil: '', notes: '' })
      const patron = enPatron(creation.nom, pdf, sens, projet.rang)
      const pieces = { patrons: { [patron.id]: [pdf.pdf] } }
      const reussi = choisi
        ? await modifier(projet.id, (p) => ({ ...p, patrons: [...p.patrons, patron] }), pieces)
        : await enregistrer({ ...projet, patrons: [patron] }, pieces)
      if (reussi) {
        allerVers(`projet/${projet.id}`)
        return
      }
    } catch (cause) {
      console.error(cause)
      setErreur(ECHEC)
    }
    setOccupe(false)
  }

  return (
    <Dialogue titre="Utiliser dans un projet" fermer={fermer}>
      <form onSubmit={valider}>
        <label>
          Projet
          <select name="projet">
            <option value="">Nouveau projet « {creation.nom} »</option>
            {projets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nom}
              </option>
            ))}
          </select>
        </label>
        {avecGrille && (
          <fieldset>
            <legend>Comment suivre la grille ?</legend>
            {Object.entries(SENS).map(([sens, nom]) => (
              <label key={sens} className="choix">
                <input type="radio" name="sens" value={sens} defaultChecked={sens === 'allerRetour'} />
                {nom}
              </label>
            ))}
          </fieldset>
        )}
        <p className="discret">
          Le projet garde une copie : si vous changez ce patron plus tard, ajoutez-le de nouveau.
        </p>
        {erreur && (
          <p role="alert" className="danger">
            {erreur}
          </p>
        )}
        <button className="bouton" disabled={occupe}>
          {occupe ? 'Préparation…' : 'Ajouter au projet'}
        </button>
        <button type="button" className="lien" onClick={fermer}>
          Annuler
        </button>
      </form>
    </Dialogue>
  )
}

export function PartagePdf({ creation, fermer }: { creation: Creation; fermer: () => void }) {
  const [pret, setPret] = useState<File | 'erreur' | null>(null)

  // Préparé d'avance : le navigateur n'accepte le partage que juste après un appui.
  useEffect(() => {
    let abandonne = false
    fabriquerPdf(creation)
      .then(({ pdf }) => {
        const nom = creation.nom.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'patron'
        if (!abandonne) setPret(new File([pdf], `${nom}.pdf`, { type: 'application/pdf' }))
      })
      .catch((cause) => {
        console.error(cause)
        if (!abandonne) setPret('erreur')
      })
    return () => {
      abandonne = true
    }
  }, [creation])

  const fichier = pret instanceof File ? pret : null
  return (
    <Dialogue titre="PDF du patron" fermer={fermer}>
      {pret === 'erreur' && (
        <p role="alert" className="danger">
          {ECHEC}
        </p>
      )}
      {pret === null && <p role="status">Préparation…</p>}
      {fichier && (
        <>
          <button type="button" className="bouton" onClick={() => telecharger(fichier)}>
            Enregistrer le PDF
          </button>
          {navigator.canShare?.({ files: [fichier] }) && (
            <button
              type="button"
              className="ajout"
              // Un partage annulé n'est pas une erreur.
              onClick={() => void navigator.share({ files: [fichier] }).catch(() => {})}
            >
              Partager le PDF
            </button>
          )}
        </>
      )}
      <button type="button" className="lien" onClick={fermer}>
        Fermer
      </button>
    </Dialogue>
  )
}
