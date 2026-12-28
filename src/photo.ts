const COTE_MAX = 1200

/** Réduit la photo pour ne pas remplir le téléphone. */
export async function reduire(fichier: Blob, coteMax = COTE_MAX): Promise<Blob> {
  const image = await createImageBitmap(fichier)
  const echelle = Math.min(1, coteMax / Math.max(image.width, image.height))
  const toile = document.createElement('canvas')
  toile.width = Math.round(image.width * echelle)
  toile.height = Math.round(image.height * echelle)
  const dessin = toile.getContext('2d')!
  // Le JPEG n'a pas de transparence : sans fond, elle deviendrait noire.
  dessin.fillStyle = '#fff'
  dessin.fillRect(0, 0, toile.width, toile.height)
  dessin.drawImage(image, 0, 0, toile.width, toile.height)
  image.close()
  return new Promise((resoudre, rejeter) =>
    toile.toBlob(
      (b) => (b ? resoudre(b) : rejeter(new Error('Photo illisible'))),
      'image/jpeg',
      0.85,
    ),
  )
}
