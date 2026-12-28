import { useMemo, useState } from 'react'
import { analyser, proposer, type Partie } from '../assistant'
import type { Projet } from '../compteurs'
import { allerVers } from '../route'
import { useSaisie } from '../saisie'
import { lirePages, modifier } from '../stockage'
import { BoutonRetour } from './BoutonRetour'

/** Propose des compteurs et des rappels à partir du texte d'un patron. */
export function Assistant({ projet }: { projet: Projet }) {
  useSaisie()
  const [texte, setTexte] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [choisie, setChoisie] = useState(0)
  const parties = useMemo(() => analyser(texte), [texte])
  const indice = Math.min(choisie, Math.max(0, parties.length - 1))
  const pdfs = projet.patrons.filter((p) => p.type === 'pdf')

  function changerTexte(suivant: string) {
    setTexte(suivant)
    setChoisie(0)
    setMessage(null)
  }

  async function lirePatron(id: string) {
    setMessage('Lecture du patron…')
    try {
      const pages = await lirePages(id)
      const { lireTextePdf } = await import('../pdf')
      const lu = await lireTextePdf(pages![0])
      changerTexte(lu)
      if (lu === '') {
        setMessage("Ce PDF ne contient que des images : son texte ne peut pas être lu. Recopiez les rangs ci-dessous.")
      }
    } catch {
      setMessage("Ce patron n'a pas pu être lu.")
    }
  }

  return (
    <>
      <nav>
        <BoutonRetour vers={`#/projet/${projet.id}`} nom={projet.nom} />
      </nav>
      <main>
        <h1>Régler les compteurs</h1>
        <p>
          Pelotine cherche les rangs et les répétitions dans le texte d'un patron en français, puis
          vous propose des compteurs et des rappels. Rien n'est ajouté sans votre accord.
        </p>
        {pdfs.length > 0 && (
          <>
            <strong>Lire un patron du projet</strong>
            <div className="filtres">
              {pdfs.map((p) => (
                <button key={p.id} type="button" onClick={() => void lirePatron(p.id)}>
                  {p.nom}
                </button>
              ))}
            </div>
          </>
        )}
        <label>
          {pdfs.length > 0 ? 'Ou coller le texte ici' : 'Coller le texte du patron ici'}
          <textarea
            rows={8}
            value={texte}
            placeholder={'Rang 1 : 20 ms\nRang 2 : 1 ml, 20 ms\nRépéter les rangs 1 et 2 10 fois'}
            onChange={(e) => changerTexte(e.target.value)}
          />
        </label>
        {message && <p role="status">{message}</p>}
        {texte.trim() !== '' && parties.length === 0 && (
          <p role="status">
            Aucun rang trouvé. Chaque instruction doit commencer par son numéro, par exemple
            « Rang 1 : 20 ms ».
          </p>
        )}
        {parties.length > 1 && (
          <label className="espace">
            Partie de l'ouvrage
            <select value={indice} onChange={(e) => setChoisie(Number(e.target.value))}>
              {parties.map((p, i) => (
                <option key={i} value={i}>
                  {p.nom} ({p.etapes.length} {p.etapes.length === 1 ? 'instruction' : 'instructions'})
                </option>
              ))}
            </select>
          </label>
        )}
        {parties[indice] && (
          <Reglages key={`${indice} ${texte}`} projet={projet} partie={parties[indice]} />
        )}
      </main>
    </>
  )
}

const compter = (n: number, un: string) => `${n} ${un}${n > 1 ? 's' : ''}`
const enNombre = (s: string) => (/^\d{1,5}$/.test(s) && Number(s) > 0 ? Number(s) : null)

function Reglages({ projet, partie }: { projet: Projet; partie: Partie }) {
  // Un projet déjà réglé continue avec une autre partie ; sinon, le patron commence au rang 1.
  const [depart, setDepart] = useState(String(projet.rappels.length === 0 ? 1 : projet.rang + 1))
  const [fins, setFins] = useState(() => partie.repetitions.map((r) => (r.fin === null ? '' : String(r.fin))))
  const [exclues, setExclues] = useState<ReadonlySet<number>>(new Set())
  const [occupe, setOccupe] = useState(false)
  const premier = enNombre(depart)

  const { compteurs, rappels } = proposer(
    {
      ...partie,
      etapes: partie.etapes.filter((_, i) => !exclues.has(i)),
      repetitions: partie.repetitions.map((r, i) => ({ ...r, fin: enNombre(fins[i]) })),
    },
    premier ?? 1,
  )
  const total = compteurs.length + rappels.length

  async function ajouter() {
    setOccupe(true)
    const reussi = await modifier(projet.id, (p) => ({
      ...p,
      compteurs: [...p.compteurs, ...compteurs],
      rappels: [...p.rappels, ...rappels].sort((a, b) => a.rang - b.rang),
    }))
    setOccupe(false)
    if (reussi) allerVers(`projet/${projet.id}`)
  }

  return (
    <section>
      <h2>{partie.nom}</h2>
      <label>
        Rang du projet où commence cette partie
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={99999}
          value={depart}
          onChange={(e) => setDepart(e.target.value)}
        />
      </label>

      {partie.repetitions.map((r, i) => {
        const fin = enNombre(fins[i])
        const fois = fin === null ? null : (fin - r.de + 1) / (r.a - r.de + 1)
        return (
          <label key={i} className="espace">
            {r.a === r.de ? `Rang ${r.de} répété` : `Rangs ${r.de} à ${r.a} répétés`} jusqu'au rang{' '}
            <small>
              {fois === null
                ? '(vide : sans fin)'
                : Number.isInteger(fois)
                  ? `(${fois} fois en tout)`
                  : '(la dernière répétition est incomplète)'}
            </small>
            <input
              type="number"
              inputMode="numeric"
              min={r.a}
              max={99999}
              value={fins[i]}
              onChange={(e) => setFins(fins.map((f, k) => (k === i ? e.target.value : f)))}
            />
          </label>
        )
      })}

      <h3>Rappels à afficher</h3>
      <ul className="etapes">
        {partie.etapes.map((e, i) =>
          e.texte === '' ? null : (
            <li key={i}>
              <label className="choix">
                <input
                  type="checkbox"
                  checked={!exclues.has(i)}
                  onChange={() => {
                    const suite = new Set(exclues)
                    if (!suite.delete(i)) suite.add(i)
                    setExclues(suite)
                  }}
                />
                <span>
                  <strong>{e.titre}</strong> {e.texte}
                </span>
              </label>
            </li>
          ),
        )}
      </ul>
      <button type="button" className="bouton" disabled={total === 0 || premier === null || occupe} onClick={() => void ajouter()}>
        {total === 0
          ? 'Rien à ajouter'
          : `Ajouter ${[
              compteurs.length > 0 && compter(compteurs.length, 'compteur'),
              rappels.length > 0 && compter(rappels.length, 'rappel'),
            ]
              .filter(Boolean)
              .join(' et ')}`}
      </button>
    </section>
  )
}
