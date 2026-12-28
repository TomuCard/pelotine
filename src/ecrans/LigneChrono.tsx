import { useEffect, useState, type FormEvent } from 'react'
import { basculer, corriger, ecoule, formater } from '../chrono'
import type { Projet } from '../compteurs'
import { useSaisie } from '../saisie'
import { modifier } from '../stockage'
import { nombre } from './champs'
import { Dialogue } from './Dialogue'

function useMaintenant(actif: boolean) {
  const [maintenant, setMaintenant] = useState(Date.now)
  useEffect(() => {
    if (!actif) return
    const minuterie = setInterval(() => setMaintenant(Date.now()), 1000)
    return () => clearInterval(minuterie)
  }, [actif])
  return maintenant
}

export function LigneChrono({ projet }: { projet: Projet }) {
  const { chrono } = projet
  const marche = chrono.depuis !== null
  const maintenant = useMaintenant(marche)
  const [corrige, setCorrige] = useState(false)
  const temps = formater(ecoule(chrono, maintenant))

  return (
    <section className="chrono" aria-label="Chronomètre">
      <button
        type="button"
        className="compteur-nom"
        aria-label={`Temps passé ${temps}, corriger`}
        onClick={() => setCorrige(true)}
      >
        <span>Temps passé</span>
        <strong>{temps}</strong>
      </button>
      <button
        type="button"
        className={marche ? 'moins' : 'plus'}
        onClick={() =>
          void modifier(projet.id, (p) => ({ ...p, chrono: basculer(p.chrono, Date.now()) }))
        }
      >
        {marche ? 'Pause' : chrono.cumul > 0 ? 'Reprendre' : 'Démarrer'}
      </button>
      {corrige && <FormChrono projet={projet} fermer={() => setCorrige(false)} />}
    </section>
  )
}

function FormChrono({ projet, fermer }: { projet: Projet; fermer: () => void }) {
  useSaisie()
  const [minutes] = useState(() => Math.floor(ecoule(projet.chrono, Date.now()) / 60_000))

  async function valider(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const total = ((nombre(f, 'heures') ?? 0) * 60 + (nombre(f, 'minutes') ?? 0)) * 60_000
    const reussi = await modifier(projet.id, (p) => ({
      ...p,
      chrono: corriger(p.chrono, total, Date.now()),
    }))
    if (reussi) fermer()
  }

  return (
    <Dialogue titre="Corriger le temps" fermer={fermer}>
      <form onSubmit={valider}>
        <div className="duo">
          <label>
            Heures
            <input
              name="heures"
              type="number"
              inputMode="numeric"
              min={0}
              max={9999}
              defaultValue={Math.floor(minutes / 60)}
            />
          </label>
          <label>
            Minutes
            <input
              name="minutes"
              type="number"
              inputMode="numeric"
              min={0}
              max={59}
              defaultValue={minutes % 60}
            />
          </label>
        </div>
        <button className="bouton">Enregistrer</button>
        <button type="button" className="lien" onClick={fermer}>
          Annuler
        </button>
      </form>
    </Dialogue>
  )
}
