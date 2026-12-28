const TRACES = {
  surligner: 'M4 20h16M6 14l8-10 4 3-8 10-4 1z',
  ecrire: 'M5 6V4h14v2M12 4v16M9 20h6',
  dessiner: 'M3 18c4-9 7-12 9-10s-4 8-1 9 5-4 10-5',
  grille: 'M4 4h16v16H4zM4 9.3h16M4 14.6h16M9.3 4v16M14.6 4v16',
  signets: 'M7 4h10v16l-5-4-5 4z',
  pages: 'M8 3h11v14H8zM5 7v14h11',
  tourner: 'M19 12a7 7 0 1 1-2-5M17 3v4h-4',
  recadrer: 'M7 2v15h15M2 7h15v15',
  couper: 'M3 12h3M10 12h4M18 12h3M5 3h14v5H5zM5 16h14v5H5z',
  assembler: 'M4 4h7v16H4zM13 4h7v16h-7z',
  deplacer: 'M8 7l-5 5 5 5M16 7l5 5-5 5M3 12h18',
  retirer: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',
} as const

export interface Bouton {
  icone: keyof typeof TRACES
  nom: string
  agir: () => void
  inactif?: boolean
}

export function BarreIcones({ boutons }: { boutons: Bouton[] }) {
  return (
    <div className="icones">
      {boutons.map((b) => (
        <button key={b.icone} type="button" disabled={b.inactif} onClick={b.agir}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={TRACES[b.icone]} />
          </svg>
          {b.nom}
        </button>
      ))}
    </div>
  )
}

export function Outil(props: {
  nom: string
  signe: string
  agir: () => unknown
  inactif?: boolean
}) {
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
