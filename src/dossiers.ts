import type { Projet } from './compteurs'

const comparer = new Intl.Collator('fr', { sensitivity: 'base', numeric: true }).compare

/** Un dossier existe tant qu'un projet s'y trouve. */
export const listerDossiers = (projets: Projet[]) =>
  [...new Set(projets.map((p) => p.dossier).filter(Boolean))].sort(comparer)

const simplifier = (s: string) =>
  s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export interface Filtre {
  recherche: string
  /** null : tous ; chaîne vide : projets sans dossier. */
  dossier: string | null
}

/** Chaque mot cherché doit se trouver quelque part, sans tenir compte des accents. */
export function filtrer(projets: Projet[], { recherche, dossier }: Filtre) {
  const mots = simplifier(recherche).split(/\s+/).filter(Boolean)
  return projets.filter((p) => {
    if (dossier !== null && p.dossier !== dossier) return false
    const contenu = simplifier(
      [p.nom, p.dossier, p.fil, p.outil, p.notes, ...p.patrons.map((x) => x.nom)].join(' '),
    )
    return mots.every((mot) => contenu.includes(mot))
  })
}
