import { lazy, Suspense, useEffect, useState } from 'react'
import type { Projet } from './compteurs'
import { visibles } from './creations'
import { Aide } from './ecrans/Aide'
import { Bienvenue } from './ecrans/Bienvenue'
import { Assistant } from './ecrans/Assistant'
import { Creations } from './ecrans/Creations'
import { EditeurGrille } from './ecrans/EditeurGrille'
import { FormProjet } from './ecrans/FormProjet'
import { ImageEnGrille } from './ecrans/ImageEnGrille'
import { Liste } from './ecrans/Liste'
import { Outils } from './ecrans/Outils'
import { PageCreation } from './ecrans/PageCreation'
import { PageProjet } from './ecrans/PageProjet'
import { Sauvegarde } from './ecrans/Sauvegarde'
import { Statistiques } from './ecrans/Statistiques'
import { useDrive } from './drive/connexion'
import { remplacerPar, useRoute } from './route'
import { supprimer, useStockage } from './stockage'

const Lecteur = lazy(() => import('./ecrans/Lecteur'))
const Retouche = lazy(() => import('./ecrans/Retouche'))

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
  const [page, id, action, idPatron, retouche] = props.route
  const { stock, creations } = useStockage()
  const drive = useDrive()
  if (page === 'aide') return <Aide />
  if (page === 'sauvegarde') return <Sauvegarde projets={props.projets} />
  if (page === 'statistiques') return <Statistiques projets={props.projets} />
  if (page === 'outils') return <Outils outil={id} />
  if (page === 'creations') return <EcranCreation route={props.route} />
  if (page === 'nouveau') return <FormProjet projets={props.projets} />
  const projet = page === 'projet' && props.projets.find((p) => p.id === id)
  if (!projet) {
    const accueil = <Liste projets={props.projets} />
    const donnees = props.projets.length + stock.length + visibles(creations).length
    const nouveau = donnees === 0 && !drive.active
    return nouveau ? <Bienvenue>{accueil}</Bienvenue> : accueil
  }
  if (action === 'modifier') return <FormProjet key={projet.id} projet={projet} projets={props.projets} />
  if (action === 'assistant') return <Assistant key={projet.id} projet={projet} />
  const patron = action === 'patron' && projet.patrons.find((p) => p.id === idPatron)
  if (patron) {
    const EcranPatron = retouche === 'pages' ? Retouche : Lecteur
    return (
      <Suspense>
        <EcranPatron key={patron.id} projet={projet} patron={patron} />
      </Suspense>
    )
  }
  return <PageProjet key={projet.id} projet={projet} supprimer={props.supprimer} />
}

function EcranCreation({ route }: { route: string[] }) {
  const { creations } = useStockage()
  const [, id, action, idBloc] = route
  if (id === 'grille') return <ImageEnGrille />
  const creation = visibles(creations).find((c) => c.id === id)
  if (!creation) return <Creations />
  if (action === 'nouvelle-grille') return <ImageEnGrille key={id} creation={creation} />
  const bloc = action === 'grille' && creation.blocs.find((b) => b.id === idBloc)
  if (bloc && bloc.type === 'grille') {
    return <EditeurGrille key={bloc.id} creation={creation} bloc={bloc} />
  }
  return <PageCreation key={creation.id} creation={creation} />
}
