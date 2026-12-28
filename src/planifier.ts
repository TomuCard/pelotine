/**
 * Installer une version recharge la page. On attend donc que l'app passe en
 * arrière-plan, sans formulaire ouvert, pour ne rien interrompre ni effacer.
 */
export function planifier(
  installer: () => void,
  occupe: () => boolean = () => false,
  doc: Document = document,
) {
  const pret = () => doc.visibilityState === 'hidden' && !occupe()
  if (pret()) {
    installer()
    return
  }
  const verifier = () => {
    if (!pret()) return
    doc.removeEventListener('visibilitychange', verifier)
    installer()
  }
  doc.addEventListener('visibilitychange', verifier)
}
