/** Transformer les pixels d'une image en grille de quelques couleurs : fonctions pures. */
import { signe, type GrilleDessinee } from './creations'

/** Points lus par case, dans chaque sens : la couleur la plus présente l'emporte. */
export const POINTS = 4

type Couleur = [number, number, number]

const lineaire = (v: number) => {
  const x = v / 255
  return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
}

/** OKLab : deux couleurs proches à l'œil y sont proches par le calcul. */
function versOklab(r: number, v: number, b: number): Couleur {
  const [lr, lv, lb] = [lineaire(r), lineaire(v), lineaire(b)]
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lv + 0.0514459929 * lb)
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lv + 0.1073969566 * lb)
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lv + 0.6299787005 * lb)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

const ecart = (a: Couleur, b: Couleur) =>
  (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2

interface Groupe {
  lab: Couleur
  rvb: Couleur
  n: number
}

function plusProche(lab: Couleur, centres: Couleur[]) {
  let meilleur = 0
  for (let i = 1; i < centres.length; i++) {
    if (ecart(lab, centres[i]) < ecart(lab, centres[meilleur])) meilleur = i
  }
  return meilleur
}

/** Choisit les couleurs qui représentent le mieux l'image (k-moyennes, sans hasard). */
function choisirPalette(groupes: Groupe[], nombre: number): Couleur[] {
  const centres = [groupes.reduce((a, b) => (b.n > a.n ? b : a)).lab]
  while (centres.length < nombre) {
    // La couleur la plus mal représentée, en tenant compte de sa surface.
    let pire = groupes[0]
    let max = 0
    for (const g of groupes) {
      const poids = g.n * ecart(g.lab, centres[plusProche(g.lab, centres)])
      if (poids > max) [pire, max] = [g, poids]
    }
    if (max === 0) break
    centres.push(pire.lab)
  }
  for (let tour = 0; tour < 12; tour++) {
    const sommes = centres.map(() => [0, 0, 0, 0])
    for (const g of groupes) {
      const s = sommes[plusProche(g.lab, centres)]
      for (let i = 0; i < 3; i++) s[i] += g.lab[i] * g.n
      s[3] += g.n
    }
    sommes.forEach((s, i) => {
      if (s[3] > 0) centres[i] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]
    })
  }
  return centres
}

const hexa = (c: Couleur) =>
  `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`

/**
 * `pixels` : image RVBA opaque de `colonnes * POINTS` sur `rangs * POINTS`.
 */
export function enGrille(
  pixels: Uint8ClampedArray,
  colonnes: number,
  rangs: number,
  nombre: number,
  forme: number,
): GrilleDessinee {
  // Les couleurs presque identiques sont regroupées : le calcul reste rapide sur téléphone.
  const parCle = new Map<number, Groupe>()
  const cleDe = (i: number) =>
    ((pixels[i] >> 3) << 10) | ((pixels[i + 1] >> 3) << 5) | (pixels[i + 2] >> 3)
  for (let i = 0; i < pixels.length; i += 4) {
    const g = parCle.get(cleDe(i)) ?? { lab: [0, 0, 0], rvb: [0, 0, 0], n: 0 }
    g.n++
    for (let k = 0; k < 3; k++) g.rvb[k] += pixels[i + k]
    parCle.set(cleDe(i), g)
  }
  for (const g of parCle.values()) {
    g.rvb = [g.rvb[0] / g.n, g.rvb[1] / g.n, g.rvb[2] / g.n]
    g.lab = versOklab(...g.rvb)
  }
  const groupes = [...parCle.values()]
  const centres = choisirPalette(groupes, nombre)
  const teinteDeCle = new Map<number, number>()
  const melanges = centres.map(() => ({ rvb: [0, 0, 0] as Couleur, n: 0 }))
  for (const [cle, g] of parCle) {
    const t = plusProche(g.lab, centres)
    teinteDeCle.set(cle, t)
    melanges[t].n += g.n
    for (let k = 0; k < 3; k++) melanges[t].rvb[k] += g.rvb[k] * g.n
  }

  const largeur = colonnes * POINTS
  const cases: number[][] = []
  const comptes = centres.map(() => 0)
  for (let ligne = 0; ligne < rangs; ligne++) {
    cases.push([])
    for (let colonne = 0; colonne < colonnes; colonne++) {
      const votes = centres.map(() => 0)
      for (let y = 0; y < POINTS; y++) {
        for (let x = 0; x < POINTS; x++) {
          const i = ((ligne * POINTS + y) * largeur + colonne * POINTS + x) * 4
          votes[teinteDeCle.get(cleDe(i))!]++
        }
      }
      const gagnante = votes.indexOf(Math.max(...votes))
      cases[ligne].push(gagnante)
      comptes[gagnante]++
    }
  }

  // De la plus présente à la moins présente, sans celles qui n'ont aucune case.
  const ordre = comptes
    .map((n, t) => ({ n, t }))
    .filter(({ n }) => n > 0)
    .sort((a, b) => b.n - a.n)
    .map(({ t }) => t)
  const rang = new Map(ordre.map((t, i) => [t, i]))
  return {
    palette: ordre.map((t) => {
      const { rvb, n } = melanges[t]
      return { couleur: hexa([rvb[0] / n, rvb[1] / n, rvb[2] / n]), nom: '' }
    }),
    lignes: cases.map((l) => l.map((t) => signe(rang.get(t)!)).join('')),
    forme,
  }
}
