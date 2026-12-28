import { euros } from '../laines'

/** Un montant flouté jusqu'à ce qu'on appuie dessus. */
export function Montant(props: { centimes: number; visible: boolean; basculer: () => void }) {
  const { centimes, visible } = props
  return (
    <button
      type="button"
      className="montant"
      aria-label={visible ? `${euros(centimes)}, masquer` : 'Montant masqué, afficher'}
      onClick={props.basculer}
    >
      {/* Sous le flou, un faux montant : ni sa longueur ni ses formes ne trahissent le vrai. */}
      {visible ? (
        euros(centimes)
      ) : (
        <>
          <span className="floute">{euros(8888)}</span>
          <OeilBarre />
        </>
      )}
    </button>
  )
}

function OeilBarre() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z" />
      <circle cx="12" cy="12" r="2.8" />
      <path d="M4 20 20 4" />
    </svg>
  )
}
