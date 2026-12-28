/** Passer d'un patron écrit dans l'app à un patron de projet. */
import type { Creation } from './creations'
import type { Grille } from './grilles'
import { PATRON_VIDE, type Patron } from './patrons'
import type { PdfCreation } from './pdfCreation'
import { completerCreation } from './stockage'

export const SENS = {
  allerRetour: 'Rang par rang, en aller-retour',
  rond: 'En rond, toujours dans le même sens',
  c2c: 'C2C, en diagonale de coin à coin',
} as const
export type Sens = keyof typeof SENS

export async function fabriquerPdf(creation: Creation): Promise<PdfCreation> {
  // Les outils de PDF sont lourds : ils ne sont chargés que si on s'en sert.
  const { chargerPolices, creerPdf } = await import('./pdfCreation')
  return creerPdf(await completerCreation(creation), await chargerPolices())
}

/** Le projet garde sa propre copie : changer la création ensuite ne la modifie pas. */
export function enPatron(nom: string, { pages, grilles }: PdfCreation, sens: Sens, rangProjet: number): Patron {
  return {
    ...PATRON_VIDE,
    id: crypto.randomUUID(),
    nom,
    type: 'pdf',
    pages,
    grilles: grilles.map(
      ({ page, cadre, colonnes, rangs }): Grille => ({
        id: crypto.randomUUID(),
        page,
        cadre,
        quart: 0,
        colonnes,
        rangs,
        mode: sens === 'c2c' ? 'c2c' : 'rangs',
        coin: 'bas-droite',
        allerRetour: sens !== 'rond',
        // Avec plusieurs grilles, on ne sait pas laquelle suit les rangs du projet.
        debut: grilles.length === 1 ? rangProjet + 1 : null,
        rang: 1,
        maille: 1,
      }),
    ),
  }
}

/** Sur ordinateur et sur Android, le navigateur télécharge ; sur iPhone, on passe par Partager. */
export function telecharger(fichier: File) {
  const url = URL.createObjectURL(fichier)
  const lien = document.createElement('a')
  lien.href = url
  lien.download = fichier.name
  lien.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
