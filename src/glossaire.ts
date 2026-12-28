import { simplifier } from './dossiers'

export type Technique = 'crochet' | 'tricot' | 'les deux'

export interface Terme {
  /** Vide quand le terme s'écrit toujours en entier. */
  abr: string
  nom: string
  sens: string
  technique: Technique
}

const terme = (technique: Technique) => ([abr, nom, sens]: [string, string, string]): Terme => ({
  abr,
  nom,
  sens,
  technique,
})

export const GLOSSAIRE: Terme[] = [
  ...(
    [
      ['ml', 'maille en l’air', 'Un jeté tiré à travers la boucle du crochet. Une suite de mailles en l’air forme la chaînette de départ. Aussi écrit « m. air ».'],
      ['mc', 'maille coulée', 'Piquer, faire un jeté et le tirer d’un coup à travers la maille et la boucle. Sert à fermer un tour ou à se déplacer.'],
      ['ms', 'maille serrée', 'Piquer, ramener une boucle, puis faire un jeté et le tirer à travers les 2 boucles.'],
      ['db', 'demi-bride', 'Faire un jeté, piquer, ramener une boucle, puis tirer un jeté à travers les 3 boucles d’un coup.'],
      ['b', 'bride', 'Faire un jeté, piquer, ramener une boucle, puis écouler les boucles 2 par 2, en 2 fois. Aussi écrit « br ».'],
      ['dbl b', 'double bride', 'Comme une bride, mais avec 2 jetés avant de piquer : on écoule 2 boucles, 3 fois. Aussi écrit « DB » ou « dbr », à ne pas confondre avec la demi-bride.'],
      ['tb', 'triple bride', 'Comme une bride, mais avec 3 jetés avant de piquer : on écoule 2 boucles, 4 fois.'],
      ['ch', 'chaînette', 'Suite de mailles en l’air sur laquelle on crochète le premier rang.'],
      ['', 'cercle magique', 'Boucle réglable dans laquelle on crochète le premier tour, puis que l’on serre pour fermer le trou. Aussi appelé anneau magique.'],
      ['', 'arceau', 'Petit arc de mailles en l’air. On pique souvent dessous, et non dans les mailles.'],
      ['BAV', 'brin avant', 'Piquer seulement sous le brin de la maille le plus proche de soi.'],
      ['BAR', 'brin arrière', 'Piquer seulement sous le brin de la maille le plus éloigné de soi. Donne un effet de côte.'],
      ['', 'maille en relief', 'Piquer autour du pied de la maille du rang précédent, par l’avant ou par l’arrière, au lieu de piquer dedans.'],
      ['', 'mailles rabattues ensemble', 'Garder la dernière boucle de chaque maille sur le crochet, puis tout fermer avec un seul jeté.'],
      ['', 'picot', 'Petite pointe décorative : quelques mailles en l’air, fermées par une maille coulée dans la première.'],
      ['', 'point d’écrevisse', 'Mailles serrées crochetées à l’envers du sens habituel, pour une bordure torsadée.'],
      ['', 'C2C, coin à coin', 'Ouvrage fait de petits carrés, en diagonale, d’un coin au coin opposé.'],
      ['', 'carré granny', 'Carré crocheté en rond depuis le centre, avec des groupes de brides.'],
    ] as [string, string, string][]
  ).map(terme('crochet')),
  ...(
    [
      ['end', 'maille endroit', 'Fil derrière : piquer de gauche à droite, à l’avant de la maille, et ramener le fil.'],
      ['env', 'maille envers', 'Fil devant : piquer de droite à gauche, à l’avant de la maille, et ramener le fil.'],
      ['aig', 'aiguille', 'Désigne aussi le contenu d’une aiguille : « finir l’aig » veut dire finir le rang.'],
      ['aig aux', 'aiguille auxiliaire', 'Petite aiguille, aussi appelée aiguille à torsade, qui garde des mailles en attente pendant que l’on tricote les suivantes.'],
      ['2 m ens', '2 mailles ensemble', 'Tricoter 2 mailles comme une seule. À l’endroit, la diminution penche à droite.'],
      ['SS', 'surjet simple', 'Glisser 1 maille, tricoter la suivante à l’endroit, puis rabattre la maille glissée par-dessus. La diminution penche à gauche.'],
      ['SD', 'surjet double', 'Glisser 1 maille, tricoter 2 mailles ensemble, puis rabattre la maille glissée par-dessus. Enlève 2 mailles.'],
      ['GGT', 'glisser, glisser, tricoter', 'Glisser 2 mailles une par une, à l’endroit, puis les tricoter ensemble par l’arrière. La diminution penche à gauche.'],
      ['m gl', 'maille glissée', 'Passer la maille d’une aiguille à l’autre sans la tricoter. Aussi écrit « gl ».'],
      ['m lis', 'maille lisière', 'Première ou dernière maille du rang, traitée à part pour un bord net.'],
      ['m torse', 'maille torse', 'Piquer dans le brin arrière de la maille, ce qui la croise.'],
      ['', 'augmentation intercalaire', 'Relever le fil tendu entre 2 mailles et le tricoter torse, pour ne pas laisser de trou.'],
      ['', 'jersey', 'Un rang endroit, un rang envers. En rond : toujours à l’endroit.'],
      ['', 'point mousse', 'Toujours à l’endroit, sur tous les rangs. En rond : un tour endroit, un tour envers.'],
      ['', 'côtes 1/1', 'Alterner 1 maille endroit et 1 maille envers, en suivant les mêmes colonnes. Côtes 2/2 : 2 et 2.'],
      ['', 'point de riz', 'Alterner 1 maille endroit et 1 maille envers, puis décaler d’une maille au rang suivant.'],
      ['', 'torsade', 'Croiser deux groupes de mailles en les tricotant dans un autre ordre.'],
      ['', 'rangs raccourcis', 'Tourner avant la fin du rang, pour donner plus de hauteur à une partie de l’ouvrage.'],
      ['E&T', 'enrouler et tourner', 'Dans un rang raccourci, entourer la maille suivante avec le fil avant de tourner, pour éviter un trou.'],
      ['', 'monter les mailles', 'Former les premières mailles sur l’aiguille.'],
      ['', 'rabattre les mailles', 'Fermer les mailles une par une, en passant chacune par-dessus la suivante.'],
      ['', 'relever les mailles', 'Prendre de nouvelles mailles le long d’un bord déjà tricoté.'],
    ] as [string, string, string][]
  ).map(terme('tricot')),
  ...(
    [
      ['m', 'maille', 'Une boucle de l’ouvrage. Dans un compte, « 20 m » veut dire 20 mailles.'],
      ['rg', 'rang', 'Une ligne de mailles, d’un bord à l’autre. Aussi écrit « R ».'],
      ['t', 'tour', 'Un rang fait en rond. Aussi écrit « T » ou « tr ».'],
      ['aug', 'augmentation', 'Ajouter une maille. Au crochet, c’est le plus souvent 2 mailles dans la même.'],
      ['dim', 'diminution', 'Enlever une maille, en travaillant 2 mailles ensemble.'],
      ['j', 'jeté', 'Passer le fil sur le crochet ou l’aiguille. Au tricot, cela ajoute une maille et un trou décoratif.'],
      ['ens', 'ensemble', 'Travailler plusieurs mailles comme une seule.'],
      ['rép', 'répéter', 'Refaire les instructions, souvent celles placées entre deux astérisques ou des parenthèses.'],
      ['suiv', 'suivant', 'La maille, le rang ou le tour d’après.'],
      ['préc', 'précédent', 'La maille, le rang ou le tour d’avant.'],
      ['alt', 'alternativement', 'Une fois l’un, une fois l’autre.'],
      ['end trav', 'endroit du travail', 'Le côté visible de l’ouvrage fini.'],
      ['env trav', 'envers du travail', 'Le côté caché de l’ouvrage fini.'],
      ['CP', 'couleur principale', 'La couleur la plus présente dans l’ouvrage.'],
      ['CC', 'couleur contrastante', 'La couleur ajoutée à la couleur principale.'],
      ['PM', 'placer un marqueur', 'Poser un anneau repère à cet endroit.'],
      ['GM', 'glisser le marqueur', 'Passer l’anneau repère sans rien changer.'],
      ['', 'échantillon', 'Petit carré d’essai : le nombre de mailles et de rangs sur 10 cm dit si l’ouvrage aura la bonne taille.'],
      ['', 'bloquer', 'Humidifier l’ouvrage fini et le laisser sécher à plat, à ses mesures.'],
      ['', 'rentrer les fils', 'Cacher les bouts de fil dans l’ouvrage avec une aiguille à laine.'],
    ] as [string, string, string][]
  ).map(terme('les deux')),
].sort((a, b) => (a.abr || a.nom).localeCompare(b.abr || b.nom, 'fr'))

/** Une abréviation exacte passe devant les mots trouvés dans les définitions. */
export function chercher(recherche: string, technique: Technique): Terme[] {
  const mot = simplifier(recherche.trim())
  const rang = (t: Terme) => {
    const abr = simplifier(t.abr)
    if (abr === mot) return 0
    if (abr.startsWith(mot) || simplifier(t.nom).startsWith(mot)) return 1
    return simplifier(`${t.abr} ${t.nom}`).includes(mot) ? 2 : simplifier(t.sens).includes(mot) ? 3 : 4
  }
  const choisis = GLOSSAIRE.filter(
    (t) => technique === 'les deux' || t.technique === 'les deux' || t.technique === technique,
  )
  if (mot === '') return choisis
  return choisis.filter((t) => rang(t) < 4).sort((a, b) => rang(a) - rang(b))
}
