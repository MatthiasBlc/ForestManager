# V2.2

Chantier ouvert le 2026-11-18, apres la mise en prod de la `v2.1.0` : module liste de courses, reimport de l'export, E2E Safari, et les idees a etudier.

## Ordre de lecture

1. Ce README (etat et reprise).
2. `Roadmap.md` : la premiere case non cochee est le point de reprise.
3. `11-Audit-UX.md` : audit UX [D239] ; `10-Etude-Films-Series.md` : module films et series [D238], `v2.5.0` et `v2.6.0` ; `9-Etude-Idees.md` : idees de repas dans la generation [D237] ; `6-Etude-Accueil.md` et `7-Maquette-Accueil.html` : accueil par espace [D236] ; `8-Etude-Droit-Edition.md` : droit d'edition [D235] ; `5-Revue-Ingredients.md` : revue des ingredients de la prod (faite) ; `4-Plan-Patch-Planning.md` : patch planning `v2.2.1` en cours [D230] ; `2-Plan-C9.md` : plan de la liste de courses [D228] ; `1-Plan-Reimport.md` : reimport (fait).
4. `../Reference/CDC.md` : S1 a S3 (vision, glossaire, roles), puis la section du module concerne (liste de courses : S4.7).
5. `../Reference/Journal-des-Decisions.md` : seulement pour le pourquoi d'une regle (chercher le `D##`).

## Etat

- En prod : `v2.4.0` (2026-12-08, droit d'edition [D235], accueil par espace [D236], idees dans la generation [D237]) ; `v2.3.2` (2026-11-30, retours d'usage [D233, D234]) ; `v2.3.1` (2026-11-25, menu des sections de la liste de courses) ; `v2.3.0` (2026-11-23, liste de courses [D228, D231], precision et facultatif [D232]). Historique du chantier precedent : `../Archive/Rework-V2/`.
- En cours : lot `v2.5.0` (corrections UX en cours, aucun code du module) ; suivi personnel des films et series [D238], ouvert par un audit UX [D239].

## Reprise

Garder ici les trois dernieres entrees ; les plus anciennes vont dans `archive/Journal-Reprise.md` (non lu par defaut).

- 2026-12-29 (corrections UX, etape 2) : B2, D3, D4 et C3 corriges en TDD. Barre du bas : 5 modules, "Plus" a partir de six ; le nom de l'espace ouvre sa feuille (Membres, Activite, Reglages, puis tous les espaces, le courant coche : la liste reste complete pour le rangement). Page Modules en page de detail (retour vers Reglages) ; un titre de niveau 1 par page, donc D2 deja regle pour Apparence, reste Tags. Constat nouveau C4 (tablette sans navigation entre modules) corrige : onglets et nom de l'espace jusqu'a 1024 px. Reprise : etape 3 (planning G1 et G5, doublons D1 et D2 pour Tags), en TDD.
- 2026-12-31 (corrections UX, etape 3) : G1, G5, D1 et D2 corriges en TDD (`npm test`, E2E, lint et typecheck au vert). Barre du planning : Idees, Courses et le menu "Menu du planning" (Profils de generation, Reglages du planning) ; tenue sur une ligne a 360 px verifiee par le parcours 21. Aide des gestes masquable par une croix, choix garde sur l'appareil. "Depuis le planning" : dans l'en-tete de Courses seulement. Page Tags : titre seulement lu sur telephone, comme Modules. Reprise : etape 4 (cibles a 44 px, G3), en TDD.
- 2026-12-31 (corrections UX, etape 4) : G3 corrige en TDD (tests, 33 E2E, lint et typecheck au vert). Boutons `sm`, choix segmentes, puces, lien du profil, "Facultatif" et jours du planning a 44 px au moins, sur tous les ecrans (bureau compris). Le parcours 25 mesure 21 ecrans et feuilles a 360 px, et leur debordement. Deux exceptions de largeur, faute de place : poignee d'un ingredient (24 px) et grille d'un profil (35 px a 360 px). Reprise : etape 5 (E2E de la feuille de l'espace, nouveau releve mobile, docs) ; l'accueil a 360 px est deja couvert par les parcours 23 et 25.
