/** Patrons écrits dans l'app : fonctions pures. */

/** Une couleur de fil d'une grille. */
export interface Teinte {
  /** « #rrggbb » */
  couleur: string
  nom: string
}

/** Grille de couleurs. À ne pas confondre avec `Grille`, le suivi posé sur une page. */
export interface GrilleDessinee {
  palette: Teinte[]
  /** Une chaîne par rang, de haut en bas ; chaque signe donne la teinte d'une case (voir `signe`). */
  lignes: string[]
  /** Hauteur d'une case divisée par sa largeur. */
  forme: number
}

export type Bloc = { id: string } & (
  | { type: 'titre'; texte: string }
  | { type: 'texte'; texte: string }
  /** L'image est stockée à part, sous l'identifiant `image`, et ne change jamais. */
  | { type: 'image'; image: string; legende: string }
  | { type: 'video'; adresse: string; legende: string }
  | ({ type: 'grille'; legende: string } & GrilleDessinee)
)
export type TypeBloc = Bloc['type']
export type BlocGrille = Extract<Bloc, { type: 'grille' }>

export interface Creation {
  id: string
  nom: string
  blocs: Bloc[]
  creeLe: number
  modifieLe: number
  /** Gardé après une suppression, sinon un autre appareil ferait revenir le patron. */
  supprime: boolean
}

/** Une création et ses images. */
export interface CreationComplete {
  creation: Creation
  images: Record<string, Blob>
}

export const COTE_MAX = 200
export const TEINTES_MAX = 20
export const FORME_MIN = 0.3
export const FORME_MAX = 3

export function nouvelleCreation(nom: string, blocs: Bloc[] = [], maintenant = Date.now()): Creation {
  const id = crypto.randomUUID()
  return { id, nom, blocs, creeLe: maintenant, modifieLe: maintenant, supprime: false }
}

export const imagesDe = (c: Creation) => c.blocs.flatMap((b) => (b.type === 'image' ? [b.image] : []))

export const visibles = (creations: Creation[]) =>
  creations.filter((c) => !c.supprime).sort((a, b) => b.modifieLe - a.modifieLe)

/** Une copie a ses propres images, pour pouvoir supprimer l'une sans l'autre. */
export function dupliquer({ creation, images }: CreationComplete, nom: string): CreationComplete {
  const copies: Record<string, Blob> = {}
  const blocs = creation.blocs.map((b): Bloc => {
    const id = crypto.randomUUID()
    if (b.type !== 'image') return { ...b, id }
    const image = crypto.randomUUID()
    if (images[b.image]) copies[image] = images[b.image]
    return { ...b, id, image }
  })
  return { creation: nouvelleCreation(nom, blocs), images: copies }
}

export const changerBloc = (c: Creation, bloc: Bloc): Creation => ({
  ...c,
  blocs: c.blocs.some((b) => b.id === bloc.id)
    ? c.blocs.map((b) => (b.id === bloc.id ? bloc : b))
    : [...c.blocs, bloc],
})

export const retirerBloc = (c: Creation, id: string): Creation => ({
  ...c,
  blocs: c.blocs.filter((b) => b.id !== id),
})

export function deplacerBloc(c: Creation, id: string, pas: 1 | -1): Creation {
  const de = c.blocs.findIndex((b) => b.id === id)
  const vers = de + pas
  if (de < 0 || vers < 0 || vers >= c.blocs.length) return c
  const blocs = [...c.blocs]
  ;[blocs[de], blocs[vers]] = [blocs[vers], blocs[de]]
  return { ...c, blocs }
}

/** L'adresse d'une page web, ou null. Tout autre lien pourrait exécuter du code. */
export function lireAdresse(saisie: string): string | null {
  const texte = saisie.trim()
  const complete = /^[a-z][a-z0-9+.-]*:/i.test(texte) ? texte : `https://${texte}`
  try {
    const url = new URL(complete)
    return /^https?:$/.test(url.protocol) && url.hostname.includes('.') ? url.href : null
  } catch {
    return null
  }
}

// --- Grilles ---

export const signe = (teinte: number) => teinte.toString(36)
export const teinteDe = (signe: string) => parseInt(signe, 36)

export const colonnesDe = (g: GrilleDessinee) => g.lignes[0].length

export const grilleVide = (colonnes: number, rangs: number, forme: number): GrilleDessinee => ({
  palette: [
    { couleur: '#ffffff', nom: '' },
    { couleur: '#f2557f', nom: '' },
  ],
  lignes: Array<string>(rangs).fill(signe(0).repeat(colonnes)),
  forme,
})

/** Nombre de cases de chaque teinte. */
export function compterCases(g: GrilleDessinee): number[] {
  const comptes = g.palette.map(() => 0)
  for (const ligne of g.lignes) for (const s of ligne) comptes[teinteDe(s)]++
  return comptes
}

export const nomTeinte = (g: GrilleDessinee, i: number) => g.palette[i].nom || `Couleur ${i + 1}`

export interface Case {
  colonne: number
  ligne: number
}

export function peindre(g: GrilleDessinee, cases: Case[], teinte: number): GrilleDessinee {
  const lignes = [...g.lignes]
  for (const { colonne, ligne } of cases) {
    const avant = lignes[ligne]
    if (avant?.[colonne] === undefined) continue
    lignes[ligne] = avant.slice(0, colonne) + signe(teinte) + avant.slice(colonne + 1)
  }
  return { ...g, lignes }
}

/** Cases traversées par un geste rapide, entre deux positions du doigt. */
export function casesEntre(a: Case, b: Case): Case[] {
  const n = Math.max(Math.abs(a.colonne - b.colonne), Math.abs(a.ligne - b.ligne))
  return Array.from({ length: n + 1 }, (_, i) => ({
    colonne: Math.round(a.colonne + ((b.colonne - a.colonne) * i) / Math.max(1, n)),
    ligne: Math.round(a.ligne + ((b.ligne - a.ligne) * i) / Math.max(1, n)),
  }))
}

/** Retire une teinte de la palette ; ses cases prennent une autre teinte. */
export function fondre(g: GrilleDessinee, retiree: number, vers: number): GrilleDessinee {
  const apres = (t: number) => {
    const cible = t === retiree ? vers : t
    return cible > retiree ? cible - 1 : cible
  }
  return {
    ...g,
    palette: g.palette.filter((_, i) => i !== retiree),
    lignes: g.lignes.map((l) => Array.from(l, (s) => signe(apres(teinteDe(s)))).join('')),
  }
}

/** Suites de cases d'une même teinte, pour dessiner vite une grande grille. */
export function suites(ligne: string) {
  const trouvees: { teinte: number; debut: number; n: number }[] = []
  for (let i = 0; i < ligne.length; i++) {
    const derniere = trouvees.at(-1)
    const teinte = teinteDe(ligne[i])
    if (derniere?.teinte === teinte) derniere.n++
    else trouvees.push({ teinte, debut: i, n: 1 })
  }
  return trouvees
}
