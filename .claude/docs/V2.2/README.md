# V2.2

Chantier ouvert le 2026-11-18, apres la mise en prod de la `v2.1.0` : module liste de courses, reimport de l'export, E2E Safari, et les idees a etudier.

## Ordre de lecture

1. Ce README (etat et reprise).
2. `Roadmap.md` : la premiere case non cochee est le point de reprise.
3. `10-Etude-Films-Series.md` : module films et series [D238], `v2.5.0` et `v2.6.0` ; `9-Etude-Idees.md` : idees de repas dans la generation [D237] ; `6-Etude-Accueil.md` et `7-Maquette-Accueil.html` : accueil par espace [D236] ; `8-Etude-Droit-Edition.md` : droit d'edition [D235] ; `5-Revue-Ingredients.md` : revue des ingredients de la prod (faite) ; `4-Plan-Patch-Planning.md` : patch planning `v2.2.1` en cours [D230] ; `2-Plan-C9.md` : plan de la liste de courses [D228] ; `1-Plan-Reimport.md` : reimport (fait).
4. `../Reference/CDC.md` : S1 a S3 (vision, glossaire, roles), puis la section du module concerne (liste de courses : S4.7).
5. `../Reference/Journal-des-Decisions.md` : seulement pour le pourquoi d'une regle (chercher le `D##`).

## Etat

- En prod : `v2.4.0` (2026-12-08, droit d'edition [D235], accueil par espace [D236], idees dans la generation [D237]) ; `v2.3.2` (2026-11-30, retours d'usage [D233, D234]) ; `v2.3.1` (2026-11-25, menu des sections de la liste de courses) ; `v2.3.0` (2026-11-23, liste de courses [D228, D231], precision et facultatif [D232]). Historique du chantier precedent : `../Archive/Rework-V2/`.
- En cours : lot `v2.5.0` (branche ouverte, aucun code) ; suivi personnel des films et series [D238], ouvert par un audit UX [D239].

## Reprise

Garder ici les trois dernieres entrees ; les plus anciennes vont dans `archive/Journal-Reprise.md` (non lu par defaut).

- 2026-12-08 (preprod `v2.4.0`, deux comptes) : script Playwright (image `forestmanager-e2e-e2e`, Chromium) avec `verif_auteur` et `verif_membre` dans "Verif 2.3.2", a travers la vraie chaine temps reel : droit donne, notification en direct, modification, notification a l'auteur, droit retire pendant une modification (recette relue en direct, editeur maintenu), enregistrement refuse (`SPACE_002`) avec le brouillon a l'ecran, plus de bouton Modifier sur la fiche. Seule erreur de console : la 403 attendue. Recette de test supprimee. Reprise : inchangee (changelog 2.4.0 a relire, fusion de la PR #50).
- 2026-12-08 (prod `v2.4.0`) : PR #50 fusionnee, run de prod entierement vert (tests, E2E, WebKit, deploy prod, tag `v2.4.0`, `registry-prune`). Changelog reformule depuis l'admin (titre "Accueil des groupes, droit de modifier, idees au planning", 7 nouveautes, 1 amelioration, 6 corrections), publie, visible sans connexion, notification a tous ; verifie sur `/news`. Reprise : ouvrir le lot suivant depuis `Developement` en y fusionnant `lot/v2.4.0` (commits de docs), supprimer `lot/v2.4.0`, revoir les actions infra, puis choisir le contenu du lot suivant.
- 2026-12-29 (etude films et series) : `10-Etude-Films-Series.md` ecrite. Points saillants : TMDB limite le cache a 6 mois et impose une purge si l'acces cesse, d'ou une fiche d'identite a nous ; la barre d'onglets d'un groupe complet est deja pleine ; audit UX demande par le proprietaire a chaque ajout important. Choix tranches au selecteur [D238, D239]. Reprise : audit UX complet de l'app, mobile d'abord ; le proprietaire cree une cle TMDB en parallele.
