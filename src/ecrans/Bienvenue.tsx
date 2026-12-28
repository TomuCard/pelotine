import { useState, type ReactNode } from 'react'
import { lireEtape, noterEtape, type Etape } from '../bienvenue'
import { connecter, useDrive } from '../drive/connexion'
import { lireNavigateur } from '../navigateur'
import { useInstallation } from '../useInstallation'
import { BoutonTheme } from './BoutonTheme'
import { Etapes } from './Etapes'
import { useGooglePret } from './PanneauDrive'

/** Guide un nouveau visiteur sur téléphone. `children` : l'accueil, une fois le guide passé. */
export function Bienvenue({ children }: { children: ReactNode }) {
  const { installee, aOuvrir } = useInstallation()
  const [navigateur] = useState(lireNavigateur)
  const [etape, setEtape] = useState(lireEtape)

  function passer(suivante: Etape) {
    noterEtape(suivante)
    setEtape(suivante)
    window.scrollTo(0, 0)
  }

  if (etape === 'fini' || (navigateur === 'ordinateur' && !installee)) return children
  const installation = etape === 'installer' && (!installee || aOuvrir)

  return (
    <>
      <header className="accueil">
        <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="" width="56" height="56" />
        <h1>Pelotine</h1>
        <BoutonTheme />
      </header>
      <main>
        {installation ? (
          <Installer navigateur={navigateur} passer={() => passer('google')} />
        ) : (
          <Google passer={() => passer('fini')} />
        )}
      </main>
    </>
  )
}

function Installer(props: { navigateur: ReturnType<typeof lireNavigateur>; passer: () => void }) {
  const { navigateur, passer } = props
  const { installer, aOuvrir } = useInstallation()

  if (aOuvrir) {
    return (
      <>
        <h2>Pelotine est installée</h2>
        <p>Fermez cette page, puis ouvrez Pelotine depuis sa nouvelle icône.</p>
        <button type="button" className="lien" onClick={passer}>
          Continuer dans le navigateur
        </button>
      </>
    )
  }

  if (navigateur === 'integre') {
    return (
      <>
        <h2>Ouvrez cette page dans votre navigateur</h2>
        <p>
          Elle est affichée dans une autre app, où Pelotine ne peut pas s'installer. Dans le menu de
          cette app, choisissez « Ouvrir dans le navigateur ».
        </p>
        <button type="button" className="lien" onClick={passer}>
          Continuer ici
        </button>
      </>
    )
  }

  return (
    <>
      <h2>Installez Pelotine sur votre téléphone</h2>
      <p>
        Pelotine suit vos projets de crochet et de tricot, même sans connexion. Elle est gratuite et
        s'installe depuis cette page.
      </p>
      {installer ? (
        <button type="button" className="bouton" onClick={installer}>
          Installer l'app
        </button>
      ) : (
        navigateur !== 'ordinateur' && <Etapes guide={navigateur} />
      )}
      <p>Ouvrez ensuite Pelotine depuis sa nouvelle icône.</p>
      {navigateur === 'iphone' && (
        <p className="info">
          Installez l'app avant de créer vos projets : elle ne retrouve pas ce qui a été créé dans
          le navigateur.
        </p>
      )}
      <div className="actions">
        <button type="button" className="lien" onClick={passer}>
          Continuer sans installer
        </button>
        <a className="lien" href="#/aide">
          Autre navigateur
        </a>
      </div>
    </>
  )
}

function Google({ passer }: { passer: () => void }) {
  const drive = useDrive()
  useGooglePret(!drive.autorise)
  return (
    <>
      <h2>Sauvegardez vos projets</h2>
      <p>
        Avec un compte Google, vos projets sont copiés dans votre propre Drive. Vous les retrouvez
        si vous changez de téléphone.
      </p>
      <ol>
        <li>Touchez le bouton, puis choisissez votre compte.</li>
        <li>Google affiche « tomucard.github.io » : c'est l'adresse de Pelotine.</li>
        <li>Acceptez l'accès demandé. Pelotine ne voit que son espace réservé, pas vos fichiers.</li>
      </ol>
      {drive.erreur && (
        <p role="alert" className="danger">
          {drive.erreur}
        </p>
      )}
      <button type="button" className="bouton" onClick={() => void connecter()}>
        Se connecter avec Google
      </button>
      <button type="button" className="lien" onClick={passer}>
        Plus tard
      </button>
      <p className="discret">Vous pourrez le faire à tout moment depuis « Sauvegarde ».</p>
    </>
  )
}
