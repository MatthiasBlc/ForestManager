# Etude - Accueil par espace [D236]

Ouverte le 2026-11-30 pour `v2.4.0`. Choix tranches au selecteur le meme jour ; maquette : `7-Maquette-Accueil.html`. Revue UX et code faite le meme jour (fin du document), details valides par le proprietaire. Avancement : `Roadmap.md`.

## Constat

- L'accueil a widgets (D193) n'existe que dans l'espace perso : un seul reglage par personne (`User.homeWidgets`), les widgets melangent tous les espaces. D206 avait ecarte un accueil par espace (doublon, prend un onglet).
- Depuis : trois modules (Planning, Recettes, Courses), et le besoin de raccourcis propres a un espace. Choisir un espace ouvre son premier module.
- Le code s'y prete : un widget recoit deja la liste des espaces a lire (`WidgetInput.spaces`), E-MODULES range deja les modules et dit que "le premier s'ouvre en entrant dans l'espace", la palette a deja des actions par module (`WebModule.actions`).

## Choix du proprietaire (selecteur)

| Sujet         | Choix                                                                                                                 |
| ------------- | --------------------------------------------------------------------------------------------------------------------- |
| Emplacement   | Onglet "Accueil" d'un groupe, activable par espace dans E-MODULES comme un module, en premier par defaut              |
| Par defaut    | Actif partout, espaces existants compris                                                                              |
| Arrivee       | Choisir un espace ouvre son accueil ; ouvrir l'app reprend toujours le dernier ecran (D60)                            |
| Reglage       | A chacun, par espace ; l'OWNER propose un accueil de depart                                                           |
| Depart        | Depuis son propre accueil : bouton "Proposer a tout l'espace" dans "Personnaliser l'accueil"                          |
| Accueil perso | Inchange : la vue de tous ses espaces                                                                                 |
| Raccourcis    | Actions des modules, tags de recettes, pages de l'espace. Pas de recette epinglee                                     |
| Widgets neufs | Liste de courses, Idees de repas, En attente pour moi, Que cuisiner ? ; plus les quatre existants, limites a l'espace |

## Details

1. **Accueil descendu ou eteint** : l'onglet suit son rang comme un autre module ; le premier module actif s'ouvre en entrant (regle existante). `/s/:id/home` eteint renvoie au premier module. L'accueil compte parmi les 4 onglets [D131].
2. **Depart** : qui n'a rien change suit l'accueil de depart, y compris quand l'OWNER le change ensuite. Des qu'on change quelque chose, l'accueil est le sien. "Retablir par defaut" revient au depart de l'espace, sinon au defaut de l'application. "Proposer a tout l'espace" demande confirmation (elle dit qui verra le changement), n'apparait que si l'accueil de l'OWNER differe du depart ou qu'un depart existe ; quand un depart existe, la meme feuille propose "Retirer l'accueil propose" (retour au defaut de l'application), et seulement cela si l'accueil de l'OWNER est deja celui de depart (precise a la realisation : sans cela, un depart propose ne se retirait plus).
3. **En attente pour moi** : pas un widget a ranger, mais toujours en tete quand il y a quelque chose, comme les invitations de l'accueil perso [D193] ; absent sinon. Contenu : suggestions et demandes de partage que je tranche et qui concernent cet espace, soit parce que la recette y est nee, soit parce qu'elles en viennent.
4. **Defaut de l'application** : Raccourcis, Prochains repas, Liste de courses, Recemment ajoutees. Coupes : Les plus cuisinees, Idees de repas, Que cuisiner ?, Activite. Un widget dont le module est inactif n'est pas propose.
5. **Raccourcis** : 8 au plus, ordre choisi ; tuiles sur telephone (4 par ligne, moins de 4 se partagent la largeur, libelle sur 2 lignes au plus), pastilles sur grand ecran. Par defaut : Nouvelle recette, Remplir la liste, Generer le planning ; plus Inviter tant qu'on est seul dans l'espace. Un raccourci sans droit, d'un module eteint ou d'un tag supprime ne s'affiche pas (il revient si la cause disparait) ; un tag fusionne suit sa cible [D233]. C'est une ligne de "Personnaliser l'accueil" ; son bouton crayon ouvre le choix **dans la meme feuille**, avec retour. Cibles de 44 px.
   - "Nouvelle recette" ouvre F-AJOUT-RECETTE (tous les choix, D203), pas l'editeur vide.
   - Pages : Membres, Activite, Idees de repas, Profils, Reglages de l'espace ; pas celles qui ont deja un onglet.
6. **Widgets** : l'en-tete entier est le lien vers le module (titre, compteur, chevron), le meme partout ; toute ligne qui s'ouvre porte un chevron.
   - Prochains repas : 3 repas, sans nom d'espace ; memes gestes que sur l'accueil (D204, D230).
   - Liste de courses : "14 a acheter", puis les sections et leurs restes en pastilles sur une ou deux lignes (pas des lignes : on ne les ouvre pas une a une) ; "Rien a acheter" sinon. On coche dans la liste.
   - Idees de repas : les 3 dernieres ; "Proposer une idee" ouvre le formulaire de E-IDEES.
   - Que cuisiner ? : une recette de l'espace au hasard (hors bases), "Une autre" ecarte celles deja vues puis recommence ; toucher ouvre la recette. Rien n'est ecrit au planning.
   - Activite : les 5 derniers evenements de l'espace.
7. **Accueil perso** : les widgets neufs et les raccourcis n'y sont pas (portee espace seulement).
8. **Selecteur mobile** : la ligne "Accueil" [D206] devient "Mon accueil".
9. **Droits** : regler son accueil = tout membre ; proposer a tout l'espace = OWNER. Quitter l'espace ou supprimer son compte efface le reglage.
10. **Hors ligne** : la derniere version se lit, "Personnaliser" et "Une autre" sont desactives avec la raison [D106].

## Technique

- **Module `home`** au registre, `isDefault`, groupes seulement (nouveau `kinds` au manifeste, applique par `grantDefaultModules`, le catalogue de l'espace et la recherche de modules par l'admin ; l'espace perso garde son accueil a lui, entree du socle). E-MODULES affiche l'interrupteur selon `alwaysOn` (a exposer dans `CatalogModule`) et non plus selon `isDefault`. Droits derriere `requireModule` comme les autres modules.
- **Migration** (une) : ligne `Module` "home", `SpaceModule` actif et en tete pour chaque espace GROUP existant (les autres rangs decales de 1, espaces en suppression compris), `Membership.homeLayout Json?`, `Space.homeLayout Json?`. Sans donnee a convertir ; `User.homeWidgets` ne bouge pas. Le retour arriere de l'image passe "home" en RETIRED, sans perte.
- **Forme** : `{ widgets: cle[], shortcuts: ({ kind: "action" | "page", id } | { kind: "tag", tagId })[] }`, schema Zod partage, cles inconnues refusees a l'enregistrement et ignorees a la lecture.
- **API** : `GET /spaces/:id/home`, `PUT /spaces/:id/home` (`null` = suivre le depart), `PUT /spaces/:id/home/default` (OWNER, `null` = retirer). `getHome` factorise : meme chargement, liste d'un seul espace.
- **Raccourcis resolus par l'API** : le front ne connait pas les droits des modules (`canIn` = socle seulement ; `shopping.edit` et `meal-plan` sont reglables par espace). Actions et pages declarees au manifeste API avec leur permission et les modules requis (Remplir la liste : Courses et Planning) ; le web n'a que libelle, icone et lien, par cle, comme pour les widgets.
- **Raccourcis, realisation (etape 4)** : le bloc se range comme un widget, `home.shortcuts` (premier du defaut) ; ses donnees sont les raccourcis qui s'affichent. Registre : `shortcuts` au manifeste API (`kind`, `order`, `permission`, `requires`), plus `core.invite`, `core.members`, `core.activity`, `core.settings` du socle. La reponse ajoute `shortcuts` (affiches, tags avec leur nom) et `shortcutChoices` (actions et pages permises) ; le reglage rendu remplace un tag fusionne par sa cible, pour que la feuille de choix le retire en une fois. Tags via le service `recipes.tags`. A l'enregistrement, un tag supprime mais de l'espace (ou global) est accepte : un reglage garde ses raccourcis caches.
- **Raccourcis, web (etape 4)** : `WebModule.shortcuts` (libelle, icone, chemin par cle) et `core.*` dans `core/home/shortcuts.ts` ; widget `home.shortcuts` au manifeste web de `home`, `bare` (ni en-tete ni carte, pleine largeur, rien quand vide) ; en bureau, le dernier widget d'une suite impaire s'elargit (classe calculee, plus `:nth-child`). Choix : `RowEditor` de `CustomizeSheet` (crayon sur la ligne, vue de la meme feuille, `Sheet.onBack`). Le compteur et la limite portent sur les raccourcis affiches ; un reglage plein (caches compris) laisse partir le premier cache au profit du nouveau. Tags : liste deroulante native par famille ("Autres" en dernier), catalogue lu par sa route avec la cle du module Recettes, sans l'importer.
- **Widgets neufs, realisation (etape 5, API)** : `shopping.list` (rang 15, apres les prochains repas : `toBuy` et sections non vides dans l'ordre de la liste, "Autres" = `id: null` en fin), `meal-plan.ideas` (les 3 dernieres, auteur ou null), `recipes.what-to-cook` (donnees vides ; `GET /spaces/:id/recipes/what-to-cook?exclude=<ids>`, 100 au plus, rend `{ recipe, restarted }`), `recipes.pending`. Contrat : `ApiWidget.pinned` = fixe en tete, hors reglage (ni dans `available`, ni enregistrable), absent quand `load` rend null. Boites : `InboxScope` (`personal`, `home` pour les bandeaux, `concerning` pour "En attente" : recette nee dans l'espace, ou suggestion faite / demande partie de l'espace). Ordre de "Personnaliser" : celui du registre (Les plus cuisinees reste avant Recemment ajoutees, pour ne pas changer l'accueil perso).
- **Widgets neufs, realisation (etape 5, web)** : contrat `WebWidget.count` (compteur d'en-tete dans un groupe, "14 a acheter" ; la region garde le titre seul pour nom). "En attente pour moi" `bare` avec sa carte : suggestion -> sa page dans l'espace d'origine de la recette, demande de partage -> `ShareRequestSheet` (exportee de `sharing.tsx`, relit aussi l'accueil). Courses : sections en pastilles non cliquables, "Rien a acheter." sans compteur. Idees : lignes sans chevron (rien a ouvrir), "Proposer une idee" -> `meal-plan/ideas?new=1` (`useUrlFlag`, tout membre). "Que cuisiner ?" : cle `["what-to-cook", spaceId, tirage]` (un tirage = une cle, sinon un cache ressert la meme recette apres un recommencement), `staleTime` infini, gardee hors ligne ; la recette s'ouvre dans le groupe ; "Une autre" desactive hors ligne et pendant la lecture.
- **Liens d'ouverture** a ajouter : `recipes?add=1`, `shopping?fromPlan=1` ; existants : `meal-plan?generate=1`, `members?invite=1`.
- **En attente** : `listSuggestionsToDecide` et `listShareRequests` ne rendent, pour un groupe, que les recettes nees dans l'espace ; ajouter celles dont `spaceId` / `sourceSpaceId` est l'espace. Les bandeaux existants ne changent pas.
- **Que cuisiner ?** hors de `GET /home` : requete a part, gardee pour la visite, jamais relue par le temps reel (sinon la recette changerait sous les yeux).
- **Temps reel** : un evenement de module ne relit que `["spaces", id, module]` ; y ajouter `["spaces", id, "home"]` (`use-realtime.ts`). **Hors ligne** : cle a ajouter a `lib/offline-cache.ts`.
- **Contrat des widgets** : `scopes: ("all" | "space")[]` ; les widgets masquent le nom de l'espace quand il est seul.

## Decoupage (TDD)

1. Shared, migration, module `home`, E-MODULES, navigation et arrivee.
2. API de l'accueil d'un espace (reglage, depart, quatre widgets existants limites a l'espace), matrice de permissions, temps reel.
3. Web : page, "Personnaliser l'accueil", "Proposer a tout l'espace", hors ligne.
4. Raccourcis (API puis web, liens d'ouverture).
5. Widgets neufs : En attente, Courses, Idees, Que cuisiner ?
6. E2E (au moins les parcours 02 a 06 et 08 entrent dans un groupe : a revoir), revue dans Chrome, docs (Parcours, Permissions, Plan-Tests). Fait : les parcours existants passaient deja (02 verifie l'arrivee sur l'accueil) ; parcours 23 ajoute (mobile et bureau) ; Parcours P20.

Risque principal : l'etape 1 change l'ecran d'entree de tous les groupes, donc des tests web et E2E existants. Les etapes 1 a 3 se livrent seules si le lot doit etre coupe.

## Revue du 2026-11-30 : ce qui a change

| Constat                                                                                       | Correction                                      |
| --------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| "En attente" aurait manque une suggestion faite ici sur une recette nee dans un espace perso  | Contenu elargi a ce qui vient de l'espace       |
| "En attente" rangeable comme un widget, alors que D193 la fixe en tete                        | Fixe en tete                                    |
| Temps reel suppose acquis : un evenement de module n'aurait pas relu l'accueil                | Cle a ajouter                                   |
| Droits des raccourcis verifies cote front, impossible pour les modules                        | Resolus par l'API                               |
| "Que cuisiner ?" aurait change a chaque evenement temps reel                                  | Requete a part                                  |
| L'OWNER ne pouvait plus retirer un depart propose                                             | "Retirer l'accueil propose"                     |
| "Nouvelle recette" ouvrait l'editeur vide, sans le choix d'ajout (D203)                       | Ouvre F-AJOUT-RECETTE                           |
| Choix des raccourcis en feuille sur feuille, lien "choisir" trop petit                        | Meme feuille avec retour, bouton crayon, 44 px  |
| Widgets : liens d'en-tete differents, courses en lignes qui semblaient ouvrables, tres hautes | En-tete cliquable commun, sections en pastilles |
| Espace neuf : rien pour inviter                                                               | Raccourci Inviter tant qu'on est seul           |
| Etude et maquette en desaccord (3 ou 4 repas)                                                 | 3 partout, comme l'accueil perso                |
