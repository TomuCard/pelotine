import { useState } from 'react'
import { adapter, CHANGEMENTS, ecrireEtape, mesurer, repartir, type Changement } from '../calculs'
import {
  convertir,
  EPAISSEURS,
  pelotesDeRemplacement,
  TAILLES,
  UNITES,
  type Unite,
} from '../conversions'
import { ecrirePelotes } from '../laines'
import { chercher, type Technique } from '../glossaire'
import { useSaisie } from '../saisie'
import { BoutonRetour } from './BoutonRetour'
import { Stock } from './Stock'

const OUTILS = {
  stock: { nom: 'Stock', sens: 'Vos pelotes et votre matériel', Page: Stock },
  conversions: { nom: 'Conversions', sens: 'Unités, crochets, aiguilles et fils', Page: Conversions },
  echantillon: { nom: 'Échantillon', sens: 'Adapter un patron à vos mailles', Page: Echantillon },
  repartition: {
    nom: 'Augmentations et diminutions',
    sens: 'Les répartir régulièrement sur un rang',
    Page: Repartition,
  },
  glossaire: { nom: 'Glossaire', sens: 'Abréviations et mots des patrons', Page: Glossaire },
} as const

export function Outils({ outil = '' }: { outil?: string }) {
  const choisi = Object.hasOwn(OUTILS, outil) ? OUTILS[outil as keyof typeof OUTILS] : null
  return (
    <>
      <nav>
        {choisi ? <BoutonRetour vers="#/outils" nom="Outils" /> : <BoutonRetour />}
      </nav>
      <main>
        <h1>{choisi ? choisi.nom : 'Outils'}</h1>
        {choisi ? (
          <choisi.Page />
        ) : (
          <ul className="patrons">
            {Object.entries(OUTILS).map(([adresse, { nom, sens }]) => (
              <li key={adresse}>
                <a href={`#/outils/${adresse}`}>
                  <strong>{nom}</strong>
                  <span>{sens}</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  )
}

const ecrire = (n: number, decimales = 2) =>
  n.toLocaleString('fr-FR', { maximumFractionDigits: decimales })

/** Évite un guillemet ou un deux-points seul en début de ligne. */
const insecables = (s: string) => s.replace(/ (?=[»:;])/g, '\u00a0').replace(/« /g, '«\u00a0')

/** Un nombre positif, ou null si la saisie est vide ou incomplète. */
function lire(saisie: string, entier = false) {
  const texte = saisie.trim().replace(',', '.')
  if (!/^(\d+\.?\d*|\.\d+)$/.test(texte)) return null
  const n = Number(texte)
  return n > 0 && n < 100_000 && (!entier || Number.isInteger(n)) ? n : null
}

function Champ(props: {
  nom: string
  valeur: string
  changer: (v: string) => void
  exemple?: string
  entier?: boolean
}) {
  const invalide = props.valeur.trim() !== '' && lire(props.valeur, props.entier) === null
  return (
    <label>
      {props.nom}
      <input
        inputMode={props.entier ? 'numeric' : 'decimal'}
        autoComplete="off"
        value={props.valeur}
        placeholder={props.exemple}
        aria-invalid={invalide || undefined}
        onChange={(e) => props.changer(e.target.value)}
      />
      {invalide && (
        <small className="danger">
          {props.entier ? 'Un nombre entier, plus grand que 0' : 'Un nombre plus grand que 0'}
        </small>
      )}
    </label>
  )
}

function Filtre<T extends string>(props: {
  nom: string
  choix: readonly { valeur: T; nom: string }[]
  actuel: T
  changer: (v: T) => void
}) {
  return (
    <div className="filtres" role="group" aria-label={props.nom}>
      {props.choix.map((c) => (
        <button
          key={c.valeur}
          type="button"
          aria-pressed={c.valeur === props.actuel}
          onClick={() => props.changer(c.valeur)}
        >
          {c.nom}
        </button>
      ))}
    </div>
  )
}

// --- Conversions ---

const SORTES = [
  { valeur: 'Crochets', nom: 'Crochets' },
  { valeur: 'Aiguilles', nom: 'Aiguilles' },
] as const

function Conversions() {
  useSaisie()
  const [valeur, setValeur] = useState('')
  const [unite, setUnite] = useState<Unite>('pouces')
  const [sorte, setSorte] = useState<keyof typeof TAILLES>('Crochets')
  const n = lire(valeur)
  return (
    <>
      <section>
        <h2>Unités</h2>
        <div className="duo">
          <Champ nom="Valeur" valeur={valeur} changer={setValeur} exemple="4" />
          <label>
            Unité
            <select value={unite} onChange={(e) => setUnite(e.target.value as Unite)}>
              {Object.entries(UNITES).map(([u, { nom }]) => (
                <option key={u} value={u}>
                  {nom}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="resultat" role="status">
          {n !== null && (
            <>
              {ecrire(n)} {UNITES[unite].court} ={' '}
              <strong>
                {ecrire(convertir(n, unite))} {UNITES[UNITES[unite].vers].court}
              </strong>
            </>
          )}
        </p>
      </section>

      <section>
        <h2>Crochets et aiguilles</h2>
        <Filtre nom="Outil" choix={SORTES} actuel={sorte} changer={setSorte} />
        <table>
          <thead>
            <tr>
              <th scope="col">Taille</th>
              <th scope="col">États-Unis</th>
              <th scope="col">Royaume-Uni (ancien)</th>
            </tr>
          </thead>
          <tbody>
            {TAILLES[sorte].map((t) => (
              <tr key={t.mm}>
                <th scope="row">{ecrire(t.mm)} mm</th>
                <td>{t.us || '–'}</td>
                <td>{t.uk || '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="discret">
          Les lettres et les numéros changent un peu selon les marques. La taille en millimètres est
          la plus sûre.
        </p>
      </section>

      <section>
        <h2>Épaisseurs de fil</h2>
        <p className="discret">
          Le numéro est celui dessiné sur beaucoup de pelotes. Les mailles sont comptées sur 10 cm.
        </p>
        <ul className="fiches">
          {EPAISSEURS.map((e) => (
            <li key={e.numero}>
              <strong>
                {e.numero} · {e.nom}
              </strong>
              <span>{e.etiquettes}</span>
              <span>
                Tricot : {e.jersey} mailles en jersey, aiguilles {e.aiguilles} mm
              </span>
              <span>
                Crochet : {e.serrees && `${e.serrees} mailles serrées, `}crochet {e.crochet} mm
              </span>
            </li>
          ))}
        </ul>
      </section>

      <ChangerDeFil />
    </>
  )
}

function ChangerDeFil() {
  const [pelotes, setPelotes] = useState('')
  const [patron, setPatron] = useState('')
  const [fil, setFil] = useState('')
  const [a, b, c] = [lire(pelotes), lire(patron), lire(fil)]
  const resultat = a !== null && b !== null && c !== null ? pelotesDeRemplacement(a, b, c) : null
  return (
    <section>
      <h2>Changer de fil</h2>
      <p>Combien de pelotes acheter quand vous remplacez le fil du patron par un autre.</p>
      <form onSubmit={(e) => e.preventDefault()}>
        <Champ nom="Pelotes demandées par le patron" valeur={pelotes} changer={setPelotes} exemple="6" />
        <div className="duo">
          <Champ nom="Mètres par pelote, patron" valeur={patron} changer={setPatron} exemple="125" />
          <Champ nom="Mètres par pelote, votre fil" valeur={fil} changer={setFil} exemple="90" />
        </div>
      </form>
      <p className="resultat" role="status">
        {resultat && (
          <>
            <strong>{ecrirePelotes(resultat.pelotes)}</strong> pour {ecrire(resultat.metres, 0)} m. Choisissez
            un fil de même épaisseur.
          </>
        )}
      </p>
    </section>
  )
}

// --- Échantillon ---

function Echantillon() {
  useSaisie()
  return (
    <>
      <p>
        Faites un carré d'essai, puis comptez vos mailles et vos rangs sur 10 cm. Pelotine calcule
        combien en faire pour garder la taille du patron.
      </p>
      <Adapter titre="Mailles" exemples={['20', '22', '100']} />
      <Adapter titre="Rangs" exemples={['28', '30', '80']} />
    </>
  )
}

function Adapter({ titre, exemples }: { titre: 'Mailles' | 'Rangs'; exemples: string[] }) {
  const nom = titre.toLowerCase()
  const [patron, setPatron] = useState('')
  const [moi, setMoi] = useState('')
  const [nombre, setNombre] = useState('')
  const [p, m, n] = [lire(patron), lire(moi), lire(nombre, true)]
  return (
    <section>
      <h2>{titre}</h2>
      <form onSubmit={(e) => e.preventDefault()}>
        <div className="duo">
          <Champ nom={`${titre} du patron, sur 10\u00a0cm`} valeur={patron} changer={setPatron} exemple={exemples[0]} />
          <Champ nom={`Vos ${nom}, sur 10\u00a0cm`} valeur={moi} changer={setMoi} exemple={exemples[1]} />
        </div>
        <Champ entier nom={`Nombre de ${nom} dans le patron`} valeur={nombre} changer={setNombre} exemple={exemples[2]} />
      </form>
      <div className="resultat" role="status">
        {p !== null && m !== null && n !== null && (
          <>
            <p>
              Faites <strong>{ecrire(adapter(n, p, m))} {nom}</strong> au lieu de {ecrire(n)}, pour
              mesurer {ecrire(mesurer(n, p), 1)} cm.
            </p>
            {p !== m && (
              <p>
                Sans rien changer, votre ouvrage mesurerait {ecrire(mesurer(n, m), 1)} cm.
                {titre === 'Mailles' && ' Si le motif se répète, arrondissez à un nombre entier de motifs.'}
              </p>
            )}
          </>
        )}
      </div>
    </section>
  )
}

// --- Augmentations et diminutions ---

const FORMES = [
  { valeur: 'plat', nom: 'À plat, en rangs' },
  { valeur: 'rond', nom: 'En rond, en tours' },
] as const

function Repartition() {
  useSaisie()
  const [type, setType] = useState<Changement>('aug')
  const [forme, setForme] = useState<'plat' | 'rond'>('plat')
  const [mailles, setMailles] = useState('')
  const [nombre, setNombre] = useState('')
  const [m, n] = [lire(mailles, true), lire(nombre, true)]
  const pret = m !== null && n !== null
  const resultat = pret ? repartir(m, n, type, forme === 'rond') : null
  const court = CHANGEMENTS[type].court
  return (
    <>
      <form onSubmit={(e) => e.preventDefault()}>
        <label>
          À répartir
          <select value={type} onChange={(e) => setType(e.target.value as Changement)}>
            {Object.entries(CHANGEMENTS).map(([c, { nom }]) => (
              <option key={c} value={c}>
                {nom}
              </option>
            ))}
          </select>
        </label>
        <Filtre nom="Forme de l'ouvrage" choix={FORMES} actuel={forme} changer={setForme} />
        <div className="duo">
          <Champ entier nom="Mailles sur le rang" valeur={mailles} changer={setMailles} exemple="80" />
          <Champ
            entier
            nom={type === 'dim' ? 'Mailles à enlever' : 'Mailles à ajouter'}
            valeur={nombre}
            changer={setNombre}
            exemple="8"
          />
        </div>
      </form>
      <div className="resultat" role="status">
        {pret && !resultat && <p>Il n'y a pas assez de mailles sur ce rang. Répartissez sur plusieurs rangs.</p>}
        {resultat && (
          <>
            <ol>
              {resultat.etapes.map((e, i) => (
                <li key={i}>{ecrireEtape(e, court)}</li>
              ))}
              {resultat.fin > 0 && <li>{resultat.fin} m</li>}
            </ol>
            <p>
              Vous aurez <strong>{ecrire(resultat.total)} mailles</strong> à la fin du{' '}
              {forme === 'rond' ? 'tour' : 'rang'}.
            </p>
          </>
        )}
      </div>
      <p className="discret">
        m : maille. {type === 'dim'
          ? 'dim : 2 mailles travaillées ensemble.'
          : type === 'aug'
            ? 'aug : 2 mailles dans la même maille.'
            : 'aug : une maille ajoutée entre deux mailles.'}
      </p>
    </>
  )
}

// --- Glossaire ---

const TECHNIQUES = [
  { valeur: 'les deux', nom: 'Tout' },
  { valeur: 'crochet', nom: 'Crochet' },
  { valeur: 'tricot', nom: 'Tricot' },
] as const

function Glossaire() {
  const [recherche, setRecherche] = useState('')
  const [technique, setTechnique] = useState<Technique>('les deux')
  const termes = chercher(recherche, technique)
  return (
    <>
      <div role="search">
        <input
          type="search"
          aria-label="Chercher une abréviation ou un mot"
          placeholder="ms, bride, surjet…"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
        />
        <Filtre nom="Technique" choix={TECHNIQUES} actuel={technique} changer={setTechnique} />
      </div>
      {termes.length === 0 && <p role="status">Aucun mot ne correspond.</p>}
      <ul className="fiches">
        {termes.map((t) => (
          <li key={t.abr + t.nom}>
            <strong>
              {t.abr && `${t.abr} · `}
              {t.nom}
            </strong>
            <span>{insecables(t.sens)}</span>
          </li>
        ))}
      </ul>
      <p className="discret">
        Les abréviations changent d'un patron à l'autre : la légende du patron passe toujours avant
        cette liste.
      </p>
    </>
  )
}
