import { useEffect, useRef, useState } from 'react'

/** Largeur d'un élément, suivie quand l'écran tourne. */
export function useLargeur<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [largeur, setLargeur] = useState(0)
  useEffect(() => {
    if (!ref.current || typeof ResizeObserver === 'undefined') return
    const observateur = new ResizeObserver(([e]) => setLargeur(Math.floor(e.contentRect.width)))
    observateur.observe(ref.current)
    return () => observateur.disconnect()
  }, [])
  return [ref, largeur] as const
}
