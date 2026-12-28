import { useEffect, useState, type FormEvent } from 'react'
import { enGrille, POINTS } from '../couleurs'
import {
  changerBloc,
  COTE_MAX,
  FORME_MAX,
  FORME_MIN,
  grilleVide,
  nouvelleCreation,
  type Bloc,
  type Creation,
  type GrilleDessinee,
} from '../creations'
import { ENTIER, type Rect } from '../geometrie'
import { reduire } from '../photo'
import { remplacerPar } from '../route'
import { useSaisie } from '../saisie'
import { enregistrerCreations, modifierCreation } from '../stockage'
import { BoutonRetour } from './BoutonRetour'
import { CadreReglable } from './CadreReglable'
import { texte } from './champs'
import { DessinGrille } from './DessinGrille'
import { useLargeur } from './useLargeur'

interface Image {
  url: string
  pixels: ImageBitmap
  nom: string
}

const COULEURS_MAX = 16
/** Laisse finir une série de réglages avant de recalculer. */
const DELAI = 150

const entier = (s: string, max = COTE_MAX) => {
  const n = Number(s)
  return Number.isInteger(n) && n >= 1 && n <= max ? n : null
}
const nombre = (s: string) => {
  const n = Number(s.trim().replace(',', '.'))
  return s.trim() !== '' && Number.isFinite(n) && n > 0 ? n : null
}

function convertir(image: ImageBitmap, cadre: Rect, colonnes: number, rangs: number, couleurs: number, forme: number) {
  const toile = document.createElement('canvas')
  toile.width = colonnes * POINTS
  toile.height = rangs * POINTS
  const dessin = toile.getContext('2d', { willReadFrequently: true })!
  dessin.imageSmoothingQuality = 'high'
  dessin.drawImage(
    image,
    cadre.x * image.width,
    cadre.y * image.height,
    cadre.l * image.width,
    cadre.h * image.height,
    0,
    0,
    toile.width,
    toile.height,
  )
  const { data } = dessin.getImageData(0, 0, toile.width, toile.height)
  return enGrille(data, colonnes, rangs, couleurs, forme)
}

/** Crée une grille, dans un patron existant ou dans un nouveau. */
export function ImageEnGrille({ creation }: { creation?: Creation }) {
  useSaisie()
  const [vide, setVide] = useState(false)
  const [image, setImage] = useState<Image | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [cadre, setCadre] = useState<Rect>(ENTIER)
  const [largeurCases, setLargeurCases] = useState('40')
  const [hauteurCases, setHauteurCases] = useState('40')
  const [couleurs, setCouleurs] = useState(6)
  const [carrees, setCarrees] = useState(true)
  const [mailles, setMailles] = useState('')
  const [rangs10, setRangs10] = useState('')
  const [grille, setGrille] = useState<GrilleDessinee | null>(null)
  const [ref, largeur] = useLargeur<HTMLDivElement>()

  useEffect(() => () => {
    if (image) {
      URL.revokeObjectURL(image.url)
      image.pixels.close()
    }
  }, [image])

  const m = nombre(mailles)
  const r = nombre(rangs10)
  // 10 cm font m mailles de large et r rangs de haut.
  const mesuree = m && r ? m / r : null
  const forme = carrees ? 1 : mesuree && Math.min(FORME_MAX, Math.max(FORME_MIN, mesuree))
  const colonnes = entier(largeurCases)
  const hauteurImage =
    image && colonnes && forme
      ? Math.round((colonnes * cadre.h * image.pixels.height) / (cadre.l * image.pixels.width) / forme)
      : null
  const rangs = vide ? entier(hauteurCases) : hauteurImage && Math.max(1, hauteurImage)
  const tropHaute = !vide && rangs !== null && rangs > COTE_MAX

  useEffect(() => {
    const pret = colonnes && rangs && rangs <= COTE_MAX && forme && (vide || image)
    const minuterie = setTimeout(() => {
      if (!pret) setGrille(null)
      else if (vide) setGrille(grilleVide(colonnes, rangs, forme))
      else setGrille(convertir(image!.pixels, cadre, colonnes, rangs, couleurs, forme))
    }, DELAI)
    return () => clearTimeout(minuterie)
  }, [vide, image, cadre, colonnes, rangs, couleurs, forme])

  async function ouvrir(fichier: File | undefined) {
    if (!fichier) return
    setErreur(null)
    try {
      const reduite = await reduire(fichier)
      const pixels = await createImageBitmap(reduite)
      setCadre(ENTIER)
      setImage({
        url: URL.createObjectURL(reduite),
        pixels,
        nom: fichier.name.replace(/\.[^.]+$/, '').slice(0, 80),
      })
    } catch {
      setErreur("Ce fichier n'est pas une image lisible.")
    }
  }

  async function valider(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!grille) return
    const nom = texte(new FormData(e.currentTarget), 'nom')
    const bloc: Bloc = { id: crypto.randomUUID(), type: 'grille', legende: creation ? nom : '', ...grille }
    const nouvelle = creation ?? nouvelleCreation(nom || image?.nom || 'Grille', [bloc])
    const reussi = creation
      ? await modifierCreation(creation.id, (c) => changerBloc(c, bloc))
      : await enregistrerCreations([{ creation: nouvelle, images: {} }])
    if (reussi) remplacerPar(`creations/${nouvelle.id}/grille/${bloc.id}`)
  }

  return (
    <>
      <nav>
        {creation ? (
          <BoutonRetour vers={`#/creations/${creation.id}`} nom={creation.nom} />
        ) : (
          <BoutonRetour vers="#/creations" nom="Mes patrons et grilles" />
        )}
      </nav>
      <main>
        <h1>Nouvelle grille</h1>
        <form onSubmit={valider}>
          <fieldset>
            <legend>Partir</legend>
            <label className="choix">
              <input type="radio" name="depart" checked={!vide} onChange={() => setVide(false)} />
              D'une image
            </label>
            <label className="choix">
              <input type="radio" name="depart" checked={vide} onChange={() => setVide(true)} />
              D'une grille vide, à colorier
            </label>
          </fieldset>

          {!vide && (
            <label>
              Image
              <input type="file" accept="image/*" onChange={(e) => void ouvrir(e.target.files?.[0])} />
            </label>
          )}
          {erreur && (
            <p role="alert" className="danger">
              {erreur}
            </p>
          )}
          {!vide && image && (
            <div>
              <p className="discret">Déplacez les coins pour ne garder qu'une partie de l'image.</p>
              <div className="recadrage">
                <div>
                  <img src={image.url} alt="Image choisie" />
                  <CadreReglable cadre={cadre} changer={setCadre} voile />
                </div>
              </div>
            </div>
          )}

          {(vide || image) && (
            <>
              <div className="duo">
                <label>
                  Cases en largeur
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={COTE_MAX}
                    required
                    value={largeurCases}
                    onChange={(e) => setLargeurCases(e.target.value)}
                  />
                </label>
                {vide ? (
                  <label>
                    Cases en hauteur
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={COTE_MAX}
                      required
                      value={hauteurCases}
                      onChange={(e) => setHauteurCases(e.target.value)}
                    />
                  </label>
                ) : (
                  <label>
                    Couleurs : {couleurs}
                    <input
                      type="range"
                      min={2}
                      max={COULEURS_MAX}
                      value={couleurs}
                      onChange={(e) => setCouleurs(Number(e.target.value))}
                    />
                  </label>
                )}
              </div>
              <fieldset>
                <legend>Forme des mailles</legend>
                <label className="choix">
                  <input type="radio" name="forme" checked={carrees} onChange={() => setCarrees(true)} />
                  Carrées
                </label>
                <label className="choix">
                  <input type="radio" name="forme" checked={!carrees} onChange={() => setCarrees(false)} />
                  Selon mon échantillon, pour ne pas déformer le dessin
                </label>
              </fieldset>
              {!carrees && (
                <div className="duo">
                  <label>
                    Mailles sur 10 cm
                    <input inputMode="decimal" autoComplete="off" required placeholder="22" value={mailles} onChange={(e) => setMailles(e.target.value)} />
                  </label>
                  <label>
                    Rangs sur 10 cm
                    <input inputMode="decimal" autoComplete="off" required placeholder="30" value={rangs10} onChange={(e) => setRangs10(e.target.value)} />
                  </label>
                </div>
              )}
            </>
          )}
          {tropHaute && (
            <p role="alert" className="danger">
              La grille aurait {rangs} cases en hauteur, et le maximum est {COTE_MAX}. Réduisez la
              largeur ou recadrez l'image.
            </p>
          )}

          <div ref={ref} className="apercu-grille">
            {grille && (
              <>
                <DessinGrille
                  grille={grille}
                  largeur={Math.min(largeur, (480 * grille.lignes[0].length) / (grille.lignes.length * grille.forme))}
                  nom="Aperçu de la grille"
                />
                <p className="discret" role="status">
                  {grille.lignes[0].length} × {grille.lignes.length} cases, {grille.palette.length}{' '}
                  couleurs
                </p>
              </>
            )}
          </div>

          {grille && (
            <>
              <label>
                {creation ? 'Légende' : 'Nom'} <small>(facultatif)</small>
                <input name="nom" maxLength={80} placeholder={image?.nom} />
              </label>
              <button className="bouton">Créer la grille</button>
            </>
          )}
        </form>
      </main>
    </>
  )
}
