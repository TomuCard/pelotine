import { useEffect, useState } from 'react'
import type { Projet } from '../compteurs'
import {
  connecter,
  deconnecter,
  joursArchives,
  oublierConflits,
  ouvrirArchive,
  resteASauvegarder,
  useDrive,
} from '../drive/connexion'
import { preparerGoogle } from '../drive/google'
import type { ProjetComplet } from '../sauvegarde'
import { useStockage } from '../stockage'

const UN_JOUR = 86_400_000

const quand = (date: number) =>
  new Date(date).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })

/** Charge le bouton de Google d'avance, seulement quand il peut servir. */
export function useGooglePret(utile: boolean) {
  useEffect(() => {
    if (utile && navigator.onLine) preparerGoogle().catch(() => {})
  }, [utile])
}

/** Résumé affiché sur l'accueil quand la sauvegarde Drive est active. */
export function EtatSauvegarde({ projets }: { projets: Projet[] }) {
  const drive = useDrive()
  const [ouverture] = useState(Date.now)
  useGooglePret(!drive.autorise)
  const { stock, creations } = useStockage()
  const reste = resteASauvegarder({ projets, stock, creations }, drive)
  const ancienne = drive.derniere === null || ouverture - drive.derniere > UN_JOUR
  // Sans autorisation, l'appareil ignore ce qui a changé ailleurs.
  const aVerifier = !drive.occupe && !drive.autorise
  const alerte = aVerifier || drive.erreur !== null || drive.conflits.length > 0 || (reste && ancienne)

  return (
    <div className={alerte ? 'info' : 'discret'}>
      <p role="status">
        {drive.occupe
          ? 'Synchronisation avec Google Drive en cours…'
          : drive.derniere === null
            ? "Rien n'est encore sauvegardé sur Google Drive."
            : `Dernière synchronisation avec Google Drive : ${quand(drive.derniere)}.`}
        {!drive.occupe && reste && ' Des changements restent à envoyer.'}
      </p>
      {aVerifier && (
        <p>
          Vos autres appareils ont peut-être une version plus récente. Google demande un appui pour
          la récupérer.
        </p>
      )}
      {drive.erreur && <p role="alert">{drive.erreur}</p>}
      {drive.conflits.length > 0 && (
        <p>
          Modifié sur deux appareils à la fois : {drive.conflits.join(', ')}. L'autre version est
          gardée à côté, avec la mention « autre appareil ».{' '}
          <button type="button" className="lien" onClick={oublierConflits}>
            Compris
          </button>
        </p>
      )}
      {!drive.occupe && (!drive.autorise || drive.erreur) && (
        <button type="button" className="ajout" onClick={() => void connecter()}>
          Synchroniser
        </button>
      )}
    </div>
  )
}

export function PanneauDrive(props: {
  projets: Projet[]
  restaurer: (complets: ProjetComplet[]) => void
}) {
  const drive = useDrive()
  useGooglePret(!drive.autorise)

  if (!drive.active) {
    return (
      <section>
        <h2>Google Drive</h2>
        <p>
          Vos projets et votre stock sont copiés dans votre propre Google Drive et se retrouvent sur tous vos
          appareils. Pelotine ne voit que son espace réservé, pas vos autres fichiers.
        </p>
        {drive.erreur && (
          <p role="alert" className="danger">
            {drive.erreur}
          </p>
        )}
        <button type="button" className="bouton" onClick={() => void connecter()}>
          Se connecter avec Google
        </button>
      </section>
    )
  }

  return (
    <section>
      <h2>Google Drive</h2>
      {drive.compte && <p>Compte : {drive.compte}</p>}
      <EtatSauvegarde projets={props.projets} />
      {drive.autorise && !drive.occupe && !drive.erreur && (
        <button type="button" className="ajout" onClick={() => void connecter()}>
          Synchroniser
        </button>
      )}
      {drive.autorise && <Archives restaurer={props.restaurer} />}
      <button type="button" className="lien" onClick={deconnecter}>
        Se déconnecter de Google
      </button>
    </section>
  )
}

function Archives({ restaurer }: { restaurer: (complets: ProjetComplet[]) => void }) {
  const [jours, setJours] = useState<string[] | null>(null)
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState(false)

  async function essayer(action: () => Promise<void>) {
    setOccupe(true)
    setErreur(false)
    try {
      await action()
    } catch {
      setErreur(true)
    }
    setOccupe(false)
  }

  return (
    <div className="archives">
      {jours === null ? (
        <button
          type="button"
          className="lien"
          disabled={occupe}
          onClick={() => void essayer(async () => setJours(await joursArchives()))}
        >
          Voir les sauvegardes précédentes
        </button>
      ) : jours.length === 0 ? (
        <p>Aucune sauvegarde précédente pour le moment.</p>
      ) : (
        <>
        <p className="discret">Elles contiennent les projets, pas le stock.</p>
        <ul>
          {jours.map((jour) => (
            <li key={jour}>
              <button
                type="button"
                className="lien"
                disabled={occupe}
                onClick={() => void essayer(async () => restaurer(await ouvrirArchive(jour)))}
              >
                {new Date(`${jour}T12:00`).toLocaleDateString('fr-FR', { dateStyle: 'full' })}
              </button>
            </li>
          ))}
        </ul>
        </>
      )}
      {occupe && <p role="status">Chargement…</p>}
      {erreur && (
        <p role="alert" className="danger">
          Les sauvegardes précédentes n'ont pas pu être lues. Réessayez.
        </p>
      )}
    </div>
  )
}
