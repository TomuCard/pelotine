# Pelotine

Application gratuite et open source pour suivre ses projets de crochet et de tricot : compteurs de rangs, patrons, chronomètre et sauvegarde sur Google Drive. Elle s'inspire des fonctions de [Compte Rang - Tricot & Crochet](https://play.google.com/store/apps/details?id=com.row_counter&hl=fr), sans en reprendre le nom, le code, les textes ni les images.

**Ouvrir l'app : https://tomucard.github.io/pelotine/**

> **État : projets, compteurs, chronomètre, patrons annotés, grilles, statistiques, outils, stock, création de patrons et sauvegardes sont disponibles. La sauvegarde Google Drive reste à essayer avec de vrais comptes.** Ce document liste tout ce qu'il y a à faire. Une case cochée est une tâche terminée.

## Sommaire

1. [Ce qui est décidé](#ce-qui-est-décidé)
2. [Ce qui reste à décider](#ce-qui-reste-à-décider)
3. [Étape 0 : préparation](#étape-0--préparation)
4. [Étape 1 : première version](#étape-1--première-version)
5. [Étape 2 : patrons avancés](#étape-2--patrons-avancés)
6. [Étape 3 : outils](#étape-3--outils)
7. [Étape 4 : création de patrons](#étape-4--création-de-patrons)
8. [Hors périmètre](#hors-périmètre)
9. [Points à surveiller](#points-à-surveiller)
10. [Développer](#développer)

## Ce qui est décidé

- L'app s'appelle **Pelotine**.
- L'app ne coûte rien à faire tourner.
- Elle se partage facilement et se met à jour toute seule, sans APK à retélécharger.
- Elle est uniquement en français, glossaire compris.
- Chaque personne sauvegarde ses projets sur **son propre Google Drive**, dès la première version.

## Ce qui reste à décider

- [ ] La licence open source (MIT pour l'instant, simple et permissive)
- [ ] Le découpage en étapes, en particulier le contenu de la première version

### Choix techniques

| Besoin | Choix | Pourquoi |
|---|---|---|
| Type d'app | PWA (app web installable) | Un lien suffit pour l'installer sur Android et iPhone |
| Interface | React, TypeScript, Vite | Outils gratuits et très répandus |
| Données sur le téléphone | IndexedDB | Fonctionne hors ligne et accepte les fichiers PDF et photos |
| Affichage des patrons | PDF.js | Lecture des PDF directement dans l'app |
| Sauvegarde | API Google Drive | Pas de serveur à gérer |
| Hébergement | GitHub Pages | Gratuit pour un dépôt public |

## Étape 0 : préparation

**Dépôt et mise en ligne**
- [x] Créer le dépôt GitHub public avec ce README et la licence
- [x] Créer le projet React, TypeScript et Vite
- [x] Mettre en place les tests et la vérification du code
- [x] Publier automatiquement sur GitHub Pages à chaque nouvelle version

**Installation et mises à jour**
- [x] Rendre l'app installable (nom, icône, écran de démarrage)
- [x] La faire fonctionner hors ligne
- [x] Installer les mises à jour automatiquement, sans interrompre un rang en cours
- [x] Écrire une courte aide d'installation pour Android et iPhone
- [x] Guider un nouveau visiteur sur téléphone : installation, puis connexion Google

**Google**
- [x] Créer un projet Google Cloud et activer l'API Drive
- [ ] Configurer l'écran de connexion Google avec le seul accès `drive.appdata`
- [x] Publier une page d'accueil et une politique de confidentialité
- [ ] Passer l'app du mode « Test » au mode « Production » avant de la partager
- [ ] Faire valider le nom et le logo par Google, si nécessaire
- [ ] **Tester tôt la connexion Google dans l'app installée, sur un vrai iPhone et un vrai Android**

## Étape 1 : première version

Objectif : suivre un vrai projet du début à la fin, sans risque de perdre ses données.

**Projets**
- [x] Créer, modifier, dupliquer, archiver et supprimer un projet
- [x] Mener plusieurs projets en parallèle
- [x] Ajouter une photo, des notes, le fil et la taille de crochet ou d'aiguilles
- [x] Demander confirmation avant une suppression et permettre de l'annuler

**Affichage**
- [x] Passer en thème sombre, avec un noir pur pour les écrans OLED

**Compteurs**
- [x] Compter les rangs et les mailles, avec de gros boutons + et −
- [x] Annuler la dernière action et corriger la valeur à la main
- [x] Créer plusieurs compteurs par projet
- [x] Lier des compteurs secondaires au compteur global, avec un rang de départ ou une plage de rangs
- [x] Répéter un compteur (par exemple, repartir à 1 tous les 8 rangs)
- [x] Afficher un commentaire ou un rappel au bon rang
- [x] Garder l'écran allumé pendant l'ouvrage
- [x] Découper un projet en parties (couleurs, manches…), chacune avec son rang, ses pièces et ses rangs par pièce

**Chronomètre**
- [x] Démarrer, mettre en pause et reprendre, projet par projet
- [x] Garder un temps juste quand l'app est fermée ou l'écran verrouillé
- [x] Corriger le temps à la main

**Patrons**
- [x] Importer un PDF ou une ou plusieurs photos
- [x] Zoomer, changer de page et retrouver sa position à la réouverture
- [x] Surligner la ligne en cours, avec plusieurs couleurs
- [x] Voir le patron et le compteur sur le même écran

**Sauvegarde Google Drive**
- [x] Se connecter et se déconnecter de Google
- [x] Sauvegarder projets, compteurs, temps et patrons
- [x] Sauvegarder après chaque changement quand c'est possible, sinon au retour de la connexion
- [x] Afficher « Dernière sauvegarde : … » et prévenir si elle est trop ancienne
- [x] Proposer un bouton de reconnexion quand l'accès Google expire
- [x] Tout restaurer sur un nouveau téléphone
- [x] Gérer le cas où deux appareils ont modifié le même projet, sans rien écraser en silence
- [x] Conserver plusieurs sauvegardes précédentes
- [x] Prévenir si le Drive est plein

**Secours sans compte Google**
- [x] Exporter tous les projets dans un fichier et les réimporter
- [x] Demander au navigateur de protéger les données locales contre l'effacement automatique

**La première version est prête quand :**
- [ ] un projet complet peut être suivi en mode avion ;
- [ ] les données effacées d'un téléphone sont retrouvées depuis Google Drive ;
- [ ] une mise à jour arrive sans réinstallation et sans perte de données ;
- [ ] tout cela a été testé sur Android et sur iPhone.

## Étape 2 : patrons avancés

**Annotations**
- [x] Écrire du texte et dessiner sur un patron
- [x] Poser des signets
- [x] Noter un patron et garder un avis personnel

**Grilles**
- [x] Surligner une grille rang par rang et maille par maille
- [x] Ajouter le mode C2C (coin à coin)

**Retouche**
- [x] Recadrer et tourner une page
- [x] Découper un patron et recomposer les morceaux

**Autres imports**
- [ ] Importer une page web et la convertir en PDF
- [ ] Importer depuis Ravelry
- [ ] Choisir un petit relais en ligne gratuit pour ces deux imports

**Organisation et suivi**
- [x] Ranger les projets dans des dossiers et les filtrer
- [x] Voir ses statistiques par jour, semaine et mois
- [x] Suivre sa vitesse, sa régularité, et le temps, les pelotes et le coût de chaque projet

## Étape 3 : outils

- [x] Convertir les unités
- [x] Convertir les tailles de crochets, d'aiguilles et les épaisseurs de fil
- [x] Adapter un patron à son échantillon
- [x] Répartir les augmentations et les diminutions
- [x] Consulter un glossaire des abréviations
- [x] Gérer son stock de fils et de matériel
- [x] Calculer le coût d'un projet pour soi, avec le nombre de pelotes et leur prix

## Étape 4 : création de patrons

- [x] Écrire ses propres patrons, avec des photos et des liens vers des vidéos
- [x] Les exporter et les partager en PDF
- [x] Transformer une image en grille, avec choix de la taille et du nombre de couleurs, puis la colorier
- [x] Configurer les compteurs à partir des instructions d'un patron, avec un assistant

Le partage d'un patron par lien demanderait un hébergement en ligne. Il est à étudier séparément, seulement s'il peut rester gratuit.

## Hors périmètre

- Chat, forum et recherche d'utilisateurs à proximité
- Mode vendeur (clients et coûts de vente)
- Montres connectées et widgets
- Commande vocale
- Toute autre langue que le français pour l'interface

## Points à surveiller

- **Reconnexion à Google.** Sans serveur, l'accès à Drive est de courte durée et son renouvellement demande [une action de la personne](https://developers.google.com/identity/oauth2/web/guides/use-token-model). La sauvegarde ne peut donc pas être totalement invisible.
- **Parties.** Un projet qui en a s'écrit en version 6 dans le Drive : une app pas encore à jour affiche « version plus récente » jusqu'à sa mise à jour. Les autres projets ne changent pas de version. Changer d'onglet n'est pas une modification, donc ne crée pas de conflit entre deux appareils.
- **Archives.** Le Drive garde une copie de tous les projets par jour de sauvegarde, pour les 10 derniers jours utilisés. La copie du jour date de la première sauvegarde de la journée.
- **Format des sauvegardes.** Il a un numéro de version, à augmenter à chaque nouvelle donnée (voir `src/sauvegarde.ts`). Une app restée ancienne refuse alors la sauvegarde au lieu d'en perdre une partie.
- **Stock.** Il a son propre fichier dans le Drive, `stock`. Si deux appareils changent le même article, le changement le plus récent gagne. Les archives quotidiennes ne contiennent pas le stock ; la copie dans un fichier, si.
- **Patrons écrits dans l'app.** Chacun a son fichier dans le Drive, `creation-<id>`, et ses images à part. S'il change sur deux appareils à la fois, les deux versions sont gardées. Comme le stock, ils ne sont pas dans les archives quotidiennes. Un projet qui en utilise un en garde une copie en PDF.
- **Vidéos.** Un patron ne contient que leur adresse : les fichiers rempliraient vite le Drive.
- **Assistant.** Il lit le texte d'un patron en français, sur l'appareil. Il ne lit ni les photos ni les PDF scannés, et peut se tromper : il propose, la personne valide.
- **Tailles et épaisseurs de fil.** Les tailles américaines et les épaisseurs viennent du [Craft Yarn Council](https://www.craftyarncouncil.com/standards/hooks-and-needles), les anciens numéros britanniques de [Garnstudio](https://www.garnstudio.com/conversions.php?cid=8) et de [Black Sheep Wools](https://www.blacksheepwools.com/blogs/news/knitting-needle-conversion-chart).
- **Pages retouchées.** Le fichier importé n'est jamais modifié : recadrer, tourner, couper ou coller ne change que la façon de le montrer.
- **Mode « Test » de Google.** Il est limité à 100 personnes et les autorisations [expirent au bout de 7 jours](https://support.google.com/cloud/answer/15549945). Il convient au développement, pas au partage.
- **Accès demandé à Drive.** `drive.appdata` est [classé non sensible par Google](https://developers.google.com/workspace/drive/api/guides/api-specific-auth) et se limite aux données de l'app. Il faut vérifier ce que deviennent ces données si la personne retire l'accès à l'app, et l'en avertir.
- **Effacement local.** Safari peut [effacer les données d'un site](https://developer.mozilla.org/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria) sans interaction pendant 7 jours d'utilisation du navigateur. Il faut encourager l'installation sur l'écran d'accueil et la sauvegarde Drive.
- **Limites de GitHub Pages.** [1 Go par site et environ 100 Go de trafic par mois](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits). Les patrons des utilisateurs n'y sont jamais stockés, donc cela devrait largement suffire.
- **Droits d'auteur.** Ne jamais mettre dans le dépôt public un patron dont on n'a pas les droits, même pour un test.

## Développer

Il faut [Node.js](https://nodejs.org) 22.

```sh
npm install
npm run dev      # lancer l'app en local
npm test         # lancer les tests
npm run lint     # vérifier le code
npm run build    # construire la version à publier
npm run icons    # régénérer les icônes
```

Chaque envoi sur la branche `main` est vérifié, puis publié sur GitHub Pages. L'app installée cherche les nouvelles versions à son ouverture, puis toutes les heures. Elle les installe quand elle passe en arrière-plan.

## Licence

[MIT](LICENSE)
