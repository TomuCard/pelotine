/** Échantillon et répartition des mailles : fonctions pures. */

/** Mailles (ou rangs) à faire pour garder la taille du patron. */
export const adapter = (nombre: number, patron: number, moi: number) =>
  Math.round((nombre * moi) / patron)

/** Taille en cm d'un nombre de mailles ou de rangs, pour un échantillon sur 10 cm. */
export const mesurer = (nombre: number, pour10: number) => (nombre / pour10) * 10

/** Mailles du rang qu'utilise chaque changement. */
export const CHANGEMENTS = {
  dim: { nom: 'Diminutions', court: 'dim', utilise: 2, effet: -1 },
  aug: { nom: 'Augmentations, 2 mailles dans la même', court: 'aug', utilise: 1, effet: 1 },
  inter: { nom: 'Augmentations entre deux mailles', court: 'aug', utilise: 0, effet: 1 },
} as const
export type Changement = keyof typeof CHANGEMENTS

/** Un motif à faire plusieurs fois : pour chaque nombre, n mailles puis un changement. */
export interface Etape {
  fois: number
  motif: number[]
}

export interface Repartition {
  etapes: Etape[]
  /** Mailles après le dernier changement (à plat). */
  fin: number
  total: number
}

/** null si le rang n'a pas assez de mailles. */
export function repartir(
  mailles: number,
  nombre: number,
  type: Changement,
  enRond: boolean,
): Repartition | null {
  const { utilise, effet } = CHANGEMENTS[type]
  const reste = mailles - nombre * utilise
  if (nombre < 1 || reste < 0) return null
  // Deux augmentations entre les mêmes mailles, ou au bord, feraient un trou.
  if (type === 'inter' && (enRond ? reste < nombre : reste <= nombre)) return null

  // Place de chaque changement parmi les mailles ordinaires. À plat, on laisse
  // un demi-intervalle à chaque bord.
  const places = Array.from({ length: nombre }, (_, i) =>
    enRond
      ? Math.floor(((i + 1) * reste) / nombre)
      : Math.round(((2 * i + 1) * reste) / (2 * nombre)),
  )
  const ecarts = places.map((place, i) => place - (places[i - 1] ?? 0))
  return {
    // Le bord d'un ouvrage à plat est à part, pour que la suite se répète mieux.
    etapes: enRond ? resumer(ecarts) : fusionner([{ fois: 1, motif: [ecarts[0]] }, ...resumer(ecarts.slice(1))]),
    fin: reste - places[nombre - 1],
    total: mailles + effet * nombre,
  }
}

/** Le plus court motif qui se répète, sinon les suites de nombres égaux. */
function resumer(ecarts: number[]): Etape[] {
  const n = ecarts.length
  for (let p = 1; p <= n / 2; p++) {
    if (n % p === 0 && ecarts.every((e, i) => e === ecarts[i % p])) {
      return [{ fois: n / p, motif: ecarts.slice(0, p) }]
    }
  }
  return fusionner(ecarts.map((e) => ({ fois: 1, motif: [e] })))
}

function fusionner(etapes: Etape[]): Etape[] {
  const suite: Etape[] = []
  for (const e of etapes) {
    const avant = suite.at(-1)
    if (avant && avant.motif.length === 1 && e.motif.length === 1 && avant.motif[0] === e.motif[0]) {
      avant.fois += e.fois
    } else suite.push({ ...e })
  }
  return suite
}

export function ecrireEtape({ fois, motif }: Etape, court: string) {
  const texte = motif.map((n) => (n === 0 ? `1 ${court}` : `${n} m, 1 ${court}`)).join(', ')
  return fois === 1 ? texte : `(${texte}) × ${fois}`
}
