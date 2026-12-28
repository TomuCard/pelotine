/** Lit les instructions d'un patron pour en tirer des compteurs et des rappels : fonctions pures. */
import type { Compteur, Rappel } from './compteurs'

/** Une instruction, à suivre du rang `debut` au rang `fin`. */
export interface Etape {
  debut: number
  fin: number
  /** 2 pour « rangs pairs » ou « rangs impairs ». */
  pas: 1 | 2
  /** Telle qu'écrite dans le patron : « Rang 3 », « Tours 4 à 8 ». */
  titre: string
  texte: string
}

/** Rangs `de` à `a`, à refaire jusqu'au rang `fin`, ou null si le patron ne le dit pas. */
export interface Repetition {
  de: number
  a: number
  fin: number | null
}

/** Morceau de l'ouvrage dont les rangs sont comptés depuis 1 : tête, bras, dos… */
export interface Partie {
  nom: string
  etapes: Etape[]
  repetitions: Repetition[]
}

const RANG = '(?:rangs?|rgs?|tours?|trs?|rnds?)'
const A = '(?:-|–|—|à|au|jusqu\'au)'
const NOMBRES = `\\d+(?:\\s*(?:${A}|,|et|&)\\s*\\d+)*`
const DEBUT = new RegExp(
  `^(?:(?:au|du|le|les|aux)\\s+)?(?:(${RANG})\\.?\\s*(?:n°\\s*)?(${NOMBRES})|([rt])\\.?\\s?(${NOMBRES})(?=\\s*[:.(–—-])|(${NOMBRES})\\s+(${RANG}))(?![\\d\\p{L}])(.*)$`,
  'iu',
)
const PARITE = new RegExp(`^(?:(?:à\\s+)?tous\\s+les\\s+|les\\s+)?(${RANG})\\s+(pairs|impairs)\\b(.*)$`, 'iu')
const VERBE = "(?:répéte[rz]|répète|reprendre|reprenez|refaire|refaites|recommence[rz])"
const REPRISE = new RegExp(`${VERBE}(?:[^.\\d]{0,20}\\d+\\s+fois)?[^.\\d]{0,40}?${RANG}\\s+(\\d+)(?:\\s*(?:${A}|et|&)\\s*(\\d+))?(?!\\s*fois)`, 'iu')
const REPRISE_DERNIERS = new RegExp(
  `${VERBE}[^.\\d]{0,20}?\\b(?:ces|les)\\s+(?:(\\d+|deux|trois|quatre|cinq|six|sept|huit|dix|douze)\\s+)?(?:derniers\\s+)?${RANG}`,
  'iu',
)
const EN_LETTRES: Record<string, number> = {
  deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, dix: 10, douze: 12,
}
const lireNombre = (s: string) => EN_LETTRES[s.toLowerCase()] ?? Number(s)

/** « 3 », « 2 à 5 », « 1, 3 et 5 » : une ou plusieurs suites de rangs. */
function lireRangs(s: string): [number, number][] {
  return s.split(/\s*(?:,|et|&)\s*/i).flatMap((bout): [number, number][] => {
    const [a, b = a] = (bout.match(/\d+/g) ?? []).map(Number)
    return a >= 1 && b >= a && b < 100_000 ? [[a, b]] : []
  })
}

/** Retire « 1er », « 2ème »… pour ne garder que le nombre. */
const sansOrdinaux = (s: string) => s.replace(/(\d+)\s?(?:ers?|ères?|èmes?|emes?|es|e|è|nde?|nds)(?!\p{L})/giu, '$1')

interface Reprise extends Repetition {
  /** Nombre d'étapes lues avant elle, pour savoir laquelle la suit. */
  apres: number
}

function lireReprise(texte: string, partie: Partie, fin: number | null): Repetition | null {
  const nette = sansOrdinaux(texte)
  const precise = REPRISE.exec(nette)
  let de: number, a: number
  if (precise) {
    de = Number(precise[1])
    a = Number(precise[2] ?? de)
  } else {
    const derniers = REPRISE_DERNIERS.exec(nette)
    const derniere = partie.etapes.at(-1)
    if (!derniers || !derniere) return null
    a = derniere.fin
    // « Répéter ces rangs » : tous ceux depuis le début de la partie.
    de = derniers[1] ? a - lireNombre(derniers[1]) + 1 : partie.etapes[0].debut
  }
  if (de < 1 || a < de) return null
  if (fin !== null) return { de, a, fin }
  const jusque = new RegExp(`jusqu['’]au\\s+${RANG}\\s+(\\d+)`, 'iu').exec(nette)
  if (jusque) return { de, a, fin: Number(jusque[1]) }
  const fois = /(\d+|deux|trois|quatre|cinq|six|sept|huit|dix|douze)\s+(?:autres\s+)?fois/iu.exec(nette)
  if (!fois) return { de, a, fin: null }
  const enPlus = /\bencore\b|\bautres\b|de plus|supplémentaires/iu.test(nette)
  return { de, a, fin: de - 1 + (a - de + 1) * (lireNombre(fois[1]) + (enPlus ? 1 : 0)) }
}

export function analyser(source: string): Partie[] {
  const parties: Partie[] = []
  const reprises = new Map<Partie, Reprise[]>()
  let partie: Partie | null = null
  let ouverte: Etape[] = []
  let precedente = ''
  let titre = ''

  function pour(debut: number) {
    // Les rangs repartent en arrière : une autre partie commence.
    if (!partie || debut < (partie.etapes.at(-1)?.debut ?? 0) || (debut === 1 && partie.etapes.some((e) => e.debut === 1))) {
      partie = { nom: titre, etapes: [], repetitions: [] }
      parties.push(partie)
      reprises.set(partie, [])
    }
    titre = ''
    return partie
  }
  function noterReprise(texte: string, fin: number | null) {
    const lue = partie && lireReprise(texte, partie, fin)
    if (lue) reprises.get(partie!)!.push({ ...lue, apres: partie!.etapes.length })
    return lue !== null
  }

  const lignes = source
    .replace(/\u00a0|\u202f/g, ' ')
    // Une reprise écrite à la suite d'un rang est une instruction à part.
    .replace(new RegExp(`([.;!)])\\s+(?=${VERBE}[^.*(]{0,40}?${RANG})`, 'giu'), '$1\n')
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').replace(/^[\s•*·▪◦-]+(?=\p{L})/u, '').trim())

  for (const ligne of lignes) {
    if (/^(?:page\s*)?\d+(?:\s*\/\s*\d+)?$/i.test(ligne)) continue
    const suite = precedente
    precedente = ligne
    if (ligne === '') {
      ouverte = []
      continue
    }

    const parite = PARITE.exec(ligne)
    const trouve = parite ? null : DEBUT.exec(sansOrdinaux(ligne))
    if (parite || trouve) {
      const rangs: [number, number][] = parite
        ? [parite[2].toLowerCase() === 'pairs' ? [2, 2] : [1, 1]]
        : lireRangs(trouve![2] ?? trouve![4] ?? trouve![5])
      const reste = (parite ? parite[3] : trouve![7]).replace(/^[\s:.–—-]+/, '').trim()
      if (rangs.length === 0) continue
      const mot = (parite?.[1] ?? trouve![1] ?? trouve![3] ?? trouve![6]).toLowerCase()
      const nom = mot.startsWith('t') ? 'Tour' : 'Rang'
      if (partie && rangs.length === 1 && noterReprise(reste, rangs[0][1])) {
        ouverte = []
        continue
      }
      // « Rangs pairs » accompagne la partie en cours, sans en commencer une autre.
      const cible = parite && partie ? partie : pour(rangs[0][0])
      ouverte = rangs.map(([debut, fin]) => ({
        debut,
        fin,
        pas: parite ? 2 : 1,
        titre: parite
          ? `${nom}s ${parite[2].toLowerCase()}`
          : debut === fin
            ? `${nom} ${debut}`
            : `${nom}s ${debut} à ${fin}`,
        texte: reste,
      }))
      cible.etapes.push(...ouverte)
      continue
    }

    if (noterReprise(ligne, null)) {
      ouverte = []
      continue
    }
    // Une instruction trop longue pour sa ligne continue sur la suivante.
    const continue_ =
      /^[\p{Ll}\d(*[+,;=]/u.test(ligne) || (suite.length >= 45 && !/[.!:;)\]]$/.test(suite))
    if (ouverte.length > 0 && continue_) {
      for (const e of ouverte) e.texte = `${e.texte} ${ligne}`.trim()
    } else {
      ouverte = []
      if (ligne.length <= 60 && !/[.;,]$/.test(ligne)) titre = ligne.replace(/\s*:$/, '')
    }
  }

  for (const p of parties) {
    p.repetitions = reprises.get(p)!.map(({ apres, ...r }) => {
      // Le numéro du rang suivant dit mieux que « répéter 5 fois » où la répétition s'arrête.
      const suivante = p.etapes.slice(apres).find((e) => e.pas === 1)
      const n = r.a - r.de + 1
      return suivante && suivante.debut > r.a + 1 && (suivante.debut - r.de) % n === 0
        ? { ...r, fin: suivante.debut - 1 }
        : r
    })
  }
  return parties.map((p, i) => ({ ...p, nom: p.nom || `Partie ${i + 1}` }))
}

export interface Proposition {
  compteurs: Compteur[]
  rappels: Rappel[]
}

const TEXTE_MAX = 300
const id = () => crypto.randomUUID()

/** `premier` : rang du projet où commence le rang 1 de cette partie. */
export function proposer(partie: Partie, premier: number): Proposition {
  const decalage = premier - 1
  const ajuster = (n: number | null) => (n === null ? null : n + decalage)
  const rappels: Rappel[] = []
  const dernier = Math.max(
    ...partie.etapes.map((e) => e.fin),
    ...partie.repetitions.map((r) => r.fin ?? Infinity),
  )

  for (const e of partie.etapes) {
    if (!e.texte) continue
    const ajouter = (rang: number, intervalle: number | null, fin: number | null) =>
      rappels.push({
        id: id(),
        // Le numéro du patron est rappelé quand il n'est plus celui du projet.
        texte: (decalage === 0 ? e.texte : `${e.titre} : ${e.texte}`).slice(0, TEXTE_MAX),
        rang: rang + decalage,
        intervalle,
        fin: intervalle === null ? null : ajuster(fin),
      })

    if (e.pas === 2) {
      ajouter(e.debut, 2, Number.isFinite(dernier) && dernier > e.debut ? dernier : null)
      continue
    }
    const r = partie.repetitions.find((x) => e.debut >= x.de && e.fin <= x.a)
    if (!r) {
      if (e.debut === e.fin) ajouter(e.debut, null, null)
      else ajouter(e.debut, 1, e.fin)
    } else if (e.debut === r.de && e.fin === r.a) {
      ajouter(e.debut, 1, r.fin)
    } else {
      for (let rang = e.debut; rang <= e.fin; rang++) ajouter(rang, r.a - r.de + 1, r.fin)
    }
  }

  const compteurs = partie.repetitions
    .filter((r) => r.a > r.de)
    .map(
      (r): Compteur => ({
        id: id(),
        nom: `Rangs ${r.de} à ${r.a}`,
        type: 'lie',
        debut: r.de + decalage,
        fin: ajuster(r.fin),
        repetition: r.a - r.de + 1,
      }),
    )
  return { compteurs, rappels: rappels.sort((a, b) => a.rang - b.rang) }
}
