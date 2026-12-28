import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as PointeurReact,
} from 'react'
import { EPAISSEURS, TAILLES, type Encre, type Texte, type Trait } from '../annotations'
import { fixerRang, rappelsAuRang, type Projet } from '../compteurs'
import { ouverte, partieFinie, rangSuivant } from '../parties'
import { lireEcranAllume, useEcranAllume } from '../ecranAllume'
import {
  echelle,
  feuillesDe,
  morceauxDe,
  rapportFeuille,
  rectVersFeuille,
  rectVersPage,
  trouverFeuille,
  versFeuille,
  versPage,
} from '../feuilles'
import { croiser, ENTIER, quart, type Point, type Rect } from '../geometrie'
import {
  allerAuRang,
  avancer,
  changerGrille,
  longueur,
  nombreRangs,
  position,
  type Grille,
} from '../grilles'
import {
  borner,
  changerSurligneur,
  COULEURS,
  type Couleur,
  type Patron,
  type Signet,
  type Surligneur,
} from '../patrons'
import { useRapport, useSource } from '../source'
import { modifier } from '../stockage'
import { garderVue, lireVue } from '../vue'
import { BoutonRetour } from './BoutonRetour'
import { BarreIcones, Outil } from './BarreIcones'
import { CadreReglable } from './CadreReglable'
import { CalqueDessin, CalqueGrille, TextePose, type OutilDessin } from './Calques'
import { FormGrille } from './FormGrille'
import { Encres, FormTexte } from './FormTexte'
import { PagePatron } from './PagePatron'
import { Signets } from './Signets'

const ZOOM_MAX = 6
const EPAISSEUR = 0.022
const PAS_EPAISSEUR = 0.004

type Mode =
  | { type: 'texte' }
  | { type: 'dessin'; outil: OutilDessin }
  | { type: 'cadre'; grille: string; cadre: Rect }

type Fenetre =
  | { type: 'texte'; texte?: Texte; endroit: Point }
  | { type: 'grille' }
  | { type: 'signets' }

/** Pour annuler, geste par geste, ce qui a été dessiné depuis l'ouverture de l'outil. */
type Geste = { ajoute: string } | { effaces: Trait[] }

export default function Lecteur({ projet, patron }: { projet: Projet; patron: Patron }) {
  const source = useSource(patron.id, patron.type)
  const [depart] = useState(() => {
    const vue = lireVue(patron.id)
    return { ...vue, page: Math.min(Math.max(1, vue.page), feuillesDe(patron).length) }
  })
  /** Numéro de la feuille affichée, à partir de 1. */
  const [demandee, setPage] = useState(depart.page)
  const [zoom, setZoom] = useState(depart.zoom)
  const [illisible, setIllisible] = useState(false)
  const [mode, setMode] = useState<Mode | null>(null)
  const [fenetre, setFenetre] = useState<Fenetre | null>(null)
  const [gestes, setGestes] = useState<Geste[]>([])
  const [choisi, setChoisi] = useState<string | null>(null)
  const [couleur, setCouleur] = useState<Couleur>('jaune')
  const [glisse, setGlisse] = useState<{ id: string; y: number } | null>(null)
  const cadre = useRef<HTMLDivElement>(null)
  const feuille = useRef<HTMLDivElement>(null)
  useEcranAllume(lireEcranAllume())

  const surErreur = useCallback(() => setIllisible(true), [])
  const feuilles = feuillesDe(patron)
  const page = Math.min(demandee, feuilles.length)
  const vue = feuilles[page - 1]
  const rapportPage = useRapport(source, patron, vue.page, surErreur)
  const rapport = rapportPage === null ? null : rapportFeuille(vue, rapportPage)

  // --- Taille de rendu : on attend la fin du pincement pour redessiner. ---
  const [largeurCadre, setLargeurCadre] = useState(0)
  const [largeurRendu, setLargeurRendu] = useState(0)
  useEffect(() => {
    const observateur = new ResizeObserver(([e]) => setLargeurCadre(e.contentRect.width))
    observateur.observe(cadre.current!)
    return () => observateur.disconnect()
  }, [])
  useEffect(() => {
    const minuterie = setTimeout(
      () => setLargeurRendu(Math.round(largeurCadre * zoom)),
      largeurRendu === 0 ? 0 : 200,
    )
    return () => clearTimeout(minuterie)
  }, [largeurCadre, zoom, largeurRendu])

  // --- Position de lecture ---
  const restauree = useRef(false)
  useLayoutEffect(() => {
    if (rapport === null || restauree.current) return
    restauree.current = true
    const c = cadre.current!
    c.scrollTo(depart.x * c.scrollWidth, depart.y * c.scrollHeight)
  }, [rapport, depart])

  const garder = useCallback(() => {
    const c = cadre.current
    if (!c || !restauree.current) return
    garderVue(patron.id, {
      page,
      zoom,
      x: c.scrollLeft / c.scrollWidth,
      y: c.scrollTop / c.scrollHeight,
    })
  }, [patron.id, page, zoom])
  useEffect(garder, [garder])

  function allerPage(numero: number) {
    setPage(numero)
    setChoisi(null)
    setMode(null)
    setIllisible(false)
    cadre.current?.scrollTo(0, 0)
  }

  // La hauteur de la feuille n'est connue qu'une fois sa page mesurée.
  const cible = useRef<Signet | null>(null)
  const montrerCible = useCallback(() => {
    const c = cadre.current!
    if (!cible.current || rapport === null || cible.current.page !== vue.page) return
    const p = versFeuille(vue, cible.current)
    cible.current = null
    c.scrollTo(p.x * c.scrollWidth - c.clientWidth / 2, p.y * c.scrollHeight - c.clientHeight / 3)
  }, [rapport, vue])
  useLayoutEffect(montrerCible, [montrerCible])
  function allerSignet(signet: Signet) {
    const numero = trouverFeuille(patron, signet.page, signet) + 1
    setFenetre(null)
    cible.current = signet
    if (numero === page) montrerCible()
    else allerPage(numero)
  }
  /** Point de la feuille placé au tiers de l'écran, là où un signet ramène. */
  function pointVisible(): Point {
    const c = cadre.current!
    const f = feuille.current!
    return {
      x: Math.min(1, (c.scrollLeft + c.clientWidth / 2) / f.offsetWidth),
      y: Math.min(1, (c.scrollTop + Math.min(c.clientHeight, f.offsetHeight) / 3) / f.offsetHeight),
    }
  }

  // --- Zoom, en gardant le même point du patron sous les doigts ---
  const ancre = useRef<{ x: number; y: number; dx: number; dy: number } | null>(null)
  const zoomer = useCallback((suivant: number, x?: number, y?: number) => {
    const c = cadre.current!
    const dx = x ?? c.clientWidth / 2
    const dy = y ?? c.clientHeight / 2
    ancre.current = {
      x: (c.scrollLeft + dx) / c.scrollWidth,
      y: (c.scrollTop + dy) / c.scrollHeight,
      dx,
      dy,
    }
    setZoom(Math.min(ZOOM_MAX, Math.max(1, suivant)))
  }, [])
  useLayoutEffect(() => {
    const a = ancre.current
    const c = cadre.current!
    if (!a) return
    ancre.current = null
    c.scrollTo(a.x * c.scrollWidth - a.dx, a.y * c.scrollHeight - a.dy)
  }, [zoom])

  const zoomActuel = useRef(zoom)
  useEffect(() => {
    zoomActuel.current = zoom
  }, [zoom])
  useEffect(() => {
    const c = cadre.current!
    let debut: { ecart: number; zoom: number } | null = null
    let milieu = { x: 0, y: 0 }
    const centre = (t: TouchList) => ({
      x: (t[0].clientX + t[1].clientX) / 2,
      y: (t[0].clientY + t[1].clientY) / 2,
    })
    const ecart = (t: TouchList) =>
      Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)
    const poser = (e: TouchEvent) => {
      debut = e.touches.length === 2 ? { ecart: ecart(e.touches), zoom: zoomActuel.current } : null
      if (debut) milieu = centre(e.touches)
    }
    const bouger = (e: TouchEvent) => {
      if (!debut || e.touches.length !== 2) return
      e.preventDefault()
      const { left, top } = c.getBoundingClientRect()
      // Deux doigts déplacent aussi la page : en dessinant, c'est le seul moyen.
      const suivant = centre(e.touches)
      c.scrollBy(milieu.x - suivant.x, milieu.y - suivant.y)
      milieu = suivant
      zoomer((debut.zoom * ecart(e.touches)) / debut.ecart, suivant.x - left, suivant.y - top)
    }
    // React écoute « touchmove » sans pouvoir bloquer le zoom du navigateur.
    c.addEventListener('touchstart', poser, { passive: true })
    c.addEventListener('touchmove', bouger, { passive: false })
    c.addEventListener('touchend', poser, { passive: true })
    c.addEventListener('touchcancel', poser, { passive: true })
    return () => {
      c.removeEventListener('touchstart', poser)
      c.removeEventListener('touchmove', bouger)
      c.removeEventListener('touchend', poser)
      c.removeEventListener('touchcancel', poser)
    }
  }, [zoomer])

  // --- Surligneurs ---
  const changerPatron = (f: (p: Patron) => Patron) =>
    modifier(projet.id, (p) => ({
      ...p,
      patrons: p.patrons.map((x) => (x.id === patron.id ? f(x) : x)),
    }))
  const changer = (id: string, f: (s: Surligneur) => Surligneur) =>
    changerPatron((p) => changerSurligneur(p, id, f))

  /** Bande horizontale de la feuille, telle qu'elle est mesurée sur la page. */
  function bande(centre: number) {
    // Aussi épaisse sur une page recadrée ou tournée que sur une page entière.
    const epaisseur = (EPAISSEUR * 1.414) / rapport!
    const { y, h } = rectVersPage(vue, { x: 0, y: centre - epaisseur / 2, l: 1, h: epaisseur }, vue.quart)
    return { y, h }
  }

  async function surligner() {
    const c = cadre.current!
    const hauteur = feuille.current!.offsetHeight
    // Au milieu de ce qui est visible.
    const milieu = c.scrollTop + Math.min(c.clientHeight, hauteur) / 2
    const nouveau = borner({
      id: crypto.randomUUID(),
      page: vue.page,
      ...bande(milieu / hauteur),
      couleur,
      quart: vue.quart,
    })
    if (await changerPatron((p) => ({ ...p, surligneurs: [...p.surligneurs, nouveau] }))) {
      setChoisi(nouveau.id)
    }
  }

  /** Position du doigt le long du sens dans lequel la bande peut glisser. */
  function doigt(e: PointeurReact, s: Surligneur) {
    const r = feuille.current!.getBoundingClientRect()
    const p = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }
    return versPage(vue, p, s.quart).y
  }
  const prise = useRef<number | null>(null)
  function saisir(e: PointeurReact<HTMLButtonElement>, s: Surligneur) {
    e.currentTarget.setPointerCapture(e.pointerId)
    prise.current = s.y - doigt(e, s)
    setChoisi(s.id)
  }
  function deplacer(e: PointeurReact<HTMLButtonElement>, s: Surligneur) {
    if (prise.current === null) return
    setGlisse({ id: s.id, y: borner({ ...s, y: prise.current + doigt(e, s) }).y })
  }
  async function lacher() {
    prise.current = null
    if (!glisse) return
    await changer(glisse.id, (s) => ({ ...s, y: glisse.y }))
    setGlisse(null)
  }

  // --- Annotations ---
  const ici = patron.annotations.filter((a) => a.page === vue.page)
  const traits = ici.filter((a) => a.type === 'trait')
  const textes = ici.filter((a) => a.type === 'texte')

  async function dessiner(trait: Pick<Trait, 'points' | 'encre' | 'taille'>) {
    const nouveau: Trait = { ...trait, id: crypto.randomUUID(), page: vue.page, type: 'trait' }
    if (await changerPatron((p) => ({ ...p, annotations: [...p.annotations, nouveau] }))) {
      setGestes((g) => [...g, { ajoute: nouveau.id }])
    }
  }
  const enlever = (ids: string[]) =>
    changerPatron((p) => ({ ...p, annotations: p.annotations.filter((a) => !ids.includes(a.id)) }))
  async function effacer(ids: string[]) {
    const effaces = traits.filter((t) => ids.includes(t.id))
    if (await enlever(ids)) setGestes((g) => [...g, { effaces }])
  }
  async function annulerGeste() {
    const dernier = gestes.at(-1)
    if (!dernier) return
    const reussi =
      'ajoute' in dernier
        ? await enlever([dernier.ajoute])
        : await changerPatron((p) => ({
            ...p,
            annotations: [...p.annotations, ...dernier.effaces],
          }))
    if (reussi) setGestes((g) => g.slice(0, -1))
  }
  function choisirOutil(outil: OutilDessin) {
    setMode({ type: 'dessin', outil })
  }
  function commencerDessin() {
    setChoisi(null)
    setGestes([])
    choisirOutil({ type: 'trait', encre: 'rouge', taille: EPAISSEURS.moyen })
  }

  function formTexte({ texte, endroit }: { texte?: Texte; endroit: Point }) {
    const facteur = echelle(vue, rapportPage!)
    // La taille est gardée en fraction de la page : on retrouve le choix le plus proche.
    const noms = Object.keys(TAILLES) as (keyof typeof TAILLES)[]
    const affichee = texte ? texte.taille * facteur : TAILLES.moyen
    const taille = noms.reduce((a, b) =>
      Math.abs(TAILLES[b] - affichee) < Math.abs(TAILLES[a] - affichee) ? b : a,
    )
    return (
      <FormTexte
        nouveau={!texte}
        depart={{ texte: texte?.texte ?? '', encre: texte?.encre ?? 'rouge', taille }}
        valider={(saisie) => {
          const contenu = {
            texte: saisie.texte,
            encre: saisie.encre,
            taille: texte && saisie.taille === taille ? texte.taille : TAILLES[saisie.taille] / facteur,
          }
          return changerPatron((p) => ({
            ...p,
            annotations: texte
              ? p.annotations.map((a) => (a.id === texte.id ? { ...a, ...contenu } : a))
              : [
                  ...p.annotations,
                  { ...contenu, id: crypto.randomUUID(), type: 'texte', page: vue.page, ...endroit },
                ],
          }))
        }}
        supprimer={() => enlever([texte!.id])}
        fermer={() => setFenetre(null)}
      />
    )
  }

  // --- Grille ---
  const grille = patron.grilles.find(
    (g) => g.page === vue.page && croiser(rectVersFeuille(vue, g.cadre, g.quart), ENTIER),
  )
  const cetteGrille = (f: (g: Grille) => Grille) =>
    modifier(projet.id, (p) => changerGrille(p, patron.id, grille!.id, f))
  const cadreEnPage = (r: Rect, g: Pick<Grille, 'quart'>) => rectVersPage(vue, r, g.quart)
  const placee =
    grille && mode?.type === 'cadre' && mode.grille === grille.id
      ? { ...grille, cadre: cadreEnPage(mode.cadre, grille) }
      : grille

  function formGrille() {
    return (
      <FormGrille
        grille={grille}
        rangProjet={projet.rang}
        valider={async (reglages) => {
          if (grille) {
            // Le rang en cours peut ne plus exister dans une grille plus petite.
            return cetteGrille((g) => {
              const suite = { ...g, ...reglages }
              const { rang } = position(g, projet.rang)
              return { ...allerAuRang(suite, rang), maille: Math.min(g.maille, Math.max(1, longueur(suite, rang))) }
            })
          }
          const cadre = { x: 0.1, y: 0.1, l: 0.8, h: 0.8 }
          const nouvelle: Grille = {
            ...reglages,
            id: crypto.randomUUID(),
            page: vue.page,
            quart: vue.quart,
            cadre: cadreEnPage(cadre, vue),
            rang: 1,
            maille: 1,
          }
          const reussi = await changerPatron((p) => ({ ...p, grilles: [...p.grilles, nouvelle] }))
          if (reussi) setMode({ type: 'cadre', grille: nouvelle.id, cadre })
          return reussi
        }}
        replacer={() => {
          setFenetre(null)
          setMode({
            type: 'cadre',
            grille: grille!.id,
            cadre: rectVersFeuille(vue, grille!.cadre, grille!.quart),
          })
        }}
        supprimer={() =>
          changerPatron((p) => ({ ...p, grilles: p.grilles.filter((g) => g.id !== grille!.id) }))
        }
        fermer={() => setFenetre(null)}
      />
    )
  }

  const visibles = patron.surligneurs.flatMap((s) => {
    if (s.page !== vue.page) return []
    const y = glisse?.id === s.id ? glisse.y : s.y
    const rect = croiser(rectVersFeuille(vue, { x: 0, y, l: 1, h: s.h }, s.quart), ENTIER)
    return rect ? [{ s, rect }] : []
  })
  const actif = visibles.find(({ s }) => s.id === choisi)?.s
  // Sur une page retournée, monter revient à descendre.
  const haut = actif && quart(vue.quart - actif.quart) === 2 ? 1 : -1
  const rappels = rappelsAuRang(projet.rappels, projet.rang)
  const partie = ouverte(projet)
  const erreur = source === 'erreur' || illisible
  const pret = rapport !== null && !erreur

  return (
    <div className="lecteur">
      <nav>
        <BoutonRetour vers={`#/projet/${projet.id}`} nom={projet.nom} />
        <h1>{patron.nom}</h1>
        <div className="zoom">
          <button type="button" aria-label="Dézoomer" disabled={zoom <= 1} onClick={() => zoomer(zoom / 1.4)}>
            −
          </button>
          <button
            type="button"
            aria-label="Zoomer"
            disabled={zoom >= ZOOM_MAX}
            onClick={() => zoomer(zoom * 1.4)}
          >
            +
          </button>
        </div>
      </nav>

      <div className="cadre" ref={cadre} onScroll={garder}>
        {erreur && (
          <p role="alert" className="message">
            Cette page ne peut pas être affichée. Vous pouvez supprimer ce patron et l'importer à
            nouveau.
          </p>
        )}
        {source === 'attente' && <p className="message">Ouverture du patron…</p>}
        <div
          className={mode ? 'feuille en-mode' : 'feuille'}
          ref={feuille}
          hidden={erreur || source === 'attente'}
          style={{ width: `${zoom * 100}%`, aspectRatio: `1 / ${rapport ?? 1.414}` }}
          onClick={(e) => {
            if (mode?.type === 'texte') {
              const r = e.currentTarget.getBoundingClientRect()
              const p = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }
              setMode(null)
              setFenetre({ type: 'texte', endroit: versPage(vue, p) })
            } else if (!(e.target instanceof HTMLButtonElement)) setChoisi(null)
          }}
        >
          {typeof source === 'object' && rapport !== null && rapportPage !== null && (
            <>
              <PagePatron
                key={vue.id}
                source={source}
                morceaux={morceauxDe(patron, vue)}
                rapport={rapport}
                largeur={largeurRendu}
                nom={`Page ${page} du patron`}
                surErreur={surErreur}
              />
              {placee && (
                <CalqueGrille
                  grille={placee}
                  feuille={vue}
                  rapport={rapport}
                  rangProjet={projet.rang}
                  quadrillage={mode?.type === 'cadre'}
                />
              )}
              {visibles.map(({ s, rect }) => (
                <button
                  key={s.id}
                  type="button"
                  className={s.id === choisi ? 'bande choisie' : 'bande'}
                  aria-label={`Surligneur ${s.couleur}`}
                  aria-pressed={s.id === choisi}
                  style={{
                    left: `${rect.x * 100}%`,
                    top: `${rect.y * 100}%`,
                    width: `${rect.l * 100}%`,
                    height: `${rect.h * 100}%`,
                    background: COULEURS[s.couleur],
                  }}
                  onClick={() => setChoisi(s.id)}
                  onPointerDown={(e) => saisir(e, s)}
                  onPointerMove={(e) => deplacer(e, s)}
                  onPointerUp={() => void lacher()}
                  onPointerCancel={() => void lacher()}
                />
              ))}
              {textes.map((t) => (
                <TextePose
                  key={t.id}
                  texte={t}
                  feuille={vue}
                  rapportPage={rapportPage}
                  ouvrir={() => setFenetre({ type: 'texte', texte: t, endroit: t })}
                  deplacer={(p) =>
                    changerPatron((x) => ({
                      ...x,
                      annotations: x.annotations.map((a) => (a.id === t.id ? { ...a, ...p } : a)),
                    }))
                  }
                />
              ))}
              <CalqueDessin
                key={`dessin-${vue.id}`}
                traits={traits}
                feuille={vue}
                rapport={rapport}
                rapportPage={rapportPage}
                outil={mode?.type === 'dessin' ? mode.outil : null}
                ajouter={dessiner}
                effacer={effacer}
              />
              {mode?.type === 'cadre' && (
                <CadreReglable
                  cadre={mode.cadre}
                  changer={(cadre) => setMode({ ...mode, cadre })}
                />
              )}
            </>
          )}
        </div>
      </div>

      <div className="barre">
        {mode ? (
          <>
            {mode.type === 'dessin' && (
              <div className="outils">
                <Encres
                  encre={mode.outil.type === 'trait' ? mode.outil.encre : null}
                  choisir={(encre: Encre) =>
                    choisirOutil({
                      type: 'trait',
                      encre,
                      taille: mode.outil.type === 'trait' ? mode.outil.taille : EPAISSEURS.moyen,
                    })
                  }
                />
                <button
                  type="button"
                  className="lien"
                  aria-pressed={mode.outil.type === 'gomme'}
                  onClick={() => choisirOutil({ type: 'gomme' })}
                >
                  Gomme
                </button>
              </div>
            )}
            <div className="outils">
              {mode.type === 'dessin' && (
                <>
                  <div className="epaisseurs" role="group" aria-label="Épaisseur">
                    {Object.entries(EPAISSEURS).map(([nom, taille]) => (
                      <button
                        key={nom}
                        type="button"
                        aria-label={`Trait ${nom}`}
                        aria-pressed={mode.outil.type === 'trait' && mode.outil.taille === taille}
                        disabled={mode.outil.type === 'gomme'}
                        onClick={() =>
                          mode.outil.type === 'trait' && choisirOutil({ ...mode.outil, taille })
                        }
                      >
                        <i style={{ height: `${taille * 750}px` }} />
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="lien"
                    disabled={gestes.length === 0}
                    onClick={() => void annulerGeste()}
                  >
                    Annuler
                  </button>
                </>
              )}
              {mode.type === 'texte' && <p>Touchez l'endroit où écrire.</p>}
              {mode.type === 'cadre' && <p>Placez les coins sur les bords de la grille.</p>}
              <button
                type="button"
                className="lien"
                onClick={async () => {
                  if (mode.type === 'cadre') {
                    const { cadre } = mode
                    if (!(await cetteGrille((g) => ({ ...g, cadre: cadreEnPage(cadre, g) })))) return
                  }
                  setMode(null)
                }}
              >
                {mode.type === 'texte' ? 'Annuler' : 'Terminé'}
              </button>
            </div>
          </>
        ) : actif ? (
          <>
            <div className="outils">
              {(Object.keys(COULEURS) as Couleur[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  className="pastille"
                  aria-label={`Couleur ${c}`}
                  aria-pressed={actif.couleur === c}
                  style={{ background: COULEURS[c] }}
                  onClick={() => {
                    setCouleur(c)
                    void changer(actif.id, (s) => ({ ...s, couleur: c }))
                  }}
                />
              ))}
              <button type="button" className="lien" onClick={() => setChoisi(null)}>
                Terminé
              </button>
            </div>
            <div className="outils">
              <Outil nom="Monter d'une ligne" signe="↑" agir={() => changer(actif.id, (s) => ({ ...s, y: s.y + haut * s.h }))} />
              <Outil nom="Descendre d'une ligne" signe="↓" agir={() => changer(actif.id, (s) => ({ ...s, y: s.y - haut * s.h }))} />
              <Outil nom="Plus fin" signe="−" agir={() => changer(actif.id, (s) => ({ ...s, h: s.h - PAS_EPAISSEUR }))} />
              <Outil nom="Plus épais" signe="+" agir={() => changer(actif.id, (s) => ({ ...s, h: s.h + PAS_EPAISSEUR }))} />
              <button
                type="button"
                className="lien danger"
                onClick={() =>
                  void changerPatron((p) => ({
                    ...p,
                    surligneurs: p.surligneurs.filter((s) => s.id !== actif.id),
                  }))
                }
              >
                Supprimer
              </button>
            </div>
          </>
        ) : (
          <>
            {feuilles.length > 1 && (
              <div className="pages">
                <Outil nom="Page précédente" signe="←" inactif={page === 1} agir={() => allerPage(page - 1)} />
                <span>
                  {page} / {feuilles.length}
                </span>
                <Outil
                  nom="Page suivante"
                  signe="→"
                  inactif={page === feuilles.length}
                  agir={() => allerPage(page + 1)}
                />
              </div>
            )}
            <BarreIcones
              boutons={[
                { icone: 'surligner', nom: 'Surligner', inactif: !pret, agir: () => void surligner() },
                { icone: 'ecrire', nom: 'Écrire', inactif: !pret, agir: () => setMode({ type: 'texte' }) },
                { icone: 'dessiner', nom: 'Dessiner', inactif: !pret, agir: commencerDessin },
                { icone: 'grille', nom: 'Grille', inactif: !pret, agir: () => setFenetre({ type: 'grille' }) },
                { icone: 'signets', nom: 'Signets', inactif: !pret, agir: () => setFenetre({ type: 'signets' }) },
                {
                  icone: 'pages',
                  nom: 'Pages',
                  inactif: typeof source !== 'object',
                  agir: () => window.location.assign(`#/projet/${projet.id}/patron/${patron.id}/pages`),
                },
              ]}
            />
            {grille && pret && (
              <SuiviGrille
                grille={grille}
                rangProjet={projet.rang}
                avancer={(pas) => void modifier(projet.id, (p) => avancer(p, patron.id, grille.id, pas))}
                aller={(rang) => void cetteGrille((g) => allerAuRang(g, rang))}
              />
            )}
          </>
        )}
        {rappels.length > 0 && (
          <p className="rappel" role="status">
            {rappels.map((r) => r.texte).join(', ')}
          </p>
        )}
        <div className="rangs">
          <button
            type="button"
            className="moins"
            aria-label="Rang précédent"
            disabled={projet.rang === 0}
            onClick={() => void modifier(projet.id, (p) => fixerRang(p, p.rang - 1))}
          >
            −
          </button>
          <p aria-live="polite">
            {projet.parties.length > 0 && (
              <small>
                {partie.nom}
                {partie.pieces > 1 && ` ${partie.piece}/${partie.pieces}`}
              </small>
            )}
            Rang <strong>{projet.rang}</strong>
          </p>
          <button
            type="button"
            className="plus"
            aria-label="Rang suivant"
            disabled={partieFinie(projet)}
            onClick={() => void modifier(projet.id, (p) => rangSuivant(p))}
          >
            +
          </button>
        </div>
      </div>

      {fenetre?.type === 'texte' && formTexte(fenetre)}
      {fenetre?.type === 'grille' && formGrille()}
      {fenetre?.type === 'signets' && (
        <Signets
          patron={patron}
          aller={allerSignet}
          poser={(nom) => {
            const signet = {
              id: crypto.randomUUID(),
              nom,
              page: vue.page,
              ...versPage(vue, pointVisible()),
            }
            return changerPatron((p) => ({ ...p, signets: [...p.signets, signet] }))
          }}
          modifier={(id, nom) =>
            changerPatron((p) => ({
              ...p,
              signets: p.signets.flatMap((s) =>
                s.id !== id ? s : nom === null ? [] : { ...s, nom },
              ),
            }))
          }
          fermer={() => setFenetre(null)}
        />
      )}
    </div>
  )
}

function SuiviGrille(props: {
  grille: Grille
  rangProjet: number
  avancer: (pas: 1 | -1) => void
  aller: (rang: number) => void
}) {
  const { grille } = props
  const { rang, maille } = position(grille, props.rangProjet)
  const dernier = nombreRangs(grille)
  const libre = grille.debut === null
  const fini = rang > dernier
  return (
    <div className="suivi">
      {libre && (
        <Outil nom="Grille : rang précédent" signe="«" inactif={rang <= 1} agir={() => props.aller(rang - 1)} />
      )}
      <Outil nom="Maille précédente" signe="‹" inactif={rang <= 1 && maille <= 1} agir={() => props.avancer(-1)} />
      <p role="status">
        {rang < 1 ? (
          `Grille à partir du rang ${grille.debut}`
        ) : fini ? (
          'Grille terminée'
        ) : (
          <>
            Grille : rang <strong>{rang}</strong>/{dernier}, {grille.mode === 'c2c' ? 'carré' : 'maille'}{' '}
            <strong>{maille}</strong>/{longueur(grille, rang)}
          </>
        )}
      </p>
      <Outil nom="Maille suivante" signe="›" inactif={fini || rang < 1} agir={() => props.avancer(1)} />
      {libre && (
        <Outil nom="Grille : rang suivant" signe="»" inactif={fini} agir={() => props.aller(rang + 1)} />
      )}
    </div>
  )
}
