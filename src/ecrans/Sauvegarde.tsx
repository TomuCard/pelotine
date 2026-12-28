import { useEffect, useState, type FormEvent } from 'react'
import type { Projet } from '../compteurs'
import { useSaisie } from '../saisie'
import {
  ErreurSauvegarde,
  exporter,
  lireDerniereCopie,
  lireSauvegarde,
  noterCopie,
  trier,
  type ProjetComplet,
  type Tri,
} from '../sauvegarde'
import { importerProjets, lireTout } from '../stockage'
import { PanneauDrive } from './PanneauDrive'

const compter = (n: number) => (n > 1 ? `${n} projets` : `${n} projet`)
const taille = (octets: number) =>
  octets < 1_000_000
    ? `${Math.ceil(octets / 1000)} ko`
    : `${(octets / 1_000_000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`

export function Sauvegarde({ projets }: { projets: Projet[] }) {
  // Une mise à jour ne doit pas couper le choix d'un fichier.
  useSaisie()
  const [tri, setTri] = useState<Tri | null>(null)
  return (
    <>
      <nav>
        <a href="#/">Mes projets</a>
      </nav>
      <main>
        <h1>Sauvegarde</h1>
        <PanneauDrive
          projets={projets}
          restaurer={(complets) => setTri(trier(complets, projets))}
        />
        {projets.length > 0 && <Copier nombre={projets.length} />}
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

function Copier({ nombre }: { nombre: number }) {
  const [pret, setPret] = useState<{ fichier: File; date: number } | 'erreur' | null>(null)
  const [derniere, setDerniere] = useState(lireDerniereCopie)

  // Préparé d'avance : le navigateur n'accepte l'enregistrement que juste après un appui.
  useEffect(() => {
    let abandonne = false
    async function preparer() {
      const date = Date.now()
      const contenu = await exporter(await lireTout(), date)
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
      const url = URL.createObjectURL(fichier)
      const lien = document.createElement('a')
      lien.href = url
      lien.download = fichier.name
      lien.click()
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    }
    noterCopie(date)
    setDerniere(date)
  }

  return (
    <section>
      <h2>Copie dans un fichier</h2>
      <p>
        Un seul fichier contient {compter(nombre)}, avec les compteurs, les photos et les patrons.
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
  tri: Tri | null
  setTri: (tri: Tri | null) => void
}) {
  const { projets, tri, setTri } = props
  const [message, setMessage] = useState<{ texte: string; erreur: boolean } | null>(null)
  const [occupe, setOccupe] = useState(false)

  async function ouvrir(champ: HTMLInputElement) {
    const fichier = champ.files?.[0]
    if (!fichier) return
    setTri(null)
    setMessage(null)
    setOccupe(true)
    try {
      setTri(trier(await lireSauvegarde(fichier), projets))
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
    const choisis: ProjetComplet[] = [...tri.nouveaux, ...(remplacer ? tri.differents : [])]
    setOccupe(true)
    const reussi = choisis.length === 0 || (await importerProjets(choisis))
    setOccupe(false)
    if (!reussi) return
    setTri(null)
    setMessage({
      texte:
        choisis.length === 0
          ? "Rien n'a été changé."
          : `${compter(choisis.length)} ${choisis.length > 1 ? 'restaurés' : 'restauré'}.`,
      erreur: false,
    })
  }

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
          <Noms titre="À ajouter" complets={tri.nouveaux} />
          <Noms titre="Déjà à jour" complets={tri.identiques} />
          <Noms titre="Différents sur cet appareil" complets={tri.differents} />
          {tri.differents.length > 0 && (
            <fieldset>
              <legend>Pour les projets différents</legend>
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
          {tri.nouveaux.length + tri.differents.length > 0 ? (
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

function Noms({ titre, complets }: { titre: string; complets: ProjetComplet[] }) {
  if (complets.length === 0) return null
  return (
    <div>
      <strong>{titre}</strong>
      <ul>
        {complets.map(({ projet }) => (
          <li key={projet.id}>
            {projet.nom}, rang {projet.rang}
          </li>
        ))}
      </ul>
    </div>
  )
}
