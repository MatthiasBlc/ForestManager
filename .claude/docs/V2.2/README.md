# V2.2

Chantier ouvert le 2026-11-18, apres la mise en prod de la `v2.1.0` : module liste de courses, reimport de l'export, E2E Safari, et les idees a etudier.

## Ordre de lecture

1. Ce README (etat et reprise).
2. `Roadmap.md` : la premiere case non cochee est le point de reprise.
3. `9-Etude-Idees.md` : idees de repas dans la generation [D237] ; `6-Etude-Accueil.md` et `7-Maquette-Accueil.html` : accueil par espace [D236] ; `8-Etude-Droit-Edition.md` : droit d'edition [D235] ; `5-Revue-Ingredients.md` : revue des ingredients de la prod (faite) ; `4-Plan-Patch-Planning.md` : patch planning `v2.2.1` en cours [D230] ; `2-Plan-C9.md` : plan de la liste de courses [D228] ; `1-Plan-Reimport.md` : reimport (fait).
4. `../Reference/CDC.md` : S1 a S3 (vision, glossaire, roles), puis la section du module concerne (liste de courses : S4.7).
5. `../Reference/Journal-des-Decisions.md` : seulement pour le pourquoi d'une regle (chercher le `D##`).

## Etat

- En prod : `v2.4.0` (2026-12-08, droit d'edition [D235], accueil par espace [D236], idees dans la generation [D237]) ; `v2.3.2` (2026-11-30, retours d'usage [D233, D234]) ; `v2.3.1` (2026-11-25, menu des sections de la liste de courses) ; `v2.3.0` (2026-11-23, liste de courses [D228, D231], precision et facultatif [D232]). Historique du chantier precedent : `../Archive/Rework-V2/`.
- En cours : rien ; reste a supprimer `lot/v2.4.0` apres avoir repris ses commits de docs dans le lot suivant, puis choisir le contenu du lot suivant (Roadmap).

## Reprise

Garder ici les trois dernieres entrees ; les plus anciennes vont dans `archive/Journal-Reprise.md` (non lu par defaut).

- 2026-12-08 (preprod `v2.4.0`) : PR #50 (`Developement` -> `master`), CI entierement verte (WebKit compris), deploy preprod vert. Dans Chrome (session du proprietaire, espace Testperso) : nouvelle version chargee apres "Recharger" ; accueil de l'espace (raccourcis, Prochains repas, Liste de courses, Recemment ajoutees), "Personnaliser l'accueil" ; page Idees ; regle "Les idees" (cible proposee quand l'interrupteur est allume, "Jours entre deux idees") ; generation de la semaine du 14 decembre qui place l'idee (planning non garde) ; aucune erreur en console. Donnees de test retirees (idee, regle, interrupteur eteint). Droit d'edition a deux comptes non refait a la main (parcours 22 vert en CI, Chromium et WebKit). Reprise : le proprietaire relit le brouillon de changelog 2.4.0 (admin), fusionne la PR #50 (prod), puis changelog publie et actions infra passees en revue.
- 2026-12-08 (preprod `v2.4.0`, deux comptes) : script Playwright (image `forestmanager-e2e-e2e`, Chromium) avec `verif_auteur` et `verif_membre` dans "Verif 2.3.2", a travers la vraie chaine temps reel : droit donne, notification en direct, modification, notification a l'auteur, droit retire pendant une modification (recette relue en direct, editeur maintenu), enregistrement refuse (`SPACE_002`) avec le brouillon a l'ecran, plus de bouton Modifier sur la fiche. Seule erreur de console : la 403 attendue. Recette de test supprimee. Reprise : inchangee (changelog 2.4.0 a relire, fusion de la PR #50).
- 2026-12-08 (prod `v2.4.0`) : PR #50 fusionnee, run de prod entierement vert (tests, E2E, WebKit, deploy prod, tag `v2.4.0`, `registry-prune`). Changelog reformule depuis l'admin (titre "Accueil des groupes, droit de modifier, idees au planning", 7 nouveautes, 1 amelioration, 6 corrections), publie, visible sans connexion, notification a tous ; verifie sur `/news`. Reprise : ouvrir le lot suivant depuis `Developement` en y fusionnant `lot/v2.4.0` (commits de docs), supprimer `lot/v2.4.0`, revoir les actions infra, puis choisir le contenu du lot suivant.
