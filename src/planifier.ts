/**
 * Installer une version recharge la page. On attend donc que l'app passe en
 * arrière-plan, pour ne jamais interrompre un rang en cours.
 */
export function planifier(installer: () => void, doc: Document = document) {
  if (doc.visibilityState === 'hidden') {
    installer()
    return
  }
  const verifier = () => {
    if (doc.visibilityState !== 'hidden') return
    doc.removeEventListener('visibilitychange', verifier)
    installer()
  }
  doc.addEventListener('visibilitychange', verifier)
}
