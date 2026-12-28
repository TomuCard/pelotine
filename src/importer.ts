import { PATRON_VIDE, type Patron } from './patrons'
import { reduire } from './photo'

/** Assez fin pour lire un petit texte en zoomant. */
const COTE_PAGE = 2600

export class ErreurImport extends Error {}

const estPdf = (f: File) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name)

export async function importer(fichiers: File[], nom: string) {
  if (fichiers.length === 0) throw new ErreurImport('Choisissez un PDF ou des photos.')
  const commun = { id: crypto.randomUUID(), nom, ...PATRON_VIDE }

  if (fichiers.some(estPdf)) {
    if (fichiers.length > 1) {
      throw new ErreurImport('Choisissez un seul PDF, ou seulement des photos.')
    }
    // Copie en mémoire : le fichier d'origine peut être déplacé ou supprimé.
    const pdf = new Blob([await fichiers[0].arrayBuffer()], { type: 'application/pdf' })
    // PDF.js est lourd : il n'est chargé que si on s'en sert.
    const { ouvrirPdf, protegeParMotDePasse } = await import('./pdf')
    try {
      const ouvert = await ouvrirPdf(pdf)
      const patron: Patron = { ...commun, type: 'pdf', pages: ouvert.pdf.numPages }
      ouvert.fermer()
      return { patron, pages: [pdf] }
    } catch (erreur) {
      throw new ErreurImport(
        protegeParMotDePasse(erreur)
          ? "Ce PDF est protégé par un mot de passe. Pelotine ne peut pas l'ouvrir."
          : 'Ce PDF est illisible. Il est peut-être abîmé.',
      )
    }
  }

  const pages: Blob[] = []
  for (const fichier of fichiers) {
    try {
      pages.push(await reduire(fichier, COTE_PAGE))
    } catch {
      throw new ErreurImport(`« ${fichier.name} » n'est pas une photo lisible.`)
    }
  }
  const patron: Patron = { ...commun, type: 'photos', pages: pages.length }
  return { patron, pages }
}
