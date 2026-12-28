/** Met en page un patron écrit dans l'app. Chargé seulement quand on en a besoin. */
import fontkit from '@pdf-lib/fontkit'
import { PDFDocument, PDFString, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import {
  colonnesDe,
  compterCases,
  nomTeinte,
  suites,
  type BlocGrille,
  type CreationComplete,
} from './creations'
import type { Rect } from './geometrie'

const A4 = [595.28, 841.89] as const
const MARGE = 48
const ENCRE = rgb(0.09, 0.19, 0.17)
const DOUX = rgb(0.3, 0.4, 0.37)
const LIEN = rgb(0.09, 0.29, 0.26)

export interface Polices {
  normale: ArrayBuffer | Uint8Array
  grasse: ArrayBuffer | Uint8Array
}

export interface PdfCreation {
  pdf: Blob
  pages: number
  /** Où se trouve chaque grille : une seule par page, mesurée en fractions de la page. */
  grilles: { page: number; cadre: Rect; colonnes: number; rangs: number }[]
}

/** Ces polices sont déjà dans l'app, pour PDF.js : le PDF se crée donc aussi sans connexion. */
export async function chargerPolices(): Promise<Polices> {
  const lire = async (nom: string) => {
    const reponse = await fetch(`${import.meta.env.BASE_URL}pdfjs/standard_fonts/${nom}.ttf`)
    if (!reponse.ok) throw new Error(`Police absente : ${nom}`)
    return reponse.arrayBuffer()
  }
  const [normale, grasse] = await Promise.all([lire('LiberationSans-Regular'), lire('LiberationSans-Bold')])
  return { normale, grasse }
}

const enRgb = (couleur: string) => {
  const n = parseInt(couleur.slice(1), 16)
  return rgb((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255)
}

export async function creerPdf({ creation, images }: CreationComplete, polices: Polices): Promise<PdfCreation> {
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit)
  doc.setTitle(creation.nom)
  doc.setCreator('Pelotine')
  doc.setLanguage('fr')
  const normale = await doc.embedFont(polices.normale, { subset: true })
  const grasse = await doc.embedFont(polices.grasse, { subset: true })
  const connus = new Set(normale.getCharacterSet())
  /** Un signe absent de la police, comme un émoji, s'afficherait en rectangle vide. */
  const net = (s: string) =>
    Array.from(s.replace(/\t/g, '    '), (c) => (c === '\n' || connus.has(c.codePointAt(0)!) ? c : '')).join('')

  let page: PDFPage = doc.addPage([...A4])
  let y = A4[1] - MARGE
  const largeur = A4[0] - 2 * MARGE
  function placer(hauteur: number) {
    if (y - hauteur >= MARGE) return
    page = doc.addPage([...A4])
    y = A4[1] - MARGE
  }

  function ecrire(
    texte: string,
    { police = normale, taille = 11, couleur = ENCRE, lien }: { police?: PDFFont; taille?: number; couleur?: typeof ENCRE; lien?: string } = {},
  ) {
    const interligne = taille * 1.45
    for (const ligne of couper(net(texte), police, taille, largeur)) {
      placer(interligne)
      y -= interligne
      page.drawText(ligne, { x: MARGE, y: y + taille * 0.35, size: taille, font: police, color: couleur })
      if (lien) lier(page, [MARGE, y, MARGE + police.widthOfTextAtSize(ligne, taille), y + interligne], lien)
    }
  }

  ecrire(creation.nom, { police: grasse, taille: 22 })
  y -= 12

  const grilles: PdfCreation['grilles'] = []
  /** Une grille occupe sa page : le bloc suivant en commence une autre. */
  let apresGrille = false
  for (const bloc of creation.blocs) {
    if (bloc.type === 'grille') {
      const premiere = grilles.length === 0 && doc.getPageCount() === 1 && bloc === creation.blocs[0]
      if (!premiere) {
        page = doc.addPage([...A4])
        y = A4[1] - MARGE
      }
      if (bloc.legende) ecrire(bloc.legende, { police: grasse, taille: 13 })
      const cadre = dessinerGrille(page, bloc, y - 6, normale, net)
      grilles.push({ page: doc.getPageCount(), cadre, colonnes: colonnesDe(bloc), rangs: bloc.lignes.length })
      apresGrille = true
      continue
    }
    if (apresGrille) {
      page = doc.addPage([...A4])
      y = A4[1] - MARGE
      apresGrille = false
    }
    switch (bloc.type) {
      case 'titre':
        // Un titre ne reste pas seul en bas de page.
        placer(70)
        y -= 8
        ecrire(bloc.texte, { police: grasse, taille: 15 })
        y -= 4
        break
      case 'texte':
        ecrire(bloc.texte)
        y -= 10
        break
      case 'video':
        ecrire(bloc.legende || 'Vidéo', { police: grasse })
        ecrire(bloc.adresse, { couleur: LIEN, lien: bloc.adresse })
        y -= 10
        break
      case 'image': {
        const fichier = images[bloc.image]
        if (!fichier) break
        const image = await doc.embedJpg(await fichier.arrayBuffer())
        const echelle = Math.min(largeur / image.width, 380 / image.height, 1)
        const [l, h] = [image.width * echelle, image.height * echelle]
        placer(h + (bloc.legende ? 24 : 0))
        y -= h
        page.drawImage(image, { x: MARGE, y, width: l, height: h })
        if (bloc.legende) ecrire(bloc.legende, { taille: 10, couleur: DOUX })
        y -= 12
      }
    }
  }

  const contenu = await doc.save()
  return {
    pdf: new Blob([contenu as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }),
    pages: doc.getPageCount(),
    grilles,
  }
}

/** Coupe entre les mots, et au milieu d'un mot trop long pour une ligne. */
function couper(texte: string, police: PDFFont, taille: number, largeur: number): string[] {
  const tient = (s: string) => police.widthOfTextAtSize(s, taille) <= largeur
  return texte.split(/\r?\n/).flatMap((paragraphe) => {
    const lignes: string[] = []
    let ligne = ''
    for (const mot of paragraphe.split(' ')) {
      const suite = ligne === '' ? mot : `${ligne} ${mot}`
      if (tient(suite)) {
        ligne = suite
        continue
      }
      if (ligne !== '') lignes.push(ligne)
      ligne = ''
      for (const signe of mot) {
        if (!tient(ligne + signe)) {
          lignes.push(ligne)
          ligne = ''
        }
        ligne += signe
      }
    }
    return [...lignes, ligne]
  })
}

function lier(page: PDFPage, zone: number[], adresse: string) {
  const { context } = page.doc
  const lien = context.obj({
    Type: 'Annot',
    Subtype: 'Link',
    Rect: zone,
    Border: [0, 0, 0],
    A: { Type: 'Action', S: 'URI', URI: PDFString.of(encodeURI(decodeURI(adresse)).replace(/[()\\]/g, encodeURIComponent)) },
  })
  page.node.addAnnot(context.register(lien))
}

/** Dessine la grille sous `haut`, avec ses numéros et ses couleurs, et rend son contour. */
function dessinerGrille(
  page: PDFPage,
  g: BlocGrille,
  haut: number,
  police: PDFFont,
  net: (s: string) => string,
): Rect {
  const colonnes = colonnesDe(g)
  const rangs = g.lignes.length
  const parLigne = 3
  const legende = Math.ceil(g.palette.length / parLigne) * 20 + 34
  const numeros = 16
  const largeur = A4[0] - 2 * MARGE - numeros
  const l = Math.min(24, largeur / colonnes, (haut - MARGE - legende - numeros) / (rangs * g.forme))
  const h = l * g.forme
  const x0 = MARGE
  const y0 = haut - rangs * h

  g.lignes.forEach((ligne, i) => {
    for (const s of suites(ligne)) {
      page.drawRectangle({
        x: x0 + s.debut * l,
        y: haut - (i + 1) * h,
        width: s.n * l,
        height: h,
        color: enRgb(g.palette[s.teinte].couleur),
      })
    }
  })

  // On compte depuis le bas et la droite, comme on travaille une grille.
  const gris = rgb(0.35, 0.35, 0.35)
  const trait = (position: number, total: number) => (position % 10 === 0 || position === total ? 0.9 : 0.25)
  for (let i = 0; i <= colonnes; i++) {
    const x = x0 + (colonnes - i) * l
    page.drawLine({ start: { x, y: y0 }, end: { x, y: haut }, thickness: trait(i, colonnes), color: gris })
  }
  for (let i = 0; i <= rangs; i++) {
    const y = y0 + i * h
    page.drawLine({ start: { x: x0, y }, end: { x: x0 + colonnes * l, y }, thickness: trait(i, rangs), color: gris })
  }
  const taille = 6.5
  const numeroter = (i: number, total: number, pas: number) => i === 1 || i === total || (i % 10 === 0 && (total - i) * pas > 9)
  for (let i = 1; i <= colonnes; i++) {
    if (!numeroter(i, colonnes, l)) continue
    const n = String(i)
    page.drawText(n, {
      x: x0 + (colonnes - i + 0.5) * l - police.widthOfTextAtSize(n, taille) / 2,
      y: y0 - 9,
      size: taille,
      font: police,
      color: gris,
    })
  }
  for (let i = 1; i <= rangs; i++) {
    if (!numeroter(i, rangs, h)) continue
    page.drawText(String(i), {
      x: x0 + colonnes * l + 4,
      y: y0 + (i - 0.5) * h - taille * 0.35,
      size: taille,
      font: police,
      color: gris,
    })
  }

  const comptes = compterCases(g)
  const largeurTeinte = (A4[0] - 2 * MARGE) / parLigne
  page.drawText(`${colonnes} cases en largeur, ${rangs} en hauteur`, {
    x: MARGE, y: y0 - 27, size: 9, font: police, color: DOUX,
  })
  g.palette.forEach((t, i) => {
    const x = MARGE + (i % parLigne) * largeurTeinte
    const y = y0 - 48 - Math.floor(i / parLigne) * 20
    page.drawRectangle({ x, y, width: 13, height: 13, color: enRgb(t.couleur), borderColor: gris, borderWidth: 0.5 })
    const nom = `${net(nomTeinte(g, i)).slice(0, 18)} : ${comptes[i]} cases`
    page.drawText(nom, { x: x + 18, y: y + 3, size: 9, font: police, color: ENCRE })
  })

  return {
    x: x0 / A4[0],
    y: (A4[1] - haut) / A4[1],
    l: (colonnes * l) / A4[0],
    h: (rangs * h) / A4[1],
  }
}
