# Audit UX, mobile d'abord [D239]

Releve du 2026-12-29, avant la maquette du module films et series. Constats classes, corrections a choisir au selecteur.

## 1. Methode et limites

- Stack E2E isolee, front en image de production, Chromium tactile, 375 x 667 px, clair. Groupe complet (4 modules, 3 membres, OWNER), 14 recettes, 5 repas, 3 idees, 8 articles, une suggestion en attente ; puis l'espace perso.
- 50 captures. Sur chacune : cible tactile reelle (44 px, regle du design system), debordement, textes coupes, axe.
- Accueil et planning repris a 360, 375, 390 et 412 px. Contrastes en sombre sur 6 ecrans : aucun defaut.
- Complement du meme jour (S6) : hors ligne, clavier, espace perso avec Planning et Courses, vues MEMBER et MODERATOR, bureau.
- **Non couvert** : administration, vrai telephone.
- Artefacts ecartes : format des dates (navigateur de test) et "Rien de prevu" sur l'accueil (date figee du navigateur, pas du serveur).

## 2. Ce qui va bien

Une action principale claire par ecran, etats vides utiles, feuilles avec l'action en bas, sous le pouce. Gestes depuis l'accueil du groupe, comptes sur les captures :

| Tache                                | Gestes                            |
| ------------------------------------ | --------------------------------- |
| Cocher un article                    | 2 (Courses, case)                 |
| Remplir la liste depuis le planning  | 2 (raccourci, Ajouter)            |
| Generer la semaine                   | 3 (raccourci, Generer, Garder)    |
| Cuisiner une recette                 | 3 (Recettes, fiche, Mode cuisine) |
| Ouvrir Membres, Activite ou Reglages | 2 (Plus, entree)                  |

## 3. Constats

### Bloquants

| #   | Constat                                                                                                                                                      | Cause                                                                                       |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| B1  | Accueil d'un groupe coupe a droite des qu'une suggestion attend : raccourcis et cartes sortent de l'ecran (360 a 390 px ; correct a 412 px), sans defilement | `.fm-home-widgets` sans colonne `minmax(0, 1fr)` : le titre sur une ligne elargit la grille |
| B2  | Barre d'onglets pleine : un cinquieme module tombe dans "Plus", a deux gestes, pour un suivi quotidien                                                       | 4 onglets puis "Plus" [D131]                                                                |

### Genants

| #   | Constat                                                                                                                                                    | Cause                                                           |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| G1  | Planning : "Reglages" passe seul sur une deuxieme ligne, de 360 a 412 px, contre la regle F-MPL-8 (une ligne des 360 px) ; 4 outils au-dessus des repas    | Le bouton Courses s'est ajoute a la barre                       |
| G2  | Lecteur d'ecran : listes "Plus" et "Espaces" mal formees (axe, critique)                                                                                   | `role="list"` sans elements de liste                            |
| G3  | Cibles sous 44 px : profil (32), Jour / Semaine et autres choix segmentes (38), petits boutons et pastilles de filtre (36), Idees et Profils (40 de large) | Tailles `sm` et segments du design system                       |
| G4  | Titres coupes alors que la place existe ("Nom et adr...")                                                                                                  | Le titre partage la largeur avec un espaceur vide dans `TopBar` |
| G5  | Planning : trois lignes d'aide affichees en permanence sous les repas                                                                                      | Aide jamais masquee                                             |

### Details

| #   | Constat                                                                                              |
| --- | ---------------------------------------------------------------------------------------------------- |
| D1  | Courses : "Depuis le planning" en double, dans l'en-tete et dans le menu "..."                       |
| D2  | Titre repete sous l'en-tete : Tags, Apparence                                                        |
| D3  | Page Modules : ni sous-titre, ni onglet actif, ni retour                                             |
| D4  | Pas de titre de niveau 1 sur l'accueil d'un groupe et plusieurs pages a en-tete simple (axe, modere) |
| D5  | Editeur de recette : titre reduit a "Modifier..." entre Annuler, "..." et Enregistrer                |
| D6  | Idees : "Transformer en recette" prend une ligne par carte, environ la moitie de sa hauteur          |

## 4. Barre d'onglets : options (B2)

| Option                              | Principe                                                                                                                  | Pour                                                 | Contre                                                                 |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------------------------- |
| A. Cinq modules, sans "Plus" (reco) | Membres, Activite et Reglages passent dans la feuille ouverte par le nom de l'espace ; "Plus" ne revient qu'a six modules | Un geste par module ; ces trois pages restent a deux | Habitude a changer ; le probleme revient au sixieme module             |
| B. Onglets choisis par chacun       | Chaque membre ordonne ses onglets, l'ordre de l'OWNER sert de depart                                                      | Tient a tout nombre de modules                       | Un reglage de plus, a stocker par membre ; un module reste dans "Plus" |
| C. Barre inchangee                  | Films dans "Plus", avec un widget et un raccourci sur l'accueil                                                           | Aucun changement                                     | Le suivi quotidien depend de l'accueil                                 |

## 5. Choix du proprietaire

Tranche au selecteur le 2026-12-29 [D240], avec une consigne : pas de labyrinthe de menus, rester logique, simple et sobre.

- Barre d'onglets : option A. Regle unique : la barre du bas pour les modules, le nom de l'espace pour l'espace.
- Planning : Idees et Courses visibles, Profils et Reglages dans "...".
- Corriges aussi : B1, G2, G3, G4, G5, D1, D2, D3, D4. Non retenus : D5, D6.

## 6. Complement : autres profils

Mesures automatiques et captures relues, sans suggestion en attente (le cas de B1).

- **Membre, moderateur, bureau (1280 px)** : aucun debordement, aucun defaut axe serieux ou critique.
- **Espace perso avec Planning et Courses** : deja 5 onglets (Accueil, Mes recettes, Planning, Courses, Reglages). Avec D240, Reglages passe dans la feuille de l'espace : films et series prend la cinquieme place, sans "Plus".
- **Clavier (bureau, 6 pages)** : focus toujours visible et a l'ecran.

| #   | Constat                                                                                                                                                                                                                                                                | Classe   | Choix                                                                                 |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------- |
| C1  | Hors ligne, page Membres en chargement sans fin. Cause : donnee non gardee sur l'appareil, lecture mise en pause par TanStack Query ; meme risque sur toute page non gardee (Modules, Nouveautes...)                                                                   | Genant   | "Pas disponible hors ligne" a la place du chargement, correction commune              |
| C2  | Hors ligne, une action lancee depuis un ecran sans garde (supprimer ou quitter l'espace, inviter, exporter...) reste en attente sans message, puis s'execute seule au retour du reseau si l'app est restee ouverte. Contraire a la regle "pas de file d'attente" [D35] | Bloquant | Corrige d'office : refus immediat avec le message prevu, et boutons desactives [D106] |
| C3  | Clavier : 11 a 13 tabulations avant le contenu                                                                                                                                                                                                                         | Detail   | Lien "Aller au contenu", visible au clavier                                           |
| C4  | Tablette, de 768 a 1023 px : aucune navigation entre modules (la barre d'onglets s'arrete a 768 px, la barre du module commence a 1024 px) ; restent l'accueil et la recherche. Vu a 820 px pendant l'etape 2, present avant elle                                      | Bloquant | Corrige : barre d'onglets et nom de l'espace gardes jusqu'a 1024 px                   |

C2, preuve : comportement par defaut des mutations de TanStack Query (`networkMode` "online"), reproduit hors de l'app avec la version du projet (5.104.5) ; avec `networkMode` "always", l'action echoue tout de suite et ne repart pas. "Generer" (planning) n'est pas concerne : le bouton de sa feuille est deja garde.

## 7. Releve apres corrections

Releve du 2026-12-31, meme methode que S1 : 40 captures relues (groupe complet et espace perso a 375 x 667 px ; accueil et planning a 360, 390 et 412 px, puis a 820 px).

- Aucun debordement ; un titre de niveau 1 par page ; barre du planning sur une ligne a toutes les largeurs ; barre d'onglets presente sur tablette.
- axe : aucun defaut serieux ou critique, feuille de l'espace comprise. Reserve : menus "..." ouverts, ou axe signale a tort la page masquee derriere eux (limite connue des tests).
- Constat nouveau, corrige : liens isoles de 20 px de haut ("Gerer les profils" dans Generer, "Planning" sur l'accueil perso, et de meme sur les pages de connexion), passes a 44 px.
- Restent coupes : "Modifier la recette" dans l'editeur (D5, non retenu) et les titres longs des cartes d'une ligne (voulu).
- Non couvert, comme en S1 : administration, vrai telephone.
