import { Fragment, useState } from 'react'
import type { Projet } from '../compteurs'
import { copieEnRetard, lireDerniereCopie } from '../sauvegarde'
import { filtrer, grouper, type Filtre } from '../dossiers'
import { useDrive } from '../drive/connexion'
import { resumer } from '../parties'
import { usePhoto, useStockage } from '../stockage'
import { useInstallation } from '../useInstallation'
import { BoutonTheme } from './BoutonTheme'
import { BoutonRenommer, Filtres } from './Dossiers'
import { EtatSauvegarde } from './PanneauDrive'

/** Gardé en mémoire, pour retrouver la même liste en revenant d'un projet. */
let dernierFiltre: Filtre = { recherche: '', dossier: null }

export function Liste({ projets }: { projets: Projet[] }) {
  const { installee } = useInstallation()
  const [ouverture] = useState(Date.now)
  const derniere = lireDerniereCopie()
  const { stock, creations } = useStockage()
  const drive = useDrive()
  const [filtre, setFiltre] = useState(dernierFiltre)
  function changerFiltre(suivant: Filtre) {
    dernierFiltre = suivant
    setFiltre(suivant)
  }
  // Le dossier choisi disparaît quand son dernier projet en sort.
  const dossier = projets.some((p) => p.dossier === filtre.dossier) ? filtre.dossier : null
  const actuel = { ...filtre, dossier }
  const tries = filtrer(projets, actuel).sort((a, b) => b.modifieLe - a.modifieLe)
  const actifs = tries.filter((p) => !p.archive)
  const archives = tries.filter((p) => p.archive)

  return (
    <>
      <header className="accueil">
        <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="" width="56" height="56" />
        <h1>Pelotine</h1>
        <BoutonTheme />
      </header>
      <main>
        {!installee && !drive.active && (
          <p className="info">
            <strong>Installez l'app avant de créer vos projets.</strong> Sur iPhone, l'app
            installée ne retrouve pas ce qui a été créé dans Safari.{' '}
            <a href="#/aide">Voir comment faire</a>
          </p>
        )}
        {/* Avant la liste : on doit savoir si elle est à jour avant d'ouvrir un projet. */}
        {drive.active && <EtatSauvegarde projets={projets} />}
        {projets.length === 0 ? (
          <section>
            <h2>Votre premier projet</h2>
            <p>
              Pelotine suit vos projets de crochet et de tricot : rangs, mailles, rappels, temps
              passé et patrons. Elle marche aussi sans connexion.
            </p>
          </section>
        ) : (
          <h2>Mes projets</h2>
        )}
        {projets.length > 1 && (
          <Filtres projets={projets} filtre={actuel} changer={changerFiltre} />
        )}
        {projets.length > 0 && tries.length === 0 && <p>Aucun projet ne correspond.</p>}
        {grouper(actifs).map((g) => (
          <Fragment key={g.dossier}>
            {/* Un seul dossier affiché : son bouton, juste au-dessus, le nomme déjà. */}
            {g.dossier && dossier === null && <h3 className="dossier">{g.dossier}</h3>}
            <ul className="projets">
              {g.projets.map((p) => (
                <Carte key={p.id} projet={p} />
              ))}
            </ul>
          </Fragment>
        ))}
        {dossier && (
          <BoutonRenommer
            dossier={dossier}
            projets={projets}
            fini={(nom) => changerFiltre({ ...actuel, dossier: nom })}
          />
        )}
        <a className="bouton" href="#/nouveau">
          Nouveau projet
        </a>
        <a className="ajout" href="#/creations">
          Mes patrons et grilles
        </a>
        <a className="ajout" href="#/outils">
          Outils et stock
        </a>
        {archives.length > 0 && (
          <details open={filtre.recherche !== '' || undefined}>
            <summary>Projets archivés ({archives.length})</summary>
            <ul className="projets">
              {archives.map((p) => (
                <Carte key={p.id} projet={p} />
              ))}
            </ul>
          </details>
        )}
        {!drive.active && projets.length + stock.length + creations.length > 0 && (
          <p className={copieEnRetard([...projets, ...stock, ...creations], derniere, ouverture) ? 'info' : 'discret'}>
            Vos projets sont enregistrés seulement sur cet appareil.{' '}
            {derniere === null
              ? "Vous n'en avez encore aucune copie."
              : `Dernière copie : ${new Date(derniere).toLocaleDateString('fr-FR', { dateStyle: 'long' })}.`}{' '}
            <a href="#/sauvegarde">Les sauvegarder</a>
          </p>
        )}
      </main>
      <footer>
        <a href="#/sauvegarde">Sauvegarde</a>
        <a href="#/statistiques">Statistiques</a>
        <a href="#/aide">Installer l'app</a>
        <a href={`${import.meta.env.BASE_URL}confidentialite.html`}>Confidentialité</a>
        <a href={`${import.meta.env.BASE_URL}conditions.html`}>Conditions d'utilisation</a>
        <a href="https://github.com/TomuCard/pelotine">Code source</a>
      </footer>
    </>
  )
}

function Carte({ projet }: { projet: Projet }) {
  const photo = usePhoto(projet)
  return (
    <li>
      <a className="carte" href={`#/projet/${projet.id}`}>
        <span className="vignette">{photo && <img src={photo} alt="" />}</span>
        <span className="carte-texte">
          <strong>{projet.nom}</strong>
          <span>
            {resumer(projet)}
            {projet.chrono.depuis !== null && ' · chronomètre en marche'}
          </span>
        </span>
      </a>
    </li>
  )
}
