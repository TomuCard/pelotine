// Copie les polices et décodeurs dont PDF.js a besoin pour certains patrons.
// Lancé après « npm install » ; le résultat n'est pas suivi par Git.
import { cpSync, mkdirSync, readdirSync, rmSync } from 'node:fs'

const source = 'node_modules/pdfjs-dist'
const cible = 'public/pdfjs'
rmSync(cible, { recursive: true, force: true })
cpSync(`${source}/standard_fonts`, `${cible}/standard_fonts`, { recursive: true })
cpSync(`${source}/iccs`, `${cible}/iccs`, { recursive: true })
mkdirSync(`${cible}/wasm`)
for (const nom of readdirSync(`${source}/wasm`)) {
  // QuickJS ne sert qu'aux scripts contenus dans les PDF, que l'app n'exécute pas.
  if (/quickjs/i.test(nom)) continue
  cpSync(`${source}/wasm/${nom}`, `${cible}/wasm/${nom}`)
}
