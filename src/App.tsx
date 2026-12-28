import { lazy, Suspense, useEffect, useState } from 'react'
import type { Projet } from './compteurs'
import { Aide } from './ecrans/Aide'
import { FormProjet } from './ecrans/FormProjet'
import { Liste } from './ecrans/Liste'
import { PageProjet } from './ecrans/PageProjet'
import { Sauvegarde } from './ecrans/Sauvegarde'
import { remplacerPar, useRoute } from './route'
import { supprimer, useStockage } from './stockage'

const Lecteur = lazy(() => import('./ecrans/Lecteur'))

const DELAI_ANNULATION = 10_000

export function App() {
  const { projets, erreur } = useStockage()
  const route = useRoute()
  const [supprime, setSupprime] = useState<{ nom: string; restaurer: () => void } | null>(null)

  const adresse = route.join('/')
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [adresse])
  useEffect(() => {
    if (!supprime) return
    const minuterie = setTimeout(() => setSupprime(null), DELAI_ANNULATION)
    return () => clearTimeout(minuterie)
  }, [supprime])

  async function supprimerProjet(projet: Projet) {
    const restaurer = await supprimer(projet)
    if (!restaurer) return
    remplacerPar('')
    setSupprime({ nom: projet.nom, restaurer })
  }

  return (
    <>
      {erreur && (
        <p className="erreur" role="alert">
          {erreur}
        </p>
      )}
      {projets && <Ecran route={route} projets={projets} supprimer={supprimerProjet} />}
      {supprime && (
        <div className="avis" role="status">
          <span>« {supprime.nom} » est supprimé.</span>
          <button
            type="button"
            onClick={() => {
              supprime.restaurer()
              setSupprime(null)
            }}
          >
            Restaurer
          </button>
        </div>
      )}
    </>
  )
}

function Ecran(props: {
  route: string[]
  projets: Projet[]
  supprimer: (projet: Projet) => void
}) {
  const [page, id, action, idPatron] = props.route
  if (page === 'aide') return <Aide />
  if (page === 'sauvegarde') return <Sauvegarde projets={props.projets} />
  if (page === 'nouveau') return <FormProjet />
  const projet = page === 'projet' && props.projets.find((p) => p.id === id)
  if (!projet) return <Liste projets={props.projets} />
  if (action === 'modifier') return <FormProjet key={projet.id} projet={projet} />
  const patron = action === 'patron' && projet.patrons.find((p) => p.id === idPatron)
  if (patron) {
    return (
      <Suspense>
        <Lecteur key={patron.id} projet={projet} patron={patron} />
      </Suspense>
    )
  }
  return <PageProjet key={projet.id} projet={projet} supprimer={props.supprimer} />
}
