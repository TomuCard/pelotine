/**
 * Le projet garde une seule phrase, comme « Crochet 4 mm » : les projets et les
 * sauvegardes d'avant les boutons restent valables tels quels.
 */
export const OUTILS = ['Crochet', 'Aiguilles'] as const
export type Outil = (typeof OUTILS)[number]

export interface ChoixOutil {
  type: Outil | null
  taille: string
}

export function lireOutil(phrase: string): ChoixOutil {
  for (const type of OUTILS) {
    const debut = phrase.slice(0, type.length)
    const reste = phrase.slice(type.length)
    if (debut.toLowerCase() === type.toLowerCase() && (reste === '' || /^\s/.test(reste))) {
      return { type, taille: reste.trim() }
    }
  }
  return { type: null, taille: phrase }
}

export const ecrireOutil = ({ type, taille }: ChoixOutil) =>
  [type, taille].filter(Boolean).join(' ')
