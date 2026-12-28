import { GUIDES } from '../navigateur'
import { useInstallation } from '../useInstallation'
import { BoutonRetour } from './BoutonRetour'
import { Etapes } from './Etapes'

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
            {(Object.keys(GUIDES) as (keyof typeof GUIDES)[]).map((guide) => (
              <section key={guide}>
                <h2>{GUIDES[guide].nom}</h2>
                <Etapes guide={guide} />
              </section>
            ))}
          </>
        )}
      </main>
    </>
  )
}
