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
      {visible ? euros(centimes) : <span className="floute">{euros(8888)}</span>}
    </button>
  )
}
