/** Un champ texte, car un champ nombre refuse la virgule sur certains téléphones. */
export const DECIMAL = {
  inputMode: 'decimal',
  pattern: '\\s*[0-9]{1,4}([.,][0-9]{1,2})?\\s*',
  title: 'Un nombre, avec deux chiffres au plus après la virgule',
  autoComplete: 'off',
} as const
export const ecrireDecimal = (n: number) => String(n).replace('.', ',')
/** Un prix en centimes, tel qu'on le saisit en euros. */
export const ecrirePrix = (prix: number | null) =>
  prix === null ? '' : (prix / 100).toFixed(2).replace('.', ',')

/** Lecture des formulaires. */
export const texte = (f: FormData, nom: string) => String(f.get(nom) ?? '').trim()

/** Un champ facultatif laissé vide vaut null. */
export function nombre(f: FormData, nom: string): number | null {
  const v = texte(f, nom)
  return v === '' ? null : Number(v)
}

/** Accepte la virgule comme le point. */
export function decimal(f: FormData, nom: string): number | null {
  const v = texte(f, nom)
  return v === '' ? null : Number(v.replace(',', '.'))
}

/** Un prix saisi en euros, rendu en centimes. */
export function centimes(f: FormData, nom: string): number | null {
  const prix = decimal(f, nom)
  return prix === null ? null : Math.round(prix * 100)
}
