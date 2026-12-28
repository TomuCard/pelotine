import { useEffect, useState, type FormEvent } from 'react'
import { nouveauProjet, type Projet } from '../compteurs'
import { ecrireOutil, lireOutil, OUTILS } from '../outil'
import { reduire } from '../photo'
import { remplacerPar } from '../route'
import { useSaisie } from '../saisie'
import { enregistrer, modifier, usePhoto } from '../stockage'
import { texte } from './champs'
import { ChoixDossier } from './Dossiers'

export function FormProjet({ projet, projets }: { projet?: Projet; projets: Projet[] }) {
  useSaisie()
  const outil = lireOutil(projet?.outil ?? '')
  const photoActuelle = usePhoto(projet)
  // undefined : photo inchangée ; null : photo enlevée.
  const [photo, setPhoto] = useState<Blob | null | undefined>(undefined)
  const [apercu, setApercu] = useState<string | null>(null)
  const [erreurPhoto, setErreurPhoto] = useState(false)
  const [occupe, setOccupe] = useState(false)
  useEffect(() => () => void (apercu && URL.revokeObjectURL(apercu)), [apercu])

  async function choisir(fichier: File | undefined) {
    if (!fichier) return
    setOccupe(true)
    try {
      const image = await reduire(fichier)
      setPhoto(image)
      setApercu(URL.createObjectURL(image))
      setErreurPhoto(false)
    } catch {
      setErreurPhoto(true)
    }
    setOccupe(false)
  }

  async function valider(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const champs = {
      nom: texte(f, 'nom'),
      fil: texte(f, 'fil'),
      outil: ecrireOutil({
        type: OUTILS.find((o) => o === f.get('outil')) ?? null,
        taille: texte(f, 'taille'),
      }),
      notes: texte(f, 'notes'),
      dossier: texte(f, 'dossier'),
    }
    if (!champs.nom) return
    setOccupe(true)
    let id = projet?.id
    let reussi: boolean
    if (id) {
      reussi = await modifier(id, (p) => ({ ...p, ...champs }), { photo })
    } else {
      const nouveau = nouveauProjet(champs)
      id = nouveau.id
      reussi = await enregistrer(nouveau, { photo: photo ?? undefined })
      // Demande au navigateur de ne pas effacer les projets s'il manque de place.
      void navigator.storage?.persist?.()
    }
    setOccupe(false)
    if (reussi) remplacerPar(`projet/${id}`)
  }

  const image = photo === undefined ? photoActuelle : photo && apercu

  return (
    <>
      <nav>
        <a href={projet ? `#/projet/${projet.id}` : '#/'}>Annuler</a>
      </nav>
      <main>
        <h1>{projet ? 'Modifier le projet' : 'Nouveau projet'}</h1>
        <form onSubmit={valider}>
          <label>
            Nom
            <input name="nom" required pattern=".*\S.*" maxLength={80} defaultValue={projet?.nom} />
          </label>
          <label>
            Fil <small>(facultatif)</small>
            <input name="fil" maxLength={200} defaultValue={projet?.fil} />
          </label>
          <fieldset>
            <legend>
              Crochet ou aiguilles <small>(facultatif)</small>
            </legend>
            <div className="duo">
              {OUTILS.map((o) => (
                <label key={o} className="choix">
                  <input
                    type="radio"
                    name="outil"
                    value={o}
                    defaultChecked={outil.type === o}
                  />
                  {o}
                </label>
              ))}
            </div>
          </fieldset>
          <label>
            Taille <small>(facultatif)</small>
            <input
              name="taille"
              maxLength={200}
              placeholder="4 mm"
              defaultValue={outil.taille}
            />
          </label>
          <label>
            Notes <small>(facultatif)</small>
            <textarea name="notes" rows={4} defaultValue={projet?.notes} />
          </label>
          <ChoixDossier projets={projets} depart={projet?.dossier ?? ''} />
          {image && <img className="photo" src={image} alt="Photo du projet" />}
          <label>
            Photo <small>(facultatif)</small>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => void choisir(e.target.files?.[0])}
            />
          </label>
          {erreurPhoto && <p role="alert">Cette photo est illisible. Essayez-en une autre.</p>}
          {image && (
            <button
              type="button"
              className="lien"
              onClick={() => {
                setPhoto(null)
                setApercu(null)
              }}
            >
              Enlever la photo
            </button>
          )}
          <button className="bouton" disabled={occupe}>
            {projet ? 'Enregistrer' : 'Créer le projet'}
          </button>
        </form>
      </main>
    </>
  )
}
