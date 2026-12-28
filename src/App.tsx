import { useInstallation } from './useInstallation'

export function App() {
  const { installee, installer } = useInstallation()

  return (
    <>
      <header>
        <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="" width="112" height="112" />
        <h1>Pelotine</h1>
        <p>Suivez vos projets de crochet et de tricot, rang après rang.</p>
      </header>

      <main>
        <section>
          <h2>Bientôt ici</h2>
          <p>
            Pelotine est en construction. Vos projets, vos compteurs de rangs et vos patrons
            arriveront dans les prochaines versions.
          </p>
        </section>

        {installee ? (
          <section>
            <h2>L'app est installée</h2>
            <p>Les nouvelles versions s'installeront toutes seules.</p>
          </section>
        ) : (
          <section>
            <h2>Installer Pelotine</h2>
            {installer && (
              <button type="button" onClick={installer}>
                Installer l'app
              </button>
            )}
            <h3>Sur Android, avec Chrome</h3>
            <ol>
              <li>Ouvrez le menu ⋮ en haut à droite.</li>
              <li>Touchez « Ajouter à l'écran d'accueil » ou « Installer l'application ».</li>
            </ol>
            <h3>Sur iPhone, avec Safari</h3>
            <ol>
              <li>Touchez le bouton Partager.</li>
              <li>Touchez « Sur l'écran d'accueil », puis « Ajouter ».</li>
            </ol>
          </section>
        )}
      </main>

      <footer>
        <a href={`${import.meta.env.BASE_URL}confidentialite.html`}>Confidentialité</a>
        <a href="https://github.com/TomuCard/pelotine">Code source</a>
      </footer>
    </>
  )
}
