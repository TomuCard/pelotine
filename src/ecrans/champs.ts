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
