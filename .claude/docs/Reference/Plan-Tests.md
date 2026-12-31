# Plan de tests V2

Statut : voir le journal des decisions. Ce document a introduit D77 a D79 (fin de document) ; architecture de reference : `Architecture.md`.

## 1. Pyramide

| Niveau              | Ce qu'il verifie                                                                                                                                                                                                                                                | Outil                                            | Ou                                        | Volume vise                                     |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ----------------------------------------- | ----------------------------------------------- |
| **Unitaire**        | Logique pure : mise a l'echelle des recettes composees, conversions d'unites, detection des boucles et de la profondeur des blocs, calcul des permissions, algorithme de generation du planning, diff des revisions, parsing de l'import (JSON-LD, texte colle) | Vitest                                           | `packages/shared`, `apps/*/src/**/domain` | Le plus nombreux, rapide (< 10 s)               |
| **Integration API** | Chaque route : validation, permissions par role, regles metier, effets en base, notifications et activite emises                                                                                                                                                | Vitest + Supertest sur **vraie base PostgreSQL** | `apps/api/test`                           | Une suite par module et par domaine du socle    |
| **Composants**      | Ecrans et composants : rendu, etats (chargement, vide, erreur, hors ligne), interactions, accessibilite de base                                                                                                                                                 | Vitest + Testing Library + MSW                   | `apps/web/src/**/*.test.tsx`              | Composants du design system + ecrans principaux |
| **E2E**             | Parcours complets dans un vrai navigateur, front + API + base                                                                                                                                                                                                   | Playwright (+ axe)                               | `e2e/`                                    | Une quinzaine de parcours critiques             |

Regle : un comportement se teste au niveau **le plus bas** qui le prouve. Les E2E ne re-testent pas les regles deja couvertes en integration ; ils prouvent que les morceaux tiennent ensemble.

## 2. Outils [D77]

- **Vitest** partout (unitaires, integration, composants) : un seul lanceur, meme syntaxe que la V1.
- **Supertest** sur l'app Express sans ouvrir de port.
- **PostgreSQL de test** dans Docker (`docker compose -f docker/compose.test.yml`), migrations appliquees au demarrage, **base remise a zero entre fichiers de test** (TRUNCATE des tables hors referentiels), referentiels seedes une fois.
- **Testing Library** + `user-event` ; **MSW** pour simuler l'API, avec des handlers generes depuis les schemas Zod partages (les reponses mockees sont valides par construction).
- **Playwright** : projets `mobile` (Chromium, 390x844, tous les parcours), `desktop` (Chromium, 1280x800, parcours (D)) ; projet `webkit` (Safari iOS, profil iPhone en 390x844, tous les parcours, informatif) joue a part par `npm run e2e:webkit` [D227] ; `npm run e2e -- --project=mobile` pour un seul projet. Ecarts et limites propres a WebKit : D227 ; **@axe-core/playwright** pour l'accessibilite. Stack `docker/compose.e2e.yml` (front en image prod, API en `NODE_ENV=test`), `npm run e2e` [D197].
- **Couverture** : `@vitest/coverage-v8`, seuils par zone dans `vitest.config.ts` (section 7), `npm run test:coverage` [D200].
- Tous les tests tournent **dans Docker** en local, comme en V1 (les variables d'environnement n'existent pas hors conteneur).

## 3. Perimetre par domaine

### Socle

| Domaine                   | A couvrir                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Comptes                   | Inscription, connexion, "Rester connecte" (duree du cookie), deconnexion, verification d'email **avec et sans SMTP configure** [D21], mot de passe oublie, reinitialisation par admin, suppression de compte et anonymisation [D20], export perso [D37]                                                                                                                                                  |
| Espaces                   | Creation (espace perso automatique a l'inscription [D02]), un seul OWNER, transfert de propriete, depart, exclusion, promotion et retrogradation [D06], suppression avec delai de 30 jours et restauration [D22], export d'espace limite a un par jour et trace dans l'activite [D37]                                                                                                                    |
| Invitations               | Lien (expiration, nombre d'usages, revocation, jeton hache), invitation par username exact, absence d'enumeration des comptes [D07]                                                                                                                                                                                                                                                                      |
| Modules                   | Recettes accorde et actif a la creation ; demande d'acces, acceptation et refus par le super admin, activation et desactivation par l'OWNER ; `MODULE_001` sur un module non accorde ou inactif [D33]                                                                                                                                                                                                    |
| Accueil                   | Accueil perso [D193] ; accueil d'un groupe [D236] : module `home` des groupes seulement, reglage a chacun, depart propose par l'OWNER et suivi par qui n'a rien change, efface au depart ; raccourcis resolus par les droits de l'espace (module eteint, tag supprime ou fusionne) ; "En attente pour moi" limite a ce qui concerne l'espace ; "Que cuisiner ?" hors bases, recommence quand tout est vu |
| Permissions               | Pour chaque route : un test par role (OWNER, MODERATOR, MEMBER, non-membre, anonyme). La matrice B2 sert de table de cas generee automatiquement.                                                                                                                                                                                                                                                        |
| Notifications et activite | Creation, groupement, preferences par categorie et par espace, temps reel                                                                                                                                                                                                                                                                                                                                |
| Temps reel                | Un non-membre ne peut pas rejoindre la room d'un espace ; un membre exclu est retire de la room                                                                                                                                                                                                                                                                                                          |
| Admin                     | 2FA obligatoire, session de 30 min, audit de chaque action, referentiels, catalogue de modules, file des demandes d'acces                                                                                                                                                                                                                                                                                |
| Securite                  | CSRF, rate limiting, taille des corps, anti-SSRF de l'import a chaque redirection (serveur local de test qui redirige vers une IP privee)                                                                                                                                                                                                                                                                |

### Module Recettes

- Contenu : blocs locaux et liens vers d'autres recettes, rendement, mise a l'echelle, refus des boucles et des profondeurs > 3 [D24].
- Partage par reference et partage automatique des sous-recettes [D03, D26] ; retrait d'un espace ; suppression avec liste des espaces touches.
- Adaptation liee : creation, badge "original modifie", ecran de comparaison [D17].
- Suggestions : acceptation -> nouvelle revision ; refus -> rien de cree ; conversion en adaptation ; tranchage par un moderateur si l'auteur est parti [D04, D18].
- Revisions en instantane JSON, restauration [D05, D30].
- Droit d'edition donne a une personne [D235] : portee (espace, recette visible, ouverte depuis cet espace), auteur parti, recette masquee, droit retire, jamais supprimer ni partager ni trancher ; nettoyage au depart ; case a l'acceptation d'une suggestion ; notifications a l'auteur (une par recette tant que non lue) et a la personne.
- Tags globaux et tags propres a chaque espace [D19, D27].
- Import par URL et par texte colle [D28] : jeux de pages et de textes reels fixes dans le depot (dont HelloFresh, cas V1).
- Compteurs : nombre de fois planifiee, derniere fois cuisinee [D39].

### Module Planning

- Repas configurables par espace [D11], grille, verrouillage, echange, idees de repas et conversion en recette.
- Generation : regles par tag et par recette, poids, frequences, cooldowns, exclusions, epinglages ; une recette "base" n'est jamais proposee seule [D24] ; grille ponctuelle par date, qui remplace celle du profil pour une generation, choisie dans l'accordeon "Choisir les repas" (disposition telephone et grand ecran) [D230] ; regle "Idees de repas" (cible a part, comptee comme un tag) et repas lies a une idee [D237]. **Tests unitaires deterministes** de l'algorithme (graine aleatoire fixee) en plus de l'integration.
- Gestes d'un repas [D230] : toucher ouvre F-REPAS, appui long ou clic droit la recette aux portions du repas (parcours 9 et tests du calendrier).

### Module Liste de courses

- Agregation pure (`packages/shared/src/shopping`) : mise a l'echelle des portions, sous-recettes depliees, addition par produit et par section, pieces et grammes par le poids par unite sinon parts jointes ("500 g + 3") [D126, D228, D231].
- Sections : creees une seule fois depuis les rayons a la premiere ouverture (meme en parallele), ordre, suppression qui renvoie les articles dans "Autres" ; section favorite fixee au premier deplacement puis par "Toujours ranger ici" ; fusion d'ingredients par l'admin qui repointe articles et favorites.
- Depuis le planning : apercu (repas sans recette, deja ajoutes, sous-recettes manquantes) puis ajout recalcule cote serveur, en une transaction ; une ligne d'activite par ajout.
- Coches : derniere coche gagnante (`checkedChangedAt`), coche hors ligne mise en file sur l'appareil et envoyee au retour du reseau, coche d'un article retire oubliee ; retirer les achetes et Annuler.
- Gestes : appui long puis glisser dans la section, vers une autre, sur un titre ; sections vides cibles pendant le glisser.

### Referentiels

- Conversions d'unites (dans une dimension et via le poids d'une unite pour un ingredient), rayons [D36], noms traduits avec repli sur le francais [D34], fusion de doublons d'ingredients par l'admin [D09].

### Front

- Design system : chaque composant dans ses etats, dans les **six themes** (rendu sans erreur, contraste verifie par axe).
- Gestes [D38] : fermeture de la feuille au glisser, appui long qui ouvre le menu d'actions (et son equivalent bouton), tirer pour rafraichir.
- Changement d'espace : la teinte de l'espace s'applique.

## 4. Parcours E2E critiques

Chaque parcours tourne en **mobile** (projet par defaut) ; ceux marques (D) tournent aussi en **desktop**.

1. Inscription, arrivee dans l'espace perso, premiere recette. (D)
2. Creer un espace, inviter par lien, le second compte rejoint par le lien et arrive sur l'accueil du groupe [D236].
3. Partager une recette perso dans un espace ; un membre la voit, ne peut pas la modifier, peut la suggerer.
4. Suggestion acceptee (nouvelle revision visible) puis suggestion refusee (rien de cree).
5. Adapter une recette pour un autre espace, modifier l'adaptation, l'original n'a pas bouge ; l'original change, le badge apparait, la comparaison s'ouvre.
6. Recette composee : lier une sauce, changer les portions, quantites recalculees ; modifier la sauce, le plat suit (lien vivant).
7. Importer une recette depuis une URL de test, corriger le formulaire, enregistrer.
8. OWNER demande l'acces au Planning, le super admin accepte, l'OWNER l'active, le module apparait dans la navigation. (D)
9. Remplir le planning a la main, verrouiller un repas, generer le reste de la semaine.
10. Un membre quitte l'espace ; ses recettes restent, reprises par un moderateur.
11. Exporter un espace (Markdown avec photos, `23-Plan-C6b.md` S4), le supprimer puis le restaurer dans le delai.
12. Hors ligne : ouvrir une recette et le planning, couper le reseau, recharger, tout reste lisible, les boutons de modification sont desactives avec le bandeau "Hors ligne".
13. Connexion admin avec 2FA, fusion de deux ingredients. (D)
14. Navigation au clavier seul sur les ecrans principaux (D) ; palette Ctrl K ; reprise du dernier espace et de la derniere entree (scenario detaille : `23-Plan-C6b.md` S4).
15. Changer d'ambiance et de mode dans Profil > Apparence ; le choix persiste apres reconnexion.
16. Notification en temps reel : un membre suggere, la cloche de l'autrice s'allume sans rechargement, la notification ouvre la suggestion et passe en lue ; une categorie coupee ne previent plus (scenario detaille : `22-Plan-C6.md` S4).
17. Connexion avec Discord [D210] : inscription confirmee (nom propose, email verifie), encart de secours, reconnexion par Discord, puis liaison d'un compte classique depuis le profil et connexion par Discord. (D) Faux Discord de la stack (`docker/fake-discord/`, profil choisi par le parcours).
18. Tags [D216] : l'auteur cree un tag d'espace depuis l'editeur, la moderatrice le range dans une famille, la carte le montre et la feuille de filtres filtre dessus.
19. Geste retour [D219] : la fleche de retour d'une recette remonte l'historique jusqu'a la page d'origine ; le retour du navigateur part ensuite d'avant l'origine.
20. Reimport d'un export [D225] : un espace exporte en JSON avec photos, l'archive reimportee dans un autre espace par un autre compte (apercu a cocher, photo reprise), puis un second passage ou tout est "Deja dans l'espace".
21. Liste de courses [D228] : "Depuis le planning" (de demain a dimanche, un ingredient de deux recettes additionne), un ingredient decoche, article a la main (champ vide, focus garde) ; un second membre, dans un autre navigateur, voit la liste suivre sans recharger et coche ; "Retirer les achetes", Annuler, puis retrait garde au rechargement.
22. Droit d'edition [D235] : l'autrice laisse un membre modifier ses recettes depuis les membres (feuille, ligne sous le nom des deux cotes) ; le membre est prevenu en direct, modifie une recette perso partagee (rappel en tete de l'editeur), l'autrice est prevenue et la notification ouvre l'historique ; le droit retire pendant une seconde modification, l'enregistrement est refuse et le brouillon reste.
23. Accueil d'un groupe [D236] : accueil par defaut (raccourcis sans "Inviter" a deux, "N a acheter", recemment ajoutees) ; un membre suggere et ajoute un article, l'accueil de l'OWNER suit sans recharger ("En attente pour moi" en tete, compteur) ; la suggestion s'ouvre depuis l'accueil ; l'OWNER active "Que cuisiner ?" et "Idees de repas", ajoute le raccourci Membres et propose son accueil a tout l'espace ; le membre, qui n'a rien change, le voit et n'a pas "Proposer" ; "Proposer une idee" et "Nouvelle recette" ouvrent leur formulaire. (D) Second test : a 360 px, une suggestion au titre long ne fait pas deborder l'accueil et le titre d'un en-tete simple reste entier.
24. Idees de repas dans la generation [D237] : regle "Les idees" ajoutee au profil (2 fois par semaine), endormie quand l'interrupteur est eteint ; la generation place les deux idees, qui passent dans "Deja planifiees" ; le repas d'une idee vide, elle revient ; "Remettre dans les idees" fait revenir l'autre, son repas reste au planning.
25. Cibles tactiles [D240] : a 360 px, ecrans et feuilles de tous les jours (connexion, accueil de groupe et perso, feuille de l'espace, recettes, editeur, planning et sa generation, courses, pages de l'espace, profil) ; toute commande fait au moins 44 px de cote, aucun ecran ne deborde ; la feuille de l'espace passe "axe" et ouvre Membres.

## 5. Donnees de test [D79]

- **Fabriques partagees** dans `packages/test-utils` (utilisateur, espace avec membres et roles, recette simple, recette composee, plan) utilisees par l'integration et par les seeds E2E.
- **Referentiels** : le meme seed que la prod (unites, conversions, rayons, tags globaux, modules), jamais de donnees de demo dans la prod.
- **E2E** : chaque parcours cree ses donnees par une route de test reservee a l'environnement `test` (`POST /api/v1/__test/scenario`, absente du build de prod, verifiee par un test), puis remise a zero.
- **Import** : pages HTML de reference dans `apps/api/test/fixtures/import/` (aucun appel a Internet en CI). Integration : serveur local du test. E2E : servies par la route de test (`GET /api/v1/__test/fixtures/import/:nom`) et lues par l'API sur sa boucle locale, permise seulement en `NODE_ENV=test`.
- UUID "introuvable" : `00000000-0000-4000-8000-000000000000` (convention V1).

## 6. CI [D78]

Sur chaque push et chaque pull request (`.github/workflows/ci.yml` : job `verify`, puis job `e2e`, puis `build`) :

| Etape                                               | Bloquant         |
| --------------------------------------------------- | ---------------- |
| Lint + format (ESLint, Prettier)                    | Oui              |
| Typecheck de tout le monorepo                       | Oui              |
| Controle des cles i18n manquantes (typecheck, D200) | Oui              |
| Unitaires + integration API (PostgreSQL de service) | Oui              |
| Composants (dont rendu des six themes)              | Oui              |
| E2E parcours critiques (Chromium mobile + desktop)  | Oui              |
| E2E WebKit iPhone (job `e2e-webkit`, D227)          | Non (informatif) |
| Couverture sous les seuils                          | Oui              |
| `npm audit` (vulnerabilites hautes et critiques)    | Oui              |

Les traces Playwright, captures et videos des echecs sont gardees comme artefacts de CI pendant 7 jours.

## 7. Cibles de couverture

Des seuils qui protegent sans pousser a tester pour le chiffre :

| Zone                              | Lignes | Branches |
| --------------------------------- | ------ | -------- |
| `packages/shared` (logique pure)  | 90 %   | 85 %     |
| `apps/api` (services et routes)   | 80 %   | 70 %     |
| `apps/web` (composants et ecrans) | 60 %   | 50 %     |

Seuils appliques par `vitest.config.ts` (`npm run test:coverage` sur le poste ; en CI, controles a la fusion des 3 morceaux, `npm run test:merge`, bloquant). Mesure du 2026-11-11 (lignes / branches) : shared 99,7 / 92,1, api 95,8 / 83,1, web 91,4 / 80,8 ; aucun ecart [D200].

La matrice des permissions est couverte a **100 % des couples route x role** par les tests generes (section 3).

## 8. Accessibilite

- **axe** dans les E2E sur chaque ecran visite (zero violation "serious" ou "critical").
- **Contrastes** : un test unitaire relit `tokens.json` du design system et verifie, pour les six themes, les paires texte / fond a 4.5:1 et les bordures et le focus a 3:1 (la meme verification que celle faite a la creation des tokens).
- **Clavier** : parcours 14 ; focus visible, ordre logique, feuilles fermables avec Echap et focus rendu.
- **Lecteurs d'ecran** : noms accessibles des icones seules et des controles, verifies par Testing Library (`getByRole` avec `name`).
- **Cibles tactiles** : mesurees dans le navigateur par le parcours 25 (>= 44 px, `smallTargets` de `e2e/support/test.ts`).

## 9. Hors ligne et PWA

- **Composants** : etat "Hors ligne" simule (MSW en erreur reseau + `navigator.onLine` faux) : bandeau visible, mutations desactivees, donnees du cache affichees.
- **Page sans copie sur l'appareil** [D240] : "Pas disponible hors ligne" au lieu du chargement, contenu au retour du reseau ; une ecriture lancee hors ligne echoue tout de suite et ne repart pas seule.
- **Liste de courses** (exception a D68, D228) : composants avec coche hors ligne simulee (barree, "N coches en attente d'envoi.", envoi au retour du reseau, file effacee a la deconnexion).
- **E2E** : parcours 12 avec `context.setOffline(true)` de Playwright ; verification que le service worker est enregistre et que la coquille se charge sans reseau.
- **Mise a jour** : nouveau build -> bandeau "Nouvelle version disponible" -> rechargement.
- **Persistance** : le cache TanStack Query survit au rechargement et expire apres 14 jours (horloge simulee).

## 10. Tests manuels

Une **feuille de recette** courte avant chaque mise en prod : installation sur un vrai telephone, gestes tactiles, mode cuisine (ecran allume), liste de courses (appui long puis glisser au doigt, coches hors ligne en magasin), photo prise avec l'appareil, notifications temps reel entre deux appareils. Android (Chrome) seulement : pas d'iPhone a disposition, Safari n'est couvert que par les E2E WebKit informatifs [D227].

Feuille en place depuis C7.7 : artefact `25-Recette-Preprod.html` (resultats partages dans sa base, collection `recette`). Chaque fonctionnalite livree apres C7.7 y ajoute ses lignes ; la seconde recette complete, sans echec ni remarque ouverte, conditionne C8 [D205].

## 11. Decisions

| #   | Decision                                                                                                                                                                                                                                                | Statut  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| D77 | Outils : Vitest partout, Supertest sur vraie base PostgreSQL remise a zero entre fichiers, Testing Library + MSW avec handlers issus des schemas Zod, Playwright mobile + desktop avec axe.                                                             | VALIDEE |
| D78 | CI bloquante : lint, typecheck, cles i18n, unitaires, integration, composants, E2E critiques, couverture, `npm audit` ; WebKit retire de la CI par D195, remis en job informatif (non bloquant) par D227 ; seuils 90 / 80 / 60 % (shared / api / web).  | VALIDEE |
| D79 | Donnees de test : fabriques partagees dans `packages/test-utils`, seed des referentiels identique a la prod, scenarios E2E crees par une route reservee a l'environnement de test, fixtures d'import servies localement (aucun appel a Internet en CI). | VALIDEE |

## 12. Questions pour le proprietaire (tranchees)

Toutes tranchees avec l'option recommandee, confirmee dans le journal (arbitrages du 2026-11-03, D77 et D78).

- **Q-TEST-1 E2E en CI** : (a) parcours critiques a chaque push et PR [recommande, une quinzaine de parcours, quelques minutes] ; (b) seulement sur les PR vers `master` ; (c) la nuit uniquement.
- **Q-TEST-2 Navigateurs** : (a) Chromium + WebKit (Safari iOS) [recommande, l'app est surtout utilisee sur telephone] ; (b) Chromium seul ; (c) Chromium, WebKit et Firefox.
- **Q-TEST-3 Seuils de couverture** : (a) 90 / 80 / 60 % [recommande] ; (b) plus stricts (95 / 90 / 75 %) ; (c) pas de seuil bloquant, rapport seulement.
