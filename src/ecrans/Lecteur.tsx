import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as PointeurReact,
} from 'react'
import { fixerRang, rappelsAuRang, type Projet } from '../compteurs'
import { lireEcranAllume, useEcranAllume } from '../ecranAllume'
import {
  borner,
  changerSurligneur,
  COULEURS,
  type Couleur,
  type Patron,
  type Surligneur,
} from '../patrons'
import { lirePages, modifier } from '../stockage'
import { garderVue, lireVue } from '../vue'
import { PagePatron, type Source } from './PagePatron'

const ZOOM_MAX = 6
const EPAISSEUR = 0.022
const PAS_EPAISSEUR = 0.004

type Chargement = Source | 'attente' | 'erreur'

function useSource(patron: string, type: Patron['type']): Chargement {
  const [source, setSource] = useState<Chargement>('attente')
  useEffect(() => {
    let abandonne = false
    let liberer = () => {}
    async function charger() {
      const pages = await lirePages(patron)
      if (!pages) throw new Error('Fichier absent')
      if (type === 'photos') {
        if (abandonne) return
        const urls = pages.map((p) => URL.createObjectURL(p))
        liberer = () => urls.forEach((u) => URL.revokeObjectURL(u))
        setSource({ type, urls })
        return
      }
      const { ouvrirPdf } = await import('../pdf')
      const { pdf, fermer } = await ouvrirPdf(pages[0])
      if (abandonne) return fermer()
      liberer = fermer
      setSource({ type, pdf })
    }
    charger().catch(() => {
      if (!abandonne) setSource('erreur')
    })
    return () => {
      abandonne = true
      liberer()
    }
  }, [patron, type])
  return source
}

export default function Lecteur({ projet, patron }: { projet: Projet; patron: Patron }) {
  const source = useSource(patron.id, patron.type)
  const [depart] = useState(() => {
    const vue = lireVue(patron.id)
    return { ...vue, page: Math.min(Math.max(1, vue.page), patron.pages) }
  })
  const [page, setPage] = useState(depart.page)
  const [zoom, setZoom] = useState(depart.zoom)
  const [rapport, setRapport] = useState<number | null>(null)
  const [illisible, setIllisible] = useState(false)
  const [choisi, setChoisi] = useState<string | null>(null)
  const [couleur, setCouleur] = useState<Couleur>('jaune')
  const [glisse, setGlisse] = useState<{ id: string; y: number } | null>(null)
  const cadre = useRef<HTMLDivElement>(null)
  const feuille = useRef<HTMLDivElement>(null)
  useEcranAllume(lireEcranAllume())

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
    setIllisible(false)
    cadre.current?.scrollTo(0, 0)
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
    const ecart = (t: TouchList) =>
      Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)
    const poser = (e: TouchEvent) => {
      debut = e.touches.length === 2 ? { ecart: ecart(e.touches), zoom: zoomActuel.current } : null
    }
    const bouger = (e: TouchEvent) => {
      if (!debut || e.touches.length !== 2) return
      e.preventDefault()
      const { left, top } = c.getBoundingClientRect()
      zoomer(
        (debut.zoom * ecart(e.touches)) / debut.ecart,
        (e.touches[0].clientX + e.touches[1].clientX) / 2 - left,
        (e.touches[0].clientY + e.touches[1].clientY) / 2 - top,
      )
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

  async function surligner() {
    const c = cadre.current!
    const hauteur = feuille.current!.offsetHeight
    // Au milieu de ce qui est visible.
    const milieu = c.scrollTop + Math.min(c.clientHeight, hauteur) / 2
    const nouveau = borner({
      id: crypto.randomUUID(),
      page,
      y: milieu / hauteur - EPAISSEUR / 2,
      h: EPAISSEUR,
      couleur,
    })
    if (await changerPatron((p) => ({ ...p, surligneurs: [...p.surligneurs, nouveau] }))) {
      setChoisi(nouveau.id)
    }
  }

  const prise = useRef<{ departY: number; y: number } | null>(null)
  function saisir(e: PointeurReact<HTMLButtonElement>, s: Surligneur) {
    e.currentTarget.setPointerCapture(e.pointerId)
    prise.current = { departY: e.clientY, y: s.y }
    setChoisi(s.id)
  }
  function deplacer(e: PointeurReact<HTMLButtonElement>, s: Surligneur) {
    if (!prise.current) return
    const y = prise.current.y + (e.clientY - prise.current.departY) / feuille.current!.offsetHeight
    setGlisse({ id: s.id, y: borner({ ...s, y }).y })
  }
  async function lacher() {
    prise.current = null
    if (!glisse) return
    await changer(glisse.id, (s) => ({ ...s, y: glisse.y }))
    setGlisse(null)
  }

  const visibles = patron.surligneurs.filter((s) => s.page === page)
  const actif = visibles.find((s) => s.id === choisi)
  const rappels = rappelsAuRang(projet.rappels, projet.rang)
  const surErreur = useCallback(() => setIllisible(true), [])
  const erreur = source === 'erreur' || illisible

  return (
    <div className="lecteur">
      <nav>
        <a href={`#/projet/${projet.id}`} aria-label={`Retour à ${projet.nom}`}>
          Retour
        </a>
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
          className="feuille"
          ref={feuille}
          hidden={erreur || source === 'attente'}
          style={{ width: `${zoom * 100}%`, aspectRatio: `1 / ${rapport ?? 1.414}` }}
          onClick={(e) => {
            if (!(e.target instanceof HTMLButtonElement)) setChoisi(null)
          }}
        >
          {typeof source === 'object' && (
            <PagePatron
              key={page}
              source={source}
              page={page}
              largeur={largeurRendu}
              surRapport={setRapport}
              surErreur={surErreur}
            />
          )}
          {rapport !== null &&
            visibles.map((s) => (
              <button
                key={s.id}
                type="button"
                className={s.id === choisi ? 'bande choisie' : 'bande'}
                aria-label={`Surligneur ${s.couleur}`}
                aria-pressed={s.id === choisi}
                style={{
                  top: `${(glisse?.id === s.id ? glisse.y : s.y) * 100}%`,
                  height: `${s.h * 100}%`,
                  background: COULEURS[s.couleur],
                }}
                onClick={() => setChoisi(s.id)}
                onPointerDown={(e) => saisir(e, s)}
                onPointerMove={(e) => deplacer(e, s)}
                onPointerUp={() => void lacher()}
                onPointerCancel={() => void lacher()}
              />
            ))}
        </div>
      </div>

      <div className="barre">
        {actif ? (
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
              <Outil nom="Monter d'une ligne" signe="↑" agir={() => changer(actif.id, (s) => ({ ...s, y: s.y - s.h }))} />
              <Outil nom="Descendre d'une ligne" signe="↓" agir={() => changer(actif.id, (s) => ({ ...s, y: s.y + s.h }))} />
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
          <div className="outils">
            <button
              type="button"
              className="lien"
              disabled={rapport === null || erreur}
              onClick={() => void surligner()}
            >
              Surligner une ligne
            </button>
            {patron.pages > 1 && (
              <div className="pages">
                <Outil nom="Page précédente" signe="←" inactif={page === 1} agir={() => allerPage(page - 1)} />
                <span>
                  {page} / {patron.pages}
                </span>
                <Outil nom="Page suivante" signe="→" inactif={page === patron.pages} agir={() => allerPage(page + 1)} />
              </div>
            )}
          </div>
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
            Rang <strong>{projet.rang}</strong>
          </p>
          <button
            type="button"
            className="plus"
            aria-label="Rang suivant"
            onClick={() => void modifier(projet.id, (p) => fixerRang(p, p.rang + 1))}
          >
            +
          </button>
        </div>
      </div>
    </div>
  )
}

function Outil(props: { nom: string; signe: string; agir: () => unknown; inactif?: boolean }) {
  return (
    <button
      type="button"
      className="outil"
      aria-label={props.nom}
      disabled={props.inactif}
      onClick={() => void props.agir()}
    >
      {props.signe}
    </button>
  )
}
