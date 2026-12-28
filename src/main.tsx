import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/fraunces/opsz.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { activerSauvegardeAuto } from './drive/connexion'
import { activerMisesAJour } from './miseAJour'
import './style.css'
import './patrons.css'
import './projet.css'
import './outils.css'
import './creations.css'
import './statistiques.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

activerMisesAJour()
activerSauvegardeAuto()
