import { useEffect, useState, type FormEvent } from 'react'
import type { Projet } from '../compteurs'
import type { CreationComplete } from '../creations'
import { resumer } from '../parties'
import { useSaisie } from '../saisie'
import {
  ErreurSauvegarde,
  exporter,
  lireDerniereCopie,
  lireSauvegarde,
  noterCopie,
  trier,
  trierCreations,
  type ProjetComplet,
  type Tri,
  type TriCreations,
} from '../sauvegarde'
import { trierStock, type TriStock } from '../stock'
import {
  enregistrerArticles,
  enregistrerCreations,
  importerProjets,
  lireCreations,
  lireStock,
  lireTout,
  useStockage,
} from '../stockage'
import { telecharger } from '../utiliser'
import { BoutonRetour } from './BoutonRetour'
import { PanneauDrive } from './PanneauDrive'

const compter = (n: number) => (n > 1 ? `${n} projets` : `${n} projet`)
const compterArticles = (n: number) => (n > 1 ? `${n} articles du stock` : `${n} article du stock`)
const compterCreations = (n: number) => (n > 1 ? `${n} patrons écrits` : `${n} patron écrit`)
const taille = (octets: number) =>
  octets < 1_000_000
    ? `${Math.ceil(octets / 1000)} ko`
    : `${(octets / 1_000_000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`

/** Ce que contient une copie, comparé à cet appareil. */
interface Choix {
  projets: Tri
  stock: TriStock
  creations: TriCreations
}
const VIDE = { nouveaux: [], differents: [] }

export function Sauvegarde({ projets }: { projets: Projet[] }) {
  // Une mise à jour ne doit pas couper le choix d'un fichier.
  useSaisie()
  const [tri, setTri] = useState<Choix | null>(null)
  const { stock, creations } = useStockage()
  const articles = stock.filter((a) => !a.supprime).length
  const ecrits = creations.filter((c) => !c.supprime).length
  return (
    <>
      <nav>
        <BoutonRetour />
      </nav>
      <main>
        <h1>Sauvegarde</h1>
        <PanneauDrive
          projets={projets}
          restaurer={(complets) => setTri({ projets: trier(complets, projets), stock: VIDE, creations: VIDE })}
        />
        {projets.length + articles + ecrits > 0 && (
          <Copier nombre={projets.length} articles={articles} ecrits={ecrits} />
        )}
        <Restaurer projets={projets} tri={tri} setTri={setTri} />
      </main>
    </>
  )
}

/** Le choix peut venir d'une archive Drive, affichée plus haut dans la page. */
const montrer = (e: HTMLElement | null) => e?.scrollIntoView?.({ block: 'center' })

/** Sur iPhone, une app installée passe par le menu Partager pour ranger un fichier. */
function partageable(fichier: File) {
  return 'standalone' in navigator && navigator.canShare?.({ files: [fichier] })
}

function Copier({ nombre, articles, ecrits }: { nombre: number; articles: number; ecrits: number }) {
  const [pret, setPret] = useState<{ fichier: File; date: number } | 'erreur' | null>(null)
  const [derniere, setDerniere] = useState(lireDerniereCopie)

  // Préparé d'avance : le navigateur n'accepte l'enregistrement que juste après un appui.
  useEffect(() => {
    let abandonne = false
    async function preparer() {
      const date = Date.now()
      const contenu = await exporter(await lireTout(), await lireStock(), await lireCreations(), date)
      const nom = `pelotine-${new Date(date).toLocaleDateString('sv')}.zip`
      if (!abandonne) setPret({ fichier: new File([contenu], nom, { type: contenu.type }), date })
    }
    preparer().catch(() => {
      if (!abandonne) setPret('erreur')
    })
    return () => {
      abandonne = true
    }
  }, [])

  async function enregistrerFichier(fichier: File, date: number) {
    if (partageable(fichier)) {
      try {
        await navigator.share({ files: [fichier] })
      } catch {
        return // Partage annulé : rien n'a été enregistré.
      }
    } else {
      telecharger(fichier)
    }
    noterCopie(date)
    setDerniere(date)
  }

  return (
    <section>
      <h2>Copie dans un fichier</h2>
      <p>
        Un seul fichier contient {compter(nombre)}, avec les compteurs, les photos et les patrons
        {ecrits > 0 && `, ainsi que ${compterCreations(ecrits)}`}
        {articles > 0 && ', et votre stock'}.
        Rangez-le ailleurs que sur cet appareil, par exemple dans votre Drive ou vos e-mails.
      </p>
      {pret === 'erreur' ? (
        <p role="alert" className="danger">
          La copie n'a pas pu être préparée. Fermez l'app, rouvrez-la, puis réessayez.
        </p>
      ) : (
        <button
          type="button"
          className="bouton"
          disabled={!pret}
          onClick={() => pret && void enregistrerFichier(pret.fichier, pret.date)}
        >
          {pret ? `Enregistrer le fichier (${taille(pret.fichier.size)})` : 'Préparation…'}
        </button>
      )}
      <p className="discret" role="status">
        {derniere === null
          ? 'Aucune copie pour le moment.'
          : `Dernière copie : ${new Date(derniere).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })}.`}
      </p>
    </section>
  )
}

function Restaurer(props: {
  projets: Projet[]
  tri: Choix | null
  setTri: (tri: Choix | null) => void
}) {
  const { projets, tri, setTri } = props
  const { stock, creations } = useStockage()
  const [message, setMessage] = useState<{ texte: string; erreur: boolean } | null>(null)
  const [occupe, setOccupe] = useState(false)

  async function ouvrir(champ: HTMLInputElement) {
    const fichier = champ.files?.[0]
    if (!fichier) return
    setTri(null)
    setMessage(null)
    setOccupe(true)
    try {
      const contenu = await lireSauvegarde(fichier)
      setTri({
        projets: trier(contenu.projets, projets),
        stock: trierStock(contenu.stock, stock),
        creations: trierCreations(contenu.creations, creations),
      })
    } catch (e) {
      const texte =
        e instanceof ErreurSauvegarde ? e.message : "Ce fichier n'a pas pu être ouvert."
      setMessage({ texte, erreur: true })
    }
    setOccupe(false)
    // Permet de choisir à nouveau le même fichier.
    champ.value = ''
  }

  async function valider(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!tri) return
    const remplacer = new FormData(e.currentTarget).get('conflit') === 'fichier'
    const choisir = <T,>({ nouveaux, differents }: { nouveaux: T[]; differents: T[] }) =>
      remplacer ? [...nouveaux, ...differents] : nouveaux
    const choisis = choisir(tri.projets)
    const articles = choisir(tri.stock)
    const ecrits = choisir(tri.creations)
    setOccupe(true)
    const reussi =
      (choisis.length === 0 || (await importerProjets(choisis))) &&
      (articles.length === 0 || (await enregistrerArticles(articles))) &&
      (ecrits.length === 0 || (await enregistrerCreations(ecrits)))
    setOccupe(false)
    if (!reussi) return
    setTri(null)
    setMessage({
      texte:
        choisis.length + articles.length + ecrits.length === 0
          ? "Rien n'a été changé."
          : `Restauré : ${[
              choisis.length > 0 && compter(choisis.length),
              ecrits.length > 0 && compterCreations(ecrits.length),
              articles.length > 0 && compterArticles(articles.length),
            ]
              .filter(Boolean)
              .join(', ')}.`,
      erreur: false,
    })
  }

  const differents = tri ? tri.projets.differents.length + tri.stock.differents.length + tri.creations.differents.length : 0

  return (
    <section>
      <h2>Restaurer une copie</h2>
      <label>
        Fichier de sauvegarde Pelotine
        <input
          type="file"
          accept=".zip,application/zip"
          disabled={occupe}
          onChange={(e) => void ouvrir(e.target)}
        />
      </label>
      {message && (
        <p role={message.erreur ? 'alert' : 'status'} className={message.erreur ? 'danger' : ''}>
          {message.texte}
        </p>
      )}
      {tri && (
        <form className="tri" onSubmit={valider} ref={montrer}>
          <h3>Contenu de la sauvegarde</h3>
          <Noms titre="À ajouter" complets={tri.projets.nouveaux} />
          <Noms titre="Déjà à jour" complets={tri.projets.identiques} />
          <Noms titre="Différents sur cet appareil" complets={tri.projets.differents} />
          {tri.creations.nouveaux.length > 0 && (
            <p>Patrons écrits à ajouter : {nomsCreations(tri.creations.nouveaux)}</p>
          )}
          {tri.creations.differents.length > 0 && (
            <p>Patrons écrits différents : {nomsCreations(tri.creations.differents)}</p>
          )}
          {tri.stock.nouveaux.length > 0 && (
            <p>À ajouter au stock : {tri.stock.nouveaux.map((a) => a.nom).join(', ')}</p>
          )}
          {tri.stock.differents.length > 0 && (
            <p>Différents dans le stock : {tri.stock.differents.map((a) => a.nom).join(', ')}</p>
          )}
          {differents > 0 && (
            <fieldset>
              <legend>Pour ce qui est différent</legend>
              <label className="choix">
                <input type="radio" name="conflit" value="appareil" defaultChecked />
                Garder ceux de cet appareil
              </label>
              <label className="choix">
                <input type="radio" name="conflit" value="fichier" />
                Les remplacer par ceux du fichier
              </label>
            </fieldset>
          )}
          {tri.projets.nouveaux.length + tri.stock.nouveaux.length + tri.creations.nouveaux.length + differents > 0 ? (
            <button className="bouton" disabled={occupe}>
              Restaurer
            </button>
          ) : (
            <p>Il n'y a rien à restaurer.</p>
          )}
        </form>
      )}
    </section>
  )
}

const nomsCreations = (liste: CreationComplete[]) => liste.map((c) => c.creation.nom).join(', ')

function Noms({ titre, complets }: { titre: string; complets: ProjetComplet[] }) {
  if (complets.length === 0) return null
  return (
    <div>
      <strong>{titre}</strong>
      <ul>
        {complets.map(({ projet }) => (
          <li key={projet.id}>
            {projet.nom}, {resumer(projet).toLowerCase()}
          </li>
        ))}
      </ul>
    </div>
  )
}
