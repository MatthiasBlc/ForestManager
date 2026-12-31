# Roadmap - V2.2

La premiere case non cochee est le point de reprise. Cocher au fil de l'eau.

Classe par release : une section par version taguee, un lot = une branche `lot/v<X.Y.0>`, un hotfix = une version de patch [D229] (procedure : `../Reference/Architecture.md` S13). Les actions infra et les idees ne sont rattachees a aucune release.

## `v2.2.0` - Corrections et petites evolutions (en prod le 2026-11-18)

Decide avec le proprietaire le 2026-11-18 : tout le lot part ensemble en preprod puis en prod, sans hotfix separe pour l'import texte.

Fait et committe sur `Developement` :

- [x] Import par texte colle : etapes en blocs "ETAPE N", lignes parasites ecartees [D222]
- [x] Ordre des tags dans une famille, choisi comme l'ordre des familles [D223]
- [x] Geste retour d'Android coherent avec la fleche de retour d'une recette [D224]

Faits en parallele par trois sous-agents, puis repris sur `Developement` :

- [x] Reimport d'un export dans F-AJOUT-RECETTE [D192, D225] : shared, API, web, E2E (parcours 20), docs. Plan : `1-Plan-Reimport.md` ; libelles de l'ecran a relire en preprod
- [x] Changelog public, lisible sans connexion sur `/news` (case par version) ; Markdown en ligne dans les notes de version [D226]
- [x] E2E WebKit (iPhone) en job de CI a part et informatif ; `npm run e2e:webkit` en local [D195, D227]

Integration et mise en ligne :

- [x] Bilan des trois agents ; choix de D226 et D227 valides au selecteur par le proprietaire
- [x] Fusion des trois branches dans `Developement` ; `npm test` (1809/1809), `npm run e2e` (25 passes, 1 saute), lint et typecheck au vert
- [x] Preprod : PR `Developement` -> `master`, verification pas a pas avec le proprietaire. Premier passage le 2026-11-18 au vert (import texte, ordre des tags, fleche de retour, reimport, changelog public et Markdown) ; correctif du texte de la feuille "Importer un export" (affiche a l'ecran) a repasser en preprod ; geste retour a voir sur un vrai Android
- [x] Prod `v2.2.0` (2026-11-18) : fusion de la PR #37, tag, changelog publie (visible sans connexion, notification a tous) ; ordre des tags de Saison (Printemps, Ete, Automne, Hiver) et Palier (Incontournable, Regulier, Occasionnel, A tester) regle

## Hotfixes `v2.2.x`

Depuis `master` dans `hotfix/<sujet>`, puis fusionnes dans le lot en cours.

### `v2.2.1` - Patch planning (en prod le 2026-11-23) [D230]

Retours d'usage du 2026-11-23, choix au selecteur ; plan `4-Plan-Patch-Planning.md`. A faire avant C9.

- [x] Etude et choix au selecteur ; D230 au journal, CDC S4.6 et Parcours P10 a jour
- [x] Ouvrir `hotfix/planning` (2026-11-23) : depuis le commit de `lot/v2.3.0`, dont le code est celui de `master` (`v2.2.0`) et qui n'ajoute que des docs, pour eviter un conflit de docs ; lot laisse en l'etat
- [x] Etape 1 : recette aux portions du repas (`?servings=`), accueil compris (l API renvoie les portions effectives)
- [x] Etape 2 : gestes inverses au planning (clic gauche / toucher : F-REPAS ; clic droit / appui long : la recette)
- [x] Etape 3 : raccourcis du texte libre
- [x] Etape 4 : grille ponctuelle avant generation (shared, API, web) : etape "Repas a generer" apres "Suivant"
- [x] Etape 5 : docs (Plan-Tests, Parcours, ecarts au plan) ; verification complete (1815 tests, 25 E2E, lint, typecheck) et revue a 390 px dans Chrome sur la dev (compte de test) ; changelog : brouillon genere par la CI depuis les commits `fix:`, a reformuler a la mise en prod
- [x] CI de la PR #39 : `verify` en echec sur `npm audit` (avis GHSA-7589-6fvf-x4pw, ReDoS dans `effect` <= 3.22.0, tire par `@prisma/config` 7.10.1, outil en ligne de commande seulement) ; `overrides` `@prisma/config` -> `effect` 3.22.4 sur `hotfix/planning` (2026-11-23), tests et E2E au vert
- [x] Preprod verifiee sur ordinateur (2026-11-23) : gestes, portions, raccourcis, generation ; le proprietaire demande l'accordeon facultatif et la grille (D230 complete), fait sur `hotfix/planning` avant la prod
- [x] PR #41 `hotfix/planning` -> `Developement` (accordeon et grille), preprod revue sur ordinateur ; PR #39 `Developement` -> `master` fusionnee : prod `v2.2.1` taguee (2026-11-23), controlee dans Chrome (lecture seule) ; changelog publie (2 nouveautes, 2 ameliorations, visible sans connexion, notification a tous)
- [x] `Developement` fusionne dans `lot/v2.3.0` (lot = `Developement` = `1780d9a`) ; `hotfix/planning` supprimee ; actions infra laissees en l'etat par le proprietaire

## `v2.3.0` - Liste de courses (branche `lot/v2.3.0`)

- [x] Ouvrir la branche `lot/v2.3.0` depuis `Developement` (2026-11-18, poussee)
- [x] C9 Module liste de courses (CDC S4.7, F-SHP ; droits [D141] ; conversions et rayons deja en base [D36]) : choix tranches au selecteur le 2026-11-18 [D228], maquette `3-Maquette-C9.html` validee, plan `2-Plan-C9.md` ; sections, doublons et gestes revus a l'ouverture [D231] ; en TDD
- [x] Editeur de recette : saisir la note d'une ligne d'ingredient ("ou bouillon de legumes", "une poignee") et la marquer facultative ; aujourd'hui affichees et gardees a l'enregistrement, mais seulement remplies par l'import ou l'API (`draft.ts`). Etude et choix au selecteur, puis TDD (demande du proprietaire, 2026-11-23) : fait [D232], migration `ingredient_optional` (precisions "facultatif" converties au deploy)
- [x] Fermeture du lot : `Developement` fusionne dans le lot, `npm test`, `npm run e2e`, lint et typecheck au vert ; PR `lot/v2.3.0` -> `Developement`
- [x] Preprod : PR `Developement` -> `master`, verification pas a pas avec le proprietaire (premier deploy en echec : notes de version trop longues, corrige par `fix(ci)`)
- [x] Prod `v2.3.0` : fusion, tag, changelog publie (2026-11-23, visible sans connexion, notification a tous)
- [x] Suppression de la branche `lot/v2.3.0`, apres avoir repris ses derniers commits de docs dans `lot/v2.4.0` (ouvert et pousse)

## Hotfixes `v2.3.x`

### `v2.3.1` - Menu des sections de la liste de courses

Retour du proprietaire le 2026-11-25 : dans "Gerer les sections", le menu "..." d'une section s'ouvrait sous la feuille (pas de `z-index`), impossible de renommer, deplacer ou supprimer une section. Branche `hotfix/menu-sections`, ouverte depuis `lot/v2.4.0` (code de `master`, seulement des docs en plus).

- [x] Correctif en TDD : etape 8 du parcours E2E 21 (renommer une section par son menu), rouge puis vert ; niveau `--z-menu` entre les feuilles et les toasts. `npm run test:web` 551/551, E2E 26/26, lint et typecheck au vert, revue dans Chrome sur la dev
- [x] Le proprietaire pousse `hotfix/menu-sections`, PR #45 -> `Developement`, fusion
- [x] Preprod : PR #46 `Developement` -> `master`, CI verte ; menu d'une section verifie dans Chrome (Testperso), au-dessus de la feuille
- [x] Prod `v2.3.1` (2026-11-25) : fusion de la PR #46, tag ; correctif present dans la feuille de style servie ; changelog "Liste de courses" (1 correction) publie, visible sans connexion, notification a tous. `registry-prune` en echec (registry injoignable depuis le runner, `curl` 28 apres 134 s), non bloquant, a relancer
- [x] `Developement` fusionne dans `lot/v2.4.0`, `hotfix/menu-sections` supprimee

### `v2.3.2` - Retours d'usage [D233]

Retours du proprietaire le 2026-11-30, choix au selecteur. Branche `hotfix/retours-usage`, ouverte depuis `lot/v2.4.0` (code de `master`, seulement des docs en plus). Sans migration.

- [x] Planning : "Remplacer les repas non verrouilles" coche d'office ; proposition d'un repas directe ("Une autre", "Garder") ; semaine gardee 24 h sur l'appareil
- [x] Notifications : marquer comme lue depuis la liste
- [x] Recettes : tags dans les suggestions ; ingredients a glisser par leur poignee ; changement d'ordre visible dans les differences
- [x] Connexion : "Rester connecte" coche d'office, 90 jours glissants, inscription comprise [D234]
- [x] Tag global "Long" cree en prod (famille Pratique, 2026-11-30)
- [x] Verification complete (2034 tests, E2E 26 passes et 1 saute, lint, typecheck) et revue dans Chrome sur la dev
- [x] Prod, admin : les 3 nouveaux ingredients revus (2026-11-30 ; detail : `5-Revue-Ingredients.md`)
- [x] Le proprietaire pousse `hotfix/retours-usage`, PR #47 -> `Developement`, fusion (2026-11-30, CI verte)
- [x] Preprod : PR #48 `Developement` -> `master`, CI verte, preprod en `2.3.2` (2026-11-30) ; verifiee dans Chrome (Testperso) et a deux comptes de test (navigateur separe, ecran tactile emule) ; pas vu sur un vrai telephone
- [x] Prod `v2.3.2` (2026-11-30) : fusion de la PR #48, CI et `registry-prune` verts, tag ; changelog "Retours d'usage" (2 nouveautes, 4 ameliorations) publie, visible sans connexion, notification a tous
- [x] `Developement` fusionne dans `lot/v2.4.0` (2026-11-30)
- [x] `hotfix/retours-usage` supprimee (local et GitHub, 2026-11-30)

## `v2.4.0` (branche `lot/v2.4.0`, contenu a choisir)

- [x] Ouvrir la branche `lot/v2.4.0` depuis `Developement`, y reprendre les docs de `lot/v2.3.0` (2026-11-25, poussee)
- [x] `docker/registry-prune.sh` : delai de connexion court et nouvelles tentatives sur les appels au registry (`--connect-timeout`, `--retry`), pour qu'un registry momentanement injoignable ne bloque pas le job plus de 2 minutes (echec du 2026-11-25) : fait le 2026-12-07 (connexion 10 s, appel 30 s, 3 reprises, 60 s au plus ; job limite a 10 min)
- [x] Editeur de recette : la liste de suggestions d'ingredients est coupee par le bas du bloc sur la derniere ligne (`overflow-hidden` de la carte dans `recipe-editor-page.tsx`, depuis C3.2 ; vu en preprod le 2026-11-30, la troisieme proposition etait invisible). En TDD, carte Etapes a verifier aussi : corrige en TDD le 2026-11-30
- [x] Editeur de recette, tags : un tag cree dans la feuille puis "OK" et "Enregistrer" aussitot est cree mais pas pose sur la recette (`create` de `recipe-tags-field.tsx` ne l'ajoute qu'apres plusieurs allers-retours ; vu en preprod par un script, anterieur a `v2.3.2`) : attendre la fin avant de fermer ou d'enregistrer : corrige en TDD le 2026-11-30
- [x] Glisser d'un ingredient [D233] : la ligne soulevee montre "-" a la place de l'unite (le clone ne reprend pas la valeur du `select`, `makeGhost` de `use-pointer-drag.ts`) ; visuel seulement : corrige en TDD le 2026-11-30
- [x] Etude de l'accueil par espace : choix au selecteur le 2026-11-30 [D236], `6-Etude-Accueil.md`
- [x] Accueil par espace : maquette `7-Maquette-Accueil.html` et details valides apres revue (2026-11-30)
- [x] Etude du droit d'edition donne a une personne : details au selecteur le 2026-11-30 [D235], `8-Etude-Droit-Edition.md`
- [x] Droit d'edition : realisation en TDD (5 etapes, fin de `8-Etude-Droit-Edition.md`), avant l'accueil par espace
  - [x] Etape 1 : table `RecipeEditGrant`, droit (`rightsOf`), tests du droit (2026-11-30)
  - [x] Etape 2 : routes `editors`, nettoyage (`onMemberLeft`), `trustProposer` et `trustSpace` (2026-11-30)
  - [x] Etape 3 : notifications (API et messages web) (2026-11-30)
  - [x] Etape 4 : web (E-MEMBRES, E-SUGGESTION, rappel de l'editeur) (2026-12-07)
  - [x] Etape 5 : E2E a deux comptes (parcours 22), docs (2026-12-07)
- [x] Accueil par espace : realisation en TDD (6 etapes, fin de `6-Etude-Accueil.md`) (2026-12-07)
  - [x] Etape 1 : shared (`kinds`, `alwaysOn`), migration `20261207100000_space_home`, module `home`, E-MODULES, navigation et arrivee (2026-12-07)
  - [x] Etape 2 : API de l'accueil d'un espace (reglage, depart, quatre widgets limites a l'espace), matrice de permissions, temps reel
  - [x] Etape 3 : web (page, "Personnaliser l'accueil", "Proposer a tout l'espace", hors ligne) (2026-12-07)
  - [x] Etape 4 : raccourcis (API puis web, liens d'ouverture) (2026-12-07)
    - [x] API : registre, droits, tags, widget `home.shortcuts` (2026-12-07)
    - [x] Web : tuiles et pastilles, feuille de choix (retour, tags), liens `recipes?add=1` et `shopping?fromPlan=1` (2026-12-07)
  - [x] Etape 5 : widgets neufs (En attente, Courses, Idees, Que cuisiner ?) (2026-12-07)
    - [x] API : `shopping.list`, `meal-plan.ideas`, `recipes.pending` (fixe en tete), `recipes.what-to-cook` et sa route (2026-12-07)
    - [x] Web : widgets, compteur d'en-tete, "En attente" en tete (feuille de demande de partage), "Proposer une idee", "Une autre" (hors ligne) (2026-12-07)
  - [x] Etape 6 : E2E (parcours 23, mobile et bureau), revue dans Chrome, docs (Parcours P20, Permissions, Plan de tests) (2026-12-07)
- [x] Etude des idees de repas dans la generation : choix au selecteur le 2026-12-07 [D237], `9-Etude-Idees.md`
- [x] Idees de repas dans la generation : realisation en TDD (3 etapes, fin de `9-Etude-Idees.md`) (2026-12-08)
  - [x] Etape 1 : API (migration, regle "Idees de repas", lien du repas, liste et "Remettre", tirage, widget, temps reel)
  - [x] Etape 2 : web (feuille et ligne de regle, page Idees "Deja planifiees", "Garder" d'un seul repas) (2026-12-08)
  - [x] Etape 3 : E2E (parcours 24), revue dans Chrome, docs (Parcours P10, Permissions, Plan de tests) (2026-12-08)
- [x] Autre contenu du lot : idees de repas dans la generation [D237] (choisi le 2026-12-07) ; le lot se ferme ensuite
- [x] Fermeture du lot : `Developement` fusionne dans le lot, `npm test`, `npm run e2e`, lint et typecheck au vert ; PR `lot/v2.4.0` -> `Developement` (2026-12-08)
- [x] Preprod : PR `Developement` -> `master`, verification pas a pas avec le proprietaire (migrations `space_home` et `meal_idea_link`) (2026-12-08, PR #50)
- [x] Prod `v2.4.0` : fusion, tag, changelog publie (2026-12-08)
- [x] Suppression de la branche `lot/v2.4.0`, apres avoir repris ses derniers commits de docs dans le lot suivant (constatee le 2026-12-29)

## Release `v2.5.0` - Films et series, suivi personnel [D238]

- [x] Etude `10-Etude-Films-Series.md` : besoin, sources, regles, acces, UX (2026-12-29)
- [x] Points ouverts tranches au selecteur, portes au journal et au CDC [D238, D239] (2026-12-29)
- [x] Audit UX complet, mobile d'abord [D239] : constats classes, corrections choisies au selecteur [D240], `11-Audit-UX.md` (2026-12-29)
- [x] Corrections UX retenues [D240], en TDD (constats : `11-Audit-UX.md` S3 ; releve apres corrections : S7) (2026-12-31)
  - [x] Etape 1 : actions hors ligne qui repartent seules (C2), pages sans copie hors ligne (C1), accueil coupe (B1), listes mal formees (G2), titres coupes (G4) (2026-12-29)
  - [x] Etape 2 : navigation, barre de modules et feuille de l'espace (B2), reperes de page (D3, D4), lien "Aller au contenu" (C3) (2026-12-29)
  - [x] Etape 3 : planning (G1, G5), doublons (D1, D2) (2026-12-31)
  - [x] Etape 4 : cibles a 44 px (G3) (2026-12-31)
  - [x] Etape 5 : E2E (accueil sans debordement a 360 px, "axe" sur la feuille de l'espace), nouveau releve mobile, liens isoles a 44 px, docs (Parcours, Design system) (2026-12-31)
- [ ] Essai de TMDB (cle creee par le proprietaire) : francais, plateformes en France, titres absents de Wikidata et TVmaze
- [ ] Maquette du module, validee avant le code : `12-Maquette-Films-Series.html` ecrite le 2026-12-31, validation en attente
- [ ] Socle : statut `PRIVATE`, statuts ouverts centralises
- [ ] API : titres, cache et purge, suivi, rattrapage, export, suppression de compte
- [ ] Web : page, fiche, recherche, widget, hors ligne
- [ ] E2E (fausse source, sans reseau), revue dans Chrome, docs
- [ ] Fermeture du lot, preprod, prod

## Release `v2.6.0` - Films et series, groupe [D238]

- [ ] Listes communes, "Ca me tente", "Vu ensemble", plateformes du foyer, octroi automatique aux espaces perso (a detailler a l'ouverture du lot)

## Releases suivantes (version a fixer a l'ouverture du lot)

- [ ] Autres nouveaux modules : etude et decision pour chacun, a choisir parmi les idees ci-dessous ; chaque module retenu ouvre sa section de release

## Actions infra du proprietaire (reprises de C8, non bloquantes)

- [ ] Menage du registry (a revoir ensemble) : tache planifiee de nuit pour `registry-gc` (ou registry en lecture seule pendant le collect) ; pas de `--delete-untagged` tant que des tags gardes sont d'anciennes images avec index ; `REGISTRY_HTTP_DEBUG_ADDR` a retirer du reseau `proxy` (detail : `../Archive/Rework-V2/31-Mise-en-prod.md` S6)
- [ ] Vraie IP des clients derriere Cloudflare : `trustedIPs` de Traefik a regler (`TRUST_PROXY=3` deja fait) ; reglage et verification dans `../Reference/Architecture.md` S13
- [x] Mise en preprod puis en prod de `v2.3.0` : "Liste de courses" passe a "Disponible" dans A04 (preprod et prod, 2026-11-23) ; l'accorder ensuite aux espaces qui le demandent (A11)
- [ ] Retirer la lecture publique des buckets V1 `forestmanager-images-preprod` / `-prod` (`mc anonymous set none`) [D167]

## Idees a etudier (pas encore dans un lot)

Chacune passe par une etude et une decision avant d'entrer dans un lot.

- [ ] Module "On joue a quoi ?" : liste de jeux d'un espace, a partir d'une API publique (nouveau module par le registre [D40], acces sur demande [D33])
- [ ] Visite guidee pour les nouveaux utilisateurs (rail, modules, ajout de recette), si l'ecran de bienvenue [D61] ne suffit pas
- [ ] Bot Discord pour les notifications [D202]
