import { useRef, useState, type FormEvent, type PointerEvent } from 'react'
import {
  casesEntre,
  changerBloc,
  colonnesDe,
  compterCases,
  fondre,
  nomTeinte,
  peindre,
  TEINTES_MAX,
  type BlocGrille,
  type Case,
  type Creation,
  type GrilleDessinee,
} from '../creations'
import { useSaisie } from '../saisie'
import { modifierCreation } from '../stockage'
import { BoutonRetour } from './BoutonRetour'
import { Outil } from './BarreIcones'
import { texte } from './champs'
import { DessinGrille } from './DessinGrille'
import { Dialogue } from './Dialogue'
import { useLargeur } from './useLargeur'

const ZOOM_MAX = 12
const ANNULATIONS = 50

export function EditeurGrille({ creation, bloc }: { creation: Creation; bloc: BlocGrille }) {
  const [ref, largeur] = useLargeur<HTMLDivElement>()
  const [zoom, setZoom] = useState(1)
  const [peint, setPeint] = useState(true)
  const [choisie, setChoisie] = useState(0)
  const [geste, setGeste] = useState<Case[] | null>(null)
  const [avant, setAvant] = useState<GrilleDessinee[]>([])
  const [fenetre, setFenetre] = useState<'nouvelle' | number | null>(null)
  const derniere = useRef<Case | null>(null)
  // La palette a pu raccourcir, ici ou sur un autre appareil.
  const teinte = Math.min(choisie, bloc.palette.length - 1)
  const montree = geste ? peindre(bloc, geste, teinte) : bloc
  const comptes = compterCases(bloc)

  /** Part toujours de la dernière version enregistrée. */
  async function changer(f: (g: GrilleDessinee) => GrilleDessinee, noter = true) {
    let precedente: GrilleDessinee | null = null
    const reussi = await modifierCreation(creation.id, (c) => {
      const actuel = c.blocs.find((b) => b.id === bloc.id)
      if (actuel?.type !== 'grille') return c
      precedente = actuel
      const { palette, lignes, forme } = f(actuel)
      return changerBloc(c, { ...actuel, palette, lignes, forme })
    })
    if (reussi && noter && precedente) {
      const { palette, lignes, forme }: GrilleDessinee = precedente
      setAvant((a) => [...a, { palette, lignes, forme }].slice(-ANNULATIONS))
    }
    return reussi
  }
  async function annuler() {
    const cible = avant.at(-1)
    if (cible && (await changer(() => cible, false))) setAvant((a) => a.slice(0, -1))
  }

  function caseSous(e: PointerEvent): Case {
    const r = e.currentTarget.getBoundingClientRect()
    return {
      colonne: Math.floor(((e.clientX - r.left) / r.width) * colonnesDe(bloc)),
      ligne: Math.floor(((e.clientY - r.top) / r.height) * bloc.lignes.length),
    }
  }
  function poser(e: PointerEvent<HTMLCanvasElement>) {
    if (!peint || !e.isPrimary || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    derniere.current = caseSous(e)
    setGeste([derniere.current])
  }
  function tracer(e: PointerEvent) {
    if (!derniere.current || !e.isPrimary) return
    const ici = caseSous(e)
    const cases = casesEntre(derniere.current, ici)
    derniere.current = ici
    setGeste((g) => [...(g ?? []), ...cases])
  }
  async function lever() {
    derniere.current = null
    if (!geste) return
    await changer((g) => peindre(g, geste, teinte))
    setGeste(null)
  }

  return (
    <div className="lecteur">
      <nav>
        <BoutonRetour vers={`#/creations/${creation.id}`} nom={creation.nom} />
        <h1>{bloc.legende || creation.nom}</h1>
        <div className="zoom">
          <Outil nom="Dézoomer" signe="−" inactif={zoom === 1} agir={() => setZoom(Math.max(1, zoom / 1.5))} />
          <Outil nom="Zoomer" signe="+" inactif={zoom >= ZOOM_MAX} agir={() => setZoom(Math.min(ZOOM_MAX, zoom * 1.5))} />
        </div>
      </nav>
      <div className="cadre" ref={ref}>
        <DessinGrille
          grille={montree}
          largeur={Math.round(largeur * zoom)}
          nom={bloc.legende || 'Grille'}
          className={peint ? 'toile peindre' : 'toile'}
          onPointerDown={poser}
          onPointerMove={tracer}
          onPointerUp={() => void lever()}
          onPointerCancel={() => {
            derniere.current = null
            setGeste(null)
          }}
        />
      </div>
      <div className="barre">
        <div className="teintes" role="group" aria-label="Couleurs">
          {bloc.palette.map((t, i) => (
            <button
              key={i}
              type="button"
              className="pastille"
              style={{ background: t.couleur }}
              aria-label={nomTeinte(bloc, i)}
              aria-pressed={i === teinte}
              onClick={() => {
                setChoisie(i)
                setPeint(true)
              }}
            />
          ))}
          {bloc.palette.length < TEINTES_MAX && (
            <Outil nom="Ajouter une couleur" signe="+" agir={() => setFenetre('nouvelle')} />
          )}
        </div>
        <p className="teinte">
          <span>
            <strong>{nomTeinte(bloc, teinte)}</strong> · {comptes[teinte]} cases
          </span>
          <button type="button" className="lien" onClick={() => setFenetre(teinte)}>
            Modifier
          </button>
        </p>
        <div className="outils">
          <div className="filtres" role="group" aria-label="Geste">
            <button type="button" aria-pressed={peint} onClick={() => setPeint(true)}>
              Colorier
            </button>
            <button type="button" aria-pressed={!peint} onClick={() => setPeint(false)}>
              Déplacer
            </button>
          </div>
          <button type="button" className="lien" disabled={avant.length === 0} onClick={() => void annuler()}>
            Annuler
          </button>
        </div>
      </div>
      {fenetre !== null && (
        <FormTeinte
          bloc={bloc}
          teinte={fenetre === 'nouvelle' ? null : fenetre}
          changer={changer}
          choisir={setChoisie}
          fermer={() => setFenetre(null)}
        />
      )}
    </div>
  )
}

function FormTeinte(props: {
  bloc: BlocGrille
  teinte: number | null
  changer: (f: (g: GrilleDessinee) => GrilleDessinee) => Promise<boolean>
  choisir: (teinte: number) => void
  fermer: () => void
}) {
  useSaisie()
  const { bloc, teinte, changer, choisir, fermer } = props

  async function valider(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const suivante = { couleur: texte(f, 'couleur'), nom: texte(f, 'nom') }
    const vers = texte(f, 'vers')
    const reussi = await changer((g) => {
      if (teinte === null) {
        return g.palette.length < TEINTES_MAX ? { ...g, palette: [...g.palette, suivante] } : g
      }
      if (vers !== '') return fondre(g, teinte, Number(vers))
      return { ...g, palette: g.palette.map((t, i) => (i === teinte ? suivante : t)) }
    })
    if (!reussi) return
    if (teinte === null) choisir(bloc.palette.length)
    else if (vers !== '') choisir(Number(vers) > teinte ? Number(vers) - 1 : Number(vers))
    fermer()
  }

  const actuelle = teinte === null ? null : bloc.palette[teinte]
  return (
    <Dialogue titre={actuelle ? 'Modifier la couleur' : 'Ajouter une couleur'} fermer={fermer}>
      <form onSubmit={valider}>
        <label>
          Couleur
          <input name="couleur" type="color" defaultValue={actuelle?.couleur ?? '#174a43'} />
        </label>
        <label>
          Nom du fil <small>(facultatif)</small>
          <input name="nom" maxLength={40} placeholder="Coton rose" defaultValue={actuelle?.nom} />
        </label>
        {teinte !== null && bloc.palette.length > 1 && (
          <label>
            Remplacer partout par
            <select name="vers">
              <option value="">Garder cette couleur</option>
              {bloc.palette.map((_, i) =>
                i === teinte ? null : (
                  <option key={i} value={i}>
                    {nomTeinte(bloc, i)}
                  </option>
                ),
              )}
            </select>
          </label>
        )}
        <button className="bouton">{actuelle ? 'Enregistrer' : 'Ajouter'}</button>
        <button type="button" className="lien" onClick={fermer}>
          Annuler
        </button>
      </form>
    </Dialogue>
  )
}
