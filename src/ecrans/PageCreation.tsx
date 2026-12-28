import { useState, type FormEvent } from 'react'
import {
  changerBloc,
  colonnesDe,
  deplacerBloc,
  dupliquer,
  lireAdresse,
  retirerBloc,
  type Bloc,
  type BlocGrille,
  type Creation,
  type TypeBloc,
} from '../creations'
import { reduire } from '../photo'
import { remplacerPar } from '../route'
import { useSaisie } from '../saisie'
import {
  completerCreation,
  enregistrerCreations,
  modifierCreation,
  supprimerCreation,
  useImage,
} from '../stockage'
import { BoutonRetour } from './BoutonRetour'
import { texte } from './champs'
import { DessinGrille } from './DessinGrille'
import { Dialogue } from './Dialogue'
import { FormUtiliser, PartagePdf } from './UtiliserCreation'
import { useLargeur } from './useLargeur'

const NOMS = {
  titre: 'Titre',
  texte: 'Texte',
  image: 'Photo',
  video: 'Vidéo',
  grille: 'Grille',
} satisfies Record<TypeBloc, string>

type Fenetre =
  | { type: 'bloc'; genre: TypeBloc; bloc?: Bloc }
  | { type: 'nom' | 'utiliser' | 'pdf' | 'suppression' }

export function PageCreation({ creation }: { creation: Creation }) {
  const [fenetre, setFenetre] = useState<Fenetre | null>(null)
  const fermer = () => setFenetre(null)
  const { blocs } = creation

  return (
    <>
      <nav>
        <BoutonRetour vers="#/creations" nom="Mes patrons et grilles" />
        <button type="button" className="lien" onClick={() => setFenetre({ type: 'nom' })}>
          Renommer
        </button>
      </nav>
      <main>
        <h1>{creation.nom}</h1>
        <ul className="blocs">
          {blocs.map((b, i) => (
            <li key={b.id}>
              <Contenu bloc={b} />
              <div className="bloc-actions">
                {b.type === 'grille' && (
                  <a href={`#/creations/${creation.id}/grille/${b.id}`}>Colorier</a>
                )}
                <button
                  type="button"
                  className="lien"
                  aria-label={`${NOMS[b.type]} ${i + 1} : modifier`}
                  onClick={() => setFenetre({ type: 'bloc', genre: b.type, bloc: b })}
                >
                  Modifier
                </button>
                {([-1, 1] as const).map((pas) => (
                  <button
                    key={pas}
                    type="button"
                    className="outil"
                    aria-label={`${NOMS[b.type]} ${i + 1} : ${pas < 0 ? 'monter' : 'descendre'}`}
                    disabled={i + pas < 0 || i + pas >= blocs.length}
                    onClick={() => void modifierCreation(creation.id, (c) => deplacerBloc(c, b.id, pas))}
                  >
                    {pas < 0 ? '↑' : '↓'}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>

        <section>
          <h2>Ajouter</h2>
          <div className="filtres">
            {(['titre', 'texte', 'image', 'video'] as const).map((genre) => (
              <button key={genre} type="button" onClick={() => setFenetre({ type: 'bloc', genre })}>
                {NOMS[genre]}
              </button>
            ))}
            <a href={`#/creations/${creation.id}/nouvelle-grille`}>Grille</a>
          </div>
        </section>

        {blocs.length > 0 && (
          <section>
            <button type="button" className="bouton" onClick={() => setFenetre({ type: 'utiliser' })}>
              Utiliser dans un projet
            </button>
            <button type="button" className="ajout" onClick={() => setFenetre({ type: 'pdf' })}>
              Créer le PDF
            </button>
          </section>
        )}

        <section className="gestion">
          <button
            type="button"
            className="lien"
            onClick={async () => {
              const copie = dupliquer(await completerCreation(creation), `${creation.nom} (copie)`)
              if (await enregistrerCreations([copie])) remplacerPar(`creations/${copie.creation.id}`)
            }}
          >
            Dupliquer
          </button>
          <button
            type="button"
            className="lien danger"
            onClick={() => setFenetre({ type: 'suppression' })}
          >
            Supprimer
          </button>
        </section>
      </main>

      {fenetre?.type === 'bloc' && <FormBloc creation={creation} {...fenetre} fermer={fermer} />}
      {fenetre?.type === 'nom' && <FormRenommer creation={creation} fermer={fermer} />}
      {fenetre?.type === 'utiliser' && <FormUtiliser creation={creation} fermer={fermer} />}
      {fenetre?.type === 'pdf' && <PartagePdf creation={creation} fermer={fermer} />}
      {fenetre?.type === 'suppression' && (
        <Dialogue titre={`Supprimer « ${creation.nom} » ?`} fermer={fermer}>
          <p>Les projets qui l'utilisent déjà gardent leur copie.</p>
          <button
            type="button"
            className="bouton rouge"
            onClick={async () => {
              if (await supprimerCreation(creation.id)) remplacerPar('creations')
            }}
          >
            Supprimer
          </button>
          <button type="button" className="lien" onClick={fermer}>
            Garder le patron
          </button>
        </Dialogue>
      )}
    </>
  )
}

function Contenu({ bloc }: { bloc: Bloc }) {
  switch (bloc.type) {
    case 'titre':
      return <h2>{bloc.texte}</h2>
    case 'texte':
      return <p className="bloc-texte">{bloc.texte}</p>
    case 'image':
      return <Photo image={bloc.image} legende={bloc.legende} />
    case 'video':
      return (
        <p>
          <a href={bloc.adresse} target="_blank" rel="noreferrer">
            {bloc.legende || 'Voir la vidéo'}
          </a>
          <br />
          <small className="discret">{new URL(bloc.adresse).hostname}</small>
        </p>
      )
    case 'grille':
      return <Apercu grille={bloc} />
  }
}

function Photo({ image, legende }: { image: string; legende: string }) {
  const url = useImage(image)
  return (
    <figure>
      {url && <img src={url} alt={legende || 'Photo du patron'} />}
      {legende && <figcaption>{legende}</figcaption>}
    </figure>
  )
}

function Apercu({ grille }: { grille: BlocGrille }) {
  const [ref, largeur] = useLargeur<HTMLDivElement>()
  const colonnes = colonnesDe(grille)
  const rangs = grille.lignes.length
  // Une grille très haute ne doit pas remplir plusieurs écrans.
  const large = Math.min(largeur, (420 * colonnes) / (rangs * grille.forme))
  return (
    <figure ref={ref}>
      <DessinGrille grille={grille} largeur={large} nom={grille.legende || 'Grille'} />
      <figcaption>
        {grille.legende && `${grille.legende} · `}
        {colonnes} × {rangs} cases, {grille.palette.length} couleurs
      </figcaption>
    </figure>
  )
}

function FormRenommer({ creation, fermer }: { creation: Creation; fermer: () => void }) {
  useSaisie()
  async function valider(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const nom = texte(new FormData(e.currentTarget), 'nom') || creation.nom
    if (await modifierCreation(creation.id, (c) => ({ ...c, nom }))) fermer()
  }
  return (
    <Dialogue titre="Renommer" fermer={fermer}>
      <form onSubmit={valider}>
        <label>
          Nom
          <input name="nom" required maxLength={80} defaultValue={creation.nom} />
        </label>
        <button className="bouton">Enregistrer</button>
        <button type="button" className="lien" onClick={fermer}>
          Annuler
        </button>
      </form>
    </Dialogue>
  )
}

/** Assez fin pour une photo d'étape, sans remplir le téléphone. */
const COTE_IMAGE = 1600

function FormBloc(props: { creation: Creation; genre: TypeBloc; bloc?: Bloc; fermer: () => void }) {
  useSaisie()
  const { creation, genre, bloc, fermer } = props
  const [erreur, setErreur] = useState<string | null>(null)
  const [occupe, setOccupe] = useState(false)

  async function valider(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const id = bloc?.id ?? crypto.randomUUID()
    const legende = texte(f, 'legende')
    const images: Record<string, Blob> = {}
    let suivant: Bloc
    setErreur(null)
    if (genre === 'titre' || genre === 'texte') {
      suivant = { id, type: genre, texte: texte(f, 'texte') }
    } else if (genre === 'video') {
      const adresse = lireAdresse(texte(f, 'adresse'))
      if (!adresse) return setErreur("Cette adresse n'est pas valide. Copiez-la depuis la page de la vidéo.")
      suivant = { id, type: 'video', adresse, legende }
    } else if (genre === 'image') {
      const fichier = f.get('fichier')
      let image = bloc?.type === 'image' ? bloc.image : null
      if (fichier instanceof File && fichier.size > 0) {
        setOccupe(true)
        try {
          image = crypto.randomUUID()
          images[image] = await reduire(fichier, COTE_IMAGE)
        } catch {
          setOccupe(false)
          return setErreur("Ce fichier n'est pas une photo lisible.")
        }
      }
      if (!image) return setErreur('Choisissez une photo.')
      suivant = { id, type: 'image', image, legende }
    } else {
      suivant = { ...(bloc as BlocGrille), legende }
    }
    const reussi = await modifierCreation(
      creation.id,
      (c) => {
        // La grille a pu être coloriée ailleurs pendant ce temps : seule la légende change.
        const actuel = c.blocs.find((b) => b.id === id)
        return changerBloc(c, actuel?.type === 'grille' ? { ...actuel, legende } : suivant)
      },
      images,
    )
    setOccupe(false)
    if (reussi) fermer()
  }

  return (
    <Dialogue titre={bloc ? `${NOMS[genre]} : modifier` : `Ajouter : ${NOMS[genre].toLowerCase()}`} fermer={fermer}>
      <form onSubmit={valider}>
        {genre === 'titre' && (
          <label>
            Titre
            <input
              name="texte"
              required
              maxLength={120}
              placeholder="Tête"
              defaultValue={bloc?.type === 'titre' ? bloc.texte : ''}
            />
          </label>
        )}
        {genre === 'texte' && (
          <label>
            Texte
            <textarea
              name="texte"
              required
              rows={10}
              maxLength={20000}
              placeholder={'Tour 1 : 6 ms dans un cercle magique (6)\nTour 2 : 6 aug (12)'}
              defaultValue={bloc?.type === 'texte' ? bloc.texte : ''}
            />
          </label>
        )}
        {genre === 'image' && (
          <label>
            {bloc ? 'Remplacer la photo' : 'Photo'} {bloc && <small>(facultatif)</small>}
            <input name="fichier" type="file" accept="image/*" required={!bloc} />
          </label>
        )}
        {genre === 'video' && (
          <label>
            Adresse de la vidéo
            <input
              name="adresse"
              required
              inputMode="url"
              autoComplete="off"
              maxLength={1000}
              placeholder="https://www.youtube.com/…"
              defaultValue={bloc?.type === 'video' ? bloc.adresse : ''}
            />
          </label>
        )}
        {(genre === 'image' || genre === 'video' || genre === 'grille') && (
          <label>
            {genre === 'video' ? 'Titre' : 'Légende'} <small>(facultatif)</small>
            <input
              name="legende"
              maxLength={200}
              defaultValue={bloc && 'legende' in bloc ? bloc.legende : ''}
            />
          </label>
        )}
        {erreur && (
          <p role="alert" className="danger">
            {erreur}
          </p>
        )}
        <button className="bouton" disabled={occupe}>
          {bloc ? 'Enregistrer' : 'Ajouter'}
        </button>
        <div className="actions">
          <button type="button" className="lien" onClick={fermer}>
            Annuler
          </button>
          {bloc && (
            <button
              type="button"
              className="lien danger"
              onClick={async () => {
                if (await modifierCreation(creation.id, (c) => retirerBloc(c, bloc.id))) fermer()
              }}
            >
              Retirer du patron
            </button>
          )}
        </div>
      </form>
    </Dialogue>
  )
}
