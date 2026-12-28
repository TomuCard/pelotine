import { useEffect, useRef, type ReactNode } from 'react'

/** Fenêtre modale : le navigateur gère le focus et la touche Échap. */
export function Dialogue(props: { titre: string; fermer: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialogue = ref.current!
    dialogue.showModal()
    return () => dialogue.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={props.titre}
      onCancel={(e) => {
        e.preventDefault()
        props.fermer()
      }}
    >
      <h2>{props.titre}</h2>
      {props.children}
    </dialog>
  )
}
