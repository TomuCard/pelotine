import { useCallback, useEffect, useRef, useState } from 'react'
import type { Projet } from '../compteurs'
import {
  assembler,
  couper,
  deplacer,
  feuillesDe,
  morceauxDe,
  rapportFeuille,
  recadrer,
  retablir,
  retirer,
  tourner,
} from '../feuilles'
import { ENTIER, type Rect } from '../geometrie'
import type { Patron } from '../patrons'
import { useSaisie } from '../saisie'
import { useRapport, useSource } from '../source'
import { modifier } from '../stockage'
import { garderVue, lireVue } from '../vue'
import { BarreIcones, Outil } from './BarreIcones'
import { CadreReglable } from './CadreReglable'
import { Dialogue } from './Dialogue'
import { PagePatron } from './PagePatron'

type Mode =
  | { type: 'recadrer'; cadre: Rect }
  | { type: 'couper'; sens: 'hauteur' | 'largeur'; a: number }
  | { type: 'deplacer' }

/** Tourner, recadrer, couper, assembler et ranger les pages. Les fichiers ne changent jamais. */
export default function Retouche({ projet, patron }: { projet: Projet; patron: Patron }) {
  // Une mise à jour ferait perdre la possibilité d'annuler.
  useSaisie()
  const source = useSource(patron.id, patron.type)
  const [page, setPage] = useState(() => lireVue(patron.id).page)
  const [mode, setMode] = useState<Mode | null>(null)
  const [fenetre, setFenetre] = useState<'assembler' | 'retablir' | null>(null)
  const [avant, setAvant] = useState<Patron[]>([])
  const [illisible, setIllisible] = useState(false)
  const surErreur = useCallback(() => setIllisible(true), [])

  const feuilles = feuillesDe(patron)
  const numero = Math.min(Math.max(1, page), feuilles.length)
  const vue = feuilles[numero - 1]
  const suivante = feuilles.at(numero)
  const rapportPage = useRapport(source, patron, vue.page, surErreur)
  const rapportSuivante = useRapport(source, patron, suivante?.page)
  const rapport = rapportPage === null ? null : rapportFeuille(vue, rapportPage)

  function aller(n: number) {
    setPage(n)
    setMode(null)
    setIllisible(false)
    // La lecture reprendra sur cette page, depuis le haut.
    garderVue(patron.id, { page: n, zoom: 1, x: 0, y: 0 })
  }

  // --- La page entière tient dans l'écran ---
  const zone = useRef<HTMLDivElement>(null)
  const [place, setPlace] = useState({ l: 0, h: 0 })
  useEffect(() => {
    const observateur = new ResizeObserver(([e]) =>
      setPlace({ l: e.contentRect.width, h: e.contentRect.height }),
    )
    observateur.observe(zone.current!)
    return () => observateur.disconnect()
  }, [])
  const largeur = rapport === null ? 0 : Math.floor(Math.min(place.l, place.h / rapport))

  const ecrire = (f: (p: Patron) => Patron) =>
    modifier(projet.id, (p) => ({
      ...p,
      patrons: p.patrons.map((x) => (x.id === patron.id ? f(x) : x)),
    }))
  async function appliquer(f: (p: Patron) => Patron, destination = numero) {
    if (!(await ecrire(f))) return
    setAvant((liste) => [...liste, patron])
    aller(destination)
  }
  async function annuler() {
    const dernier = avant.at(-1)
    if (!dernier || !(await ecrire(() => dernier))) return
    setAvant((liste) => liste.slice(0, -1))
    aller(Math.min(numero, feuillesDe(dernier).length))
  }

  const coller = (sens: 'dessous' | 'droite') => {
    setFenetre(null)
    void appliquer((p) => assembler(p, vue.id, sens, [rapportPage!, rapportSuivante!]))
  }

  const erreur = source === 'erreur' || illisible
  const pret = rapport !== null && !erreur

  return (
    <div className="lecteur">
      <nav>
        <a href={`#/projet/${projet.id}/patron/${patron.id}`}>Terminé</a>
        <h1>Retoucher les pages</h1>
        <button type="button" className="lien" disabled={avant.length === 0 || mode !== null} onClick={() => void annuler()}>
          Annuler
        </button>
      </nav>

      <div className="cadre retouche">
        <div className="zone" ref={zone}>
          {erreur && (
            <p role="alert" className="message">
              Cette page ne peut pas être affichée.
            </p>
          )}
          {source === 'attente' && <p className="message">Ouverture du patron…</p>}
          {typeof source === 'object' && rapport !== null && !erreur && (
            <div className="feuille" style={{ width: largeur, height: largeur * rapport }}>
              <PagePatron
                key={vue.id}
                source={source}
                morceaux={morceauxDe(patron, vue)}
                rapport={rapport}
                largeur={largeur}
                nom={`Page ${numero} du patron`}
                surErreur={surErreur}
              />
              {mode?.type === 'recadrer' && (
                <CadreReglable
                  voile
                  cadre={mode.cadre}
                  changer={(cadre) => setMode({ type: 'recadrer', cadre })}
                />
              )}
              {mode?.type === 'couper' && (
                <Coupe mode={mode} changer={(a) => setMode({ ...mode, a })} />
              )}
            </div>
          )}
        </div>
      </div>

      <div className="barre">
        {mode ? (
          <>
            {mode.type === 'couper' && (
              <div className="outils">
                <p>Glissez la ligne où couper.</p>
                <button
                  type="button"
                  className="lien"
                  onClick={() =>
                    setMode({ ...mode, a: 0.5, sens: mode.sens === 'hauteur' ? 'largeur' : 'hauteur' })
                  }
                >
                  {mode.sens === 'hauteur' ? 'Couper de haut en bas' : 'Couper en travers'}
                </button>
              </div>
            )}
            {mode.type === 'recadrer' && (
              <div className="outils">
                <p>Placez les coins autour de ce que vous voulez garder.</p>
              </div>
            )}
            {mode.type === 'deplacer' ? (
              <div className="outils">
                <Outil
                  nom="Mettre cette page plus tôt"
                  signe="←"
                  inactif={numero === 1}
                  agir={() => appliquer((p) => deplacer(p, vue.id, -1), numero - 1).then(() => setMode(mode))}
                />
                <p>
                  Page {numero} sur {feuilles.length}
                </p>
                <Outil
                  nom="Mettre cette page plus tard"
                  signe="→"
                  inactif={numero === feuilles.length}
                  agir={() => appliquer((p) => deplacer(p, vue.id, 1), numero + 1).then(() => setMode(mode))}
                />
                <button type="button" className="lien" onClick={() => setMode(null)}>
                  Terminé
                </button>
              </div>
            ) : (
              <div className="duo">
                <button type="button" className="ajout" onClick={() => setMode(null)}>
                  Annuler
                </button>
                <button
                  type="button"
                  className="bouton"
                  onClick={() =>
                    void appliquer((p) =>
                      mode.type === 'recadrer'
                        ? recadrer(p, vue.id, mode.cadre)
                        : couper(p, vue.id, mode.sens, mode.a),
                    )
                  }
                >
                  {mode.type === 'recadrer' ? 'Recadrer' : 'Couper'}
                </button>
              </div>
            )}
          </>
        ) : (
          <>
            {feuilles.length > 1 && (
              <div className="pages">
                <Outil nom="Page précédente" signe="←" inactif={numero === 1} agir={() => aller(numero - 1)} />
                <span>
                  {numero} / {feuilles.length}
                </span>
                <Outil nom="Page suivante" signe="→" inactif={!suivante} agir={() => aller(numero + 1)} />
              </div>
            )}
            <BarreIcones
              boutons={[
                { icone: 'tourner', nom: 'Tourner', inactif: !pret, agir: () => void appliquer((p) => tourner(p, vue.id)) },
                { icone: 'recadrer', nom: 'Recadrer', inactif: !pret, agir: () => setMode({ type: 'recadrer', cadre: ENTIER }) },
                { icone: 'couper', nom: 'Couper', inactif: !pret, agir: () => setMode({ type: 'couper', sens: 'hauteur', a: 0.5 }) },
                { icone: 'assembler', nom: 'Coller', inactif: !pret || rapportSuivante === null, agir: () => setFenetre('assembler') },
                { icone: 'deplacer', nom: 'Déplacer', inactif: feuilles.length < 2, agir: () => setMode({ type: 'deplacer' }) },
                {
                  icone: 'retirer',
                  nom: 'Retirer',
                  inactif: feuilles.length < 2,
                  agir: () => void appliquer((p) => retirer(p, vue.id), Math.min(numero, feuilles.length - 1)),
                },
              ]}
            />
            <button
              type="button"
              className="lien retablir"
              disabled={patron.feuilles.length === 0}
              onClick={() => setFenetre('retablir')}
            >
              Revenir aux pages d'origine
            </button>
          </>
        )}
      </div>

      {fenetre === 'assembler' && (
        <Dialogue titre="Coller la page suivante" fermer={() => setFenetre(null)}>
          <p>Les pages {numero} et {numero + 1} n'en feront plus qu'une, pratique pour une grille coupée en deux.</p>
          <button type="button" className="bouton" onClick={() => coller('droite')}>
            À droite de cette page
          </button>
          <button type="button" className="bouton" onClick={() => coller('dessous')}>
            En dessous de cette page
          </button>
          <button type="button" className="lien" onClick={() => setFenetre(null)}>
            Annuler
          </button>
        </Dialogue>
      )}
      {fenetre === 'retablir' && (
        <Dialogue titre="Revenir aux pages d'origine ?" fermer={() => setFenetre(null)}>
          <p>
            Toutes les pages importées reviennent, entières et dans l'ordre.
            {patron.assemblages.length > 0 &&
              ' Ce que vous avez ajouté sur des pages collées sera supprimé.'}
          </p>
          <button
            type="button"
            className="bouton"
            onClick={() => {
              setFenetre(null)
              void appliquer(retablir, 1)
            }}
          >
            Revenir aux pages d'origine
          </button>
          <button type="button" className="lien" onClick={() => setFenetre(null)}>
            Garder mes retouches
          </button>
        </Dialogue>
      )}
    </div>
  )
}

function Coupe(props: { mode: Extract<Mode, { type: 'couper' }>; changer: (a: number) => void }) {
  const { sens, a } = props.mode
  const enHauteur = sens === 'hauteur'
  const borne = (v: number) => Math.min(0.95, Math.max(0.05, v))
  const prise = useRef<number | null>(null)
  const doigt = (e: React.PointerEvent) => {
    const r = e.currentTarget.parentElement!.getBoundingClientRect()
    return enHauteur ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width
  }
  return (
    <button
      type="button"
      className={enHauteur ? 'coupe' : 'coupe debout'}
      aria-label="Ligne de coupe"
      style={enHauteur ? { top: `${a * 100}%` } : { left: `${a * 100}%` }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        prise.current = a - doigt(e)
      }}
      onPointerMove={(e) => {
        if (prise.current !== null) props.changer(borne(doigt(e) + prise.current))
      }}
      onPointerUp={() => (prise.current = null)}
      onPointerCancel={() => (prise.current = null)}
      onKeyDown={(e) => {
        const pas = { ArrowUp: -0.005, ArrowLeft: -0.005, ArrowDown: 0.005, ArrowRight: 0.005 }[e.key]
        if (!pas) return
        e.preventDefault()
        props.changer(borne(a + pas))
      }}
    />
  )
}
