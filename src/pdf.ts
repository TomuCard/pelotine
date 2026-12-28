import {
  getDocument,
  GlobalWorkerOptions,
  PasswordException,
  type PDFDocumentProxy,
} from 'pdfjs-dist/legacy/build/pdf.mjs'
import adresseWorker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'

GlobalWorkerOptions.workerSrc = adresseWorker

const ressources = new URL(`${import.meta.env.BASE_URL}pdfjs/`, window.location.href).href

export interface DocumentPdf {
  pdf: PDFDocumentProxy
  fermer: () => void
}

export async function ouvrirPdf(fichier: Blob): Promise<DocumentPdf> {
  const tache = getDocument({
    data: new Uint8Array(await fichier.arrayBuffer()),
    standardFontDataUrl: `${ressources}standard_fonts/`,
    wasmUrl: `${ressources}wasm/`,
    iccUrl: `${ressources}iccs/`,
  })
  const fermer = () => void tache.destroy()
  try {
    return { pdf: await tache.promise, fermer }
  } catch (erreur) {
    fermer()
    throw erreur
  }
}

export const protegeParMotDePasse = (erreur: unknown) => erreur instanceof PasswordException

/** Texte de toutes les pages, ligne par ligne. Vide si les pages sont des images. */
export async function lireTextePdf(fichier: Blob): Promise<string> {
  const { pdf, fermer } = await ouvrirPdf(fichier)
  try {
    const pages: string[] = []
    for (let i = 1; i <= pdf.numPages; i++) {
      const { items } = await (await pdf.getPage(i)).getTextContent()
      pages.push(items.map((x) => ('str' in x ? x.str + (x.hasEOL ? '\n' : '') : '')).join(''))
    }
    return pages.join('\n').trim()
  } finally {
    fermer()
  }
}
