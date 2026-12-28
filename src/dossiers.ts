import type { Projet } from './compteurs'

const comparer = new Intl.Collator('fr', { sensitivity: 'base', numeric: true }).compare

/** Un dossier existe tant qu'un projet s'y trouve. */
export const listerDossiers = (projets: Projet[]) =>
  [...new Set(projets.map((p) => p.dossier).filter(Boolean))].sort(comparer)

/** Projets rangés par dossier, sans changer leur ordre. Ceux sans dossier viennent en premier. */
export const grouper = (projets: Projet[]) =>
  ['', ...listerDossiers(projets)]
    .map((dossier) => ({ dossier, projets: projets.filter((p) => p.dossier === dossier) }))
    .filter((g) => g.projets.length > 0)

/** Pour chercher sans tenir compte des accents ni des majuscules. */
export const simplifier = (s: string) =>
  s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export interface Filtre {
  recherche: string
  /** null : tous. */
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
