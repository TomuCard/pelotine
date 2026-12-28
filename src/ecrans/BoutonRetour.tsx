/** Mène à la page du dessus, même si l'app a été ouverte directement ici. */
export function BoutonRetour({ vers = '#/', nom = 'Mes projets' }: { vers?: string; nom?: string }) {
  return (
    <a className="retour" href={vers} aria-label={`Retour à ${nom}`}>
      <svg
        viewBox="0 0 24 24"
        width="24"
        height="24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M19 12H5M11 6l-6 6 6 6" />
      </svg>
    </a>
  )
}
