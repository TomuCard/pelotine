/** Unités, tailles et épaisseurs de fil : données et fonctions pures. */

export const UNITES = {
  cm: { nom: 'Centimètres', court: 'cm', vers: 'pouces', facteur: 1 / 2.54 },
  pouces: { nom: 'Pouces (inches)', court: 'pouces', vers: 'cm', facteur: 2.54 },
  m: { nom: 'Mètres', court: 'm', vers: 'yards', facteur: 1 / 0.9144 },
  yards: { nom: 'Yards', court: 'yards', vers: 'm', facteur: 0.9144 },
  g: { nom: 'Grammes', court: 'g', vers: 'onces', facteur: 1 / 28.349523125 },
  onces: { nom: 'Onces (oz)', court: 'onces', vers: 'g', facteur: 28.349523125 },
} as const
export type Unite = keyof typeof UNITES

export const convertir = (valeur: number, de: Unite) => valeur * UNITES[de].facteur

export interface Taille {
  mm: number
  us: string
  uk: string
}

const tailles = (lignes: [number, string, string][]): Taille[] =>
  lignes.map(([mm, us, uk]) => ({ mm, us, uk }))

/**
 * Tailles américaines : Craft Yarn Council. Numéros britanniques, anciens :
 * tableaux de Garnstudio et de Black Sheep Wools. Vide : pas d'équivalent.
 */
export const TAILLES: Record<'Crochets' | 'Aiguilles', Taille[]> = {
  Crochets: tailles([
    [2, '', '14'],
    [2.25, 'B-1', '13'],
    [2.5, '', '12'],
    [2.75, 'C-2', ''],
    [3, '', '11'],
    [3.25, 'D-3', '10'],
    [3.5, 'E-4', '9'],
    [3.75, 'F-5', ''],
    [4, 'G-6', '8'],
    [4.5, '7', '7'],
    [5, 'H-8', '6'],
    [5.5, 'I-9', '5'],
    [6, 'J-10', '4'],
    [6.5, 'K-10½', '3'],
    [7, '', '2'],
    [8, 'L-11', '0'],
    [9, 'M/N-13', '00'],
    [10, 'N/P-15', '000'],
    [15, 'P/Q', ''],
    [16, 'Q', ''],
    [19, 'S', ''],
  ]),
  Aiguilles: tailles([
    [1.5, '000', ''],
    [1.75, '00', ''],
    [2, '0', '14'],
    [2.25, '1', '13'],
    [2.5, '', ''],
    [2.75, '2', '12'],
    [3, '', '11'],
    [3.25, '3', '10'],
    [3.5, '4', ''],
    [3.75, '5', '9'],
    [4, '6', '8'],
    [4.5, '7', '7'],
    [5, '8', '6'],
    [5.5, '9', '5'],
    [6, '10', '4'],
    [6.5, '10½', '3'],
    [7, '', '2'],
    [7.5, '', '1'],
    [8, '11', '0'],
    [9, '13', '00'],
    [10, '15', '000'],
    [12.75, '17', ''],
    [15, '19', ''],
    [19, '35', ''],
    [25, '50', ''],
  ]),
}

export interface Epaisseur {
  numero: number
  nom: string
  /** Noms lus sur les étiquettes et dans les patrons. */
  etiquettes: string
  /** Mailles jersey sur 10 cm, puis aiguilles en mm. */
  jersey: string
  aiguilles: string
  /** Mailles serrées sur 10 cm, puis crochet en mm. */
  serrees: string | null
  crochet: string
}

/** Repères du Craft Yarn Council (numéro inscrit sur beaucoup de pelotes). */
export const EPAISSEURS: Epaisseur[] = [
  { numero: 0, nom: 'Dentelle', etiquettes: 'Lace', jersey: '33 à 40', aiguilles: '1,5 à 2,25', serrees: null, crochet: '1,4 à 2,25' },
  { numero: 1, nom: 'Très fin', etiquettes: 'Fingering, Sock, Super Fine', jersey: '27 à 32', aiguilles: '2,25 à 3,25', serrees: '21 à 32', crochet: '2,25 à 3,25' },
  { numero: 2, nom: 'Fin', etiquettes: 'Sport, Fine', jersey: '23 à 26', aiguilles: '3,25 à 3,75', serrees: '16 à 20', crochet: '3,5 à 4,5' },
  { numero: 3, nom: 'Léger', etiquettes: 'DK, Light Worsted', jersey: '21 à 24', aiguilles: '3,75 à 4,5', serrees: '12 à 17', crochet: '4,5 à 5,5' },
  { numero: 4, nom: 'Moyen', etiquettes: 'Worsted, Aran, Medium', jersey: '16 à 20', aiguilles: '4,5 à 5,5', serrees: '11 à 14', crochet: '5,5 à 6,5' },
  { numero: 5, nom: 'Épais', etiquettes: 'Bulky, Chunky', jersey: '12 à 15', aiguilles: '5,5 à 8', serrees: '8 à 11', crochet: '6,5 à 9' },
  { numero: 6, nom: 'Très épais', etiquettes: 'Super Bulky', jersey: '7 à 11', aiguilles: '8 à 12,75', serrees: '7 à 9', crochet: '9 à 15' },
  { numero: 7, nom: 'Géant', etiquettes: 'Jumbo, Roving', jersey: '6 ou moins', aiguilles: '12,75 et plus', serrees: '6 ou moins', crochet: '15 et plus' },
]

/** Pelotes à prévoir en remplaçant le fil d'un patron, à métrage égal. */
export function pelotesDeRemplacement(pelotes: number, metresPatron: number, metresFil: number) {
  const metres = pelotes * metresPatron
  // Sans arrondi, 3 × 0,1 mètre demanderait une pelote de trop.
  return { metres, pelotes: Math.ceil(Number((metres / metresFil).toFixed(6))) }
}
