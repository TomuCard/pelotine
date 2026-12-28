import { useInstallation } from '../useInstallation'
import { BoutonRetour } from './BoutonRetour'

export function Aide() {
  const { installee, installer } = useInstallation()
  return (
    <>
      <nav>
        <BoutonRetour />
      </nav>
      <main>
        <h1>Installer Pelotine</h1>
        {installee ? (
          <p>L'app est installée. Les nouvelles versions s'installeront toutes seules.</p>
        ) : (
          <>
            {installer && (
              <button type="button" className="bouton" onClick={installer}>
                Installer l'app
              </button>
            )}
            <h2>Sur Android, avec Chrome ou Firefox</h2>
            <ol>
              <li>Ouvrez le menu ⋮ du navigateur.</li>
              <li>Touchez « Ajouter à l'écran d'accueil » ou « Installer ».</li>
            </ol>
            <h2>Sur iPhone, avec Safari</h2>
            <ol>
              <li>Touchez le bouton Partager.</li>
              <li>Touchez « Sur l'écran d'accueil », puis « Ajouter ».</li>
            </ol>
          </>
        )}
      </main>
    </>
  )
}
