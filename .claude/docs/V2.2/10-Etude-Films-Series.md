# Etude - Module films et series ("On regarde quoi et ou ?") [D238]

Ouverte le 2026-12-29 pour `v2.5.0`, a la demande du proprietaire. Rien n'est code. Choix au S9 [D238, D239] ; les regles du S3 viennent de l'echange du meme jour.

## 1. Besoin

- **Individuel** : retrouver le suivi que donnait TV Time (ex TVShow Time), arrete le 2026-07-15 [1]. Le proprietaire n'a pas d'export : l'historique se reconstitue a la main.
- **A plusieurs** : listes communes, choix de quoi regarder, episodes vus ensemble.
- **Ne plus dependre d'un service externe** pour garder son suivi.
- **UX d'abord** : l'app grossit, elle doit rester simple sur telephone (S6).

**Conclusion** : un module de Forest Manager, pas une deuxieme app. L'espace perso [D02] porte l'individuel, les groupes portent le commun. Une seconde app imposerait une connexion partagee, une API entre les deux et un second deploiement pour les memes titres.

## 2. Ce que font les autres

### TV Time

Sources : Wikipedia, HandWiki, TechCrunch 2015 [1][2][3]. Le site d'epoque et un article de 2015 n'ont pas pu etre lus : la structure ci-dessous est celle des dernieres annees, pas celle de la toute premiere version.

| Element                                                                   | Decision pour nous                                                 |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| 4 onglets : Series, Films, Decouvrir, Profil                              | Non : ce serait une app dans l'app. Un seul onglet, une seule page |
| Liste "a regarder" : prochain episode de chaque serie, coche sur la ligne | Oui, c'est le coeur : premiere rangee de la page                   |
| Barre de progression sur l'affiche                                        | Oui                                                                |
| "A venir" : prochains episodes des series suivies, rappel avant diffusion | Oui pour la liste ; notification plus tard                         |
| Glisser une ligne pour cocher                                             | Non : hors des gestes retenus par le design system ; case de 44 px |
| Commentaires caches tant que l'episode n'est pas vu                       | L'idee anti-spoiler, oui (S3, regle 8) ; les commentaires, non     |
| Temps passe, badges, classements, votes de personnages, memes             | Non en premiere version                                            |

### Autres

- **Television Time** (autre app malgre son nom) [4] : liste des series avec leur prochain episode, cases a droite de la liste des episodes, option "cacher les spoilers". Confirme la ligne "prochain episode + case".
- **Trakt, Serializd, Simkl, Showly, Letterboxd** [5] (comparatif d'un editeur concurrent, a lire avec recul) : le cochage d'une saison entiere y est donne comme decisif pour reconstruire un historique. Letterboxd ne couvre que les films.
- **Netflix mobile** [6] : barre du bas Accueil, Clips, Recherche, Mon Netflix ; filtres en haut. A reprendre : rangees d'affiches, reprise en premier, grande affiche sur la fiche. A laisser : clips, defilement sans fin, lecture automatique.

## 3. Regles

1. **Le suivi appartient a la personne**, les listes appartiennent a l'espace. Un episode se coche une fois et vaut partout.
2. **Etats d'une serie** : a voir, en cours, a jour, terminee, arretee. Seuls "a voir" et "arretee" se choisissent ; les autres se deduisent des episodes vus et diffuses. Un film : a voir ou vu.
3. **Rattrapage** : "Vu jusqu'a S03E04" coche tout ce qui precede, "Saison vue", "Tout vu". La date reste vide ("deja vu") au lieu d'une fausse date du jour. Les episodes speciaux ne sont ni coches ni comptes.
4. **"On l'a vu ensemble"** (groupe) : feuille des membres, ceux de la derniere fois deja coches ; la premiere fois, moi seul. L'episode devient vu dans le suivi de chaque present, avec une notification et "Je n'y etais pas".
5. **Sens unique** : le groupe ajoute un "vu", n'en retire jamais. "Je n'y etais pas" ne retire que ce que cette seance avait ajoute : un episode deja vu avant le reste.
6. **Refus** : chacun peut empecher les autres de completer son suivi. Par defaut c'est permis, sinon la regle 4 perd son interet.
7. **Avancement du groupe** : deduit de ses seances. Le suivi personnel d'un membre n'apparait dans un groupe que s'il le partage (eteint par defaut, reglage par groupe).
8. **Spoilers** : resume et image d'un episode non vu masques, "Afficher" pour les lire. Le groupe ne dit jamais qu'un membre est plus avance, sauf partage.
9. **Depart, exclusion, suppression du groupe, module retire au groupe** : le suivi personnel et le module perso restent. Supprimer son compte efface le suivi ; les seances du groupe restent, signees "ancien membre" [D20].
10. **Module perso eteint** : les seances ajoutent quand meme au suivi, et la notification le dit ("Active le module dans ton espace perso pour retrouver ton suivi").

Hors perimetre : revisionnage, recommandations, commentaires, badges, lecture video.

## 4. Acces au module

| Etape          | Qui                                                                                                                   |
| -------------- | --------------------------------------------------------------------------------------------------------------------- |
| 1. Beta fermee | Espaces choisis par le super admin ; invisible au catalogue des autres                                                |
| 2. Communautes | Un groupe a le module actif : l'espace perso de ses membres le recoit, **accorde mais eteint**. A chacun de l'allumer |
| 3. Ouverture   | A decider apres usage : sur demande comme les autres [D33], ou pour tous                                              |

- **Existant** : `SpaceModule` separe deja accorde (`grantedAt`) et actif (`enabled`). Le module accorde par un groupe est une vraie ligne de l'espace perso : perdre le groupe n'y change rien.
- **Manque 1** : un statut invisible. `BETA` se voit et se demande au catalogue. Ajouter `PRIVATE` a `ModuleStatus` : ouvert comme `BETA`, absent du catalogue sauf si accorde, demande refusee comme pour un module inconnu. La liste des statuts ouverts est recopiee dans plusieurs fichiers de `core/` : la centraliser d'abord.
- **Manque 2** : l'octroi automatique, a l'activation dans un groupe et a l'arrivee d'un membre. Propriete du manifeste (`grantsPersonal`), pour que le socle ne connaisse aucun module [D40]. Un retrait explicite par le super admin sur l'espace perso n'est jamais annule par cet octroi.
- **Annonce** : pas de notification a tous. Une ligne dans les modules de l'espace perso, et le message de la regle 10.

## 5. Donnees et independance

### Sources de catalogue

| Source          | Apport                                                                | Limites                                                                                                                       |
| --------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| **TMDB** [7]    | Films et series, francais, affiches, plateformes par pays (JustWatch) | Non commercial ; mentions TMDB et JustWatch ; **cache de 6 mois au plus** ; **purge de tout le contenu si l'acces prend fin** |
| **TVmaze** [8]  | Series : saisons, episodes, dates ; CC BY-SA ; images conservables    | Pas de films ; aucune traduction annoncee ; mention obligatoire, partage a l'identique                                        |
| **Wikidata**    | Titres francais, identifiants IMDb, TMDB et TVmaze ; CC0              | Ni affiches ni resumes ; episodes non verifies                                                                                |
| **TheTVDB** [9] | Series et episodes                                                    | Rachete par l'editeur de TV Time ; prix absents de sa page : ecarte                                                           |

**Essais du 2026-12-29** (petit echantillon, pas une mesure de couverture) :

- TVmaze : 8 series sur 8 trouvees avec leurs episodes et leur identifiant IMDb, dont HPI, Dix pour cent, Le Bureau des Legendes, Kaamelott, Un si grand soleil.
- Wikidata : HPI, Dix pour cent, Severance et Amelie Poulain trouves avec les identifiants IMDb et TMDB (et TVmaze pour les trois series). Son service de requetes SPARQL etait en panne partielle : ne jamais l'appeler pendant une action de l'utilisateur.
- TMDB : non essaye, il faut une cle (compte du proprietaire).

### Consequence

**On ne peut pas promettre l'independance avec TMDB seul** : en cas de rupture, titres et affiches seraient a effacer. D'ou deux couches :

1. **A nous, garde sans limite** : le suivi (titre, saison, episode, date, etat, listes, seances) et la **fiche d'identite** du titre : nom francais, annee, type, identifiants IMDb, Wikidata et TVmaze, remplis depuis Wikidata et TVmaze.
2. **Cache TMDB, jetable** : affiche, resume, noms des episodes, plateformes. Rafraichi chaque mois pour les titres suivis (chaque semaine pour les series en cours), efface avant 6 mois sinon.

Si TMDB ferme : l'app garde tout le suivi avec les titres, sans affiches ni plateformes ; TVmaze peut reprendre les episodes. C'est un mode degrade, pas une coupure. L'export [D192] contient la couche 1.

Points de vigilance :

- **Titre absent de Wikidata et de TVmaze** : proposer de garder le nom saisi par la personne. Frequence a mesurer a l'etape 1.
- **Numerotation** : TMDB et TVmaze peuvent decouper les saisons autrement (animes surtout). La bascule demanderait une verification ; elle n'est pas dans le lot.
- **Usage commercial** : le schema evoque une monetisation future. TMDB exigerait alors un accord ecrit.
- Cette lecture des conditions est la notre, pas un avis juridique. En cas de doute, demander a TMDB par ecrit.
- **Affiches** : chargees par le navigateur depuis TMDB (ouvrir `img-src` de la CSP a `image.tmdb.org`), TMDB voit donc l'adresse IP. Les copier chez nous ajouterait stockage et purge. Sans affiche ou hors ligne : tuile avec le titre.
- **Plateformes** : TMDB ne donne pas de lien direct vers Netflix et les autres, seulement vers sa propre page.
- **Cle** cote API uniquement ; sans cle, l'app demarre et la recherche de titres est coupee, comme les emails sans SMTP [D21].

### Modele (esquisse)

| Table                                  | Contenu                                                                         |
| -------------------------------------- | ------------------------------------------------------------------------------- |
| `WatchTitle`                           | Fiche d'identite, commune a la plateforme                                       |
| `WatchTitleCache`, `WatchEpisodeCache` | Cache TMDB avec `fetchedAt`, effacable sans perte                               |
| `UserTitle`                            | Personne et titre : a voir, arretee ; film vu et date                           |
| `UserEpisode`                          | Personne, titre, saison, numero, date facultative, seance d'origine facultative |
| `SpaceTitle`, `SpaceTitleWish`         | Titre dans la liste d'un groupe ; "Ca me tente" par membre                      |
| `WatchSession`, `WatchSessionMember`   | Seance du groupe et presents                                                    |

`UserEpisode` ne reference jamais le cache : le purger ne peut pas toucher au suivi. C'est la premiere donnee de module attachee a une personne et non a un espace : `onMemberLeft` et `onSpaceDeleted` ne doivent pas y toucher, la suppression du compte si.

## 6. UX

### Alerte : la barre d'onglets est deja pleine

La barre mobile montre 4 modules, puis "Plus" [D131]. Un groupe complet a deja Accueil, Recettes, Planning, Courses : **le nouveau module tomberait dans "Plus"**, a deux gestes. Un module de suivi quotidien n'y vivrait pas. L'OWNER peut changer l'ordre, mais il chasse alors un autre module pour tout le monde. A traiter avant de coder l'ecran.

### Audit UX

Demande du proprietaire (2026-12-29) : penser UX a chaque ajout et refaire regulierement un audit complet. Proposition :

- **Quand** : a l'ouverture de tout lot qui ajoute un module, avant sa maquette. Le premier maintenant.
- **Quoi** : les parcours principaux a 375 px, a une main, dans un espace perso et un groupe complet. On compte les gestes, et on releve les ecrans charges, chemins en double, reglages sans usage, libelles incoherents, cibles sous 44 px, etats vides et hors ligne, acces clavier et contrastes.
- **Sortie** : une etude courte, constats classes (bloquant, genant, detail), corrections choisies au selecteur. Les bloquants passent avant le nouveau module.

**Ecrans valides le 2026-12-31 [D241] : `12-Maquette-Films-Series.html` fait foi** sur les esquisses ci-dessous, qui gardent le raisonnement.

### Budget du module

- **Un onglet, une page**, plus la fiche d'un titre et la recherche. Aucun sous-onglet.
- Cocher le prochain episode : **un geste** depuis la page.
- Ajouter un titre : recherche, puis un geste.
- "Vu ensemble" avec les memes personnes : **deux gestes**.
- Aucun reglage obligatoire avant le premier usage.

### Ecrans (mobile)

Espace perso :

```
[ Rechercher un film ou une serie ]
A suivre
  [affiche] Severance   S02E05       (o)   <- case 44 px
  [affiche] HPI         S04E01       (o)
Bientot
  Lupin  S04E01  vendredi
A voir                          Tout voir >
  [affiche][affiche][affiche][aff...      <- rangee qui defile
Series a jour, terminees, arretees  >
```

Groupe :

```
[ Rechercher un film ou une serie ]
On continue
  [affiche] The Bear    S03E02   [Vu ensemble]
Envies communes        [ ] Disponible chez nous
  [affiche][affiche][affiche][aff...
   3 envies 2 envies  1 envie
```

Fiche d'un titre : grande affiche en tete, un seul bouton principal selon l'etat ("A voir", "Vu", "Vu ensemble"), ou le voir, saisons repliees avec cases, "Vu jusqu'ici" dans le menu d'un episode.

- **"A suivre" est une liste, pas une rangee d'affiches** : l'action (cocher) y compte plus que l'image. Les affiches servent a choisir : "A voir" et "Envies communes".
- **Apres un cochage**, la ligne passe a l'episode suivant, avec "Annuler" dans le toast.
- **Inspire de Netflix, pas copie** : tokens, ambiances et composants du design system ; pas de fond noir impose.
- **Premier usage** : "Retrouve tes series" ouvre la recherche, qui reste ouverte entre deux ajouts et propose "Vu jusqu'a...".
- **Accueil** [D193, D236] : un widget "A suivre", avec la case.
- **Hors ligne** : lecture de la page, cases desactivees avec la raison [D106].

## 7. Decoupage

| Lot      | Contenu                                                                                                                      |
| -------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `v2.5.0` | Audit UX et corrections retenues, dont la barre d'onglets ; acces prive ; catalogue ; suivi personnel et rattrapage ; widget |
| `v2.6.0` | Listes communes, "Ca me tente", "Vu ensemble", plateformes du foyer, octroi automatique aux membres                          |

Le suivi personnel passe d'abord : le groupe s'appuie dessus, et il remplace TV Time au plus vite.

Etapes de `v2.5.0` (TDD) :

1. Essai TMDB avec une vraie cle : francais, plateformes en France, titres absents de Wikidata et TVmaze.
2. Audit UX, puis corrections retenues.
3. Maquette du module, validee avant le code.
4. Socle : statut `PRIVATE`, statuts ouverts centralises.
5. API : titres, cache et sa purge, suivi, rattrapage, export, suppression de compte.
6. Web : page, fiche, recherche, widget, hors ligne.
7. E2E avec une fausse source (aucun appel reseau en CI), revue dans Chrome, docs.

## 8. Risques

| Risque                                 | Parade                                                               |
| -------------------------------------- | -------------------------------------------------------------------- |
| L'app devient confuse                  | Audit avant la maquette, budget de gestes, module invisible d'office |
| TMDB change ses conditions ou ferme    | Deux couches (S5), purge du cache sans perte                         |
| Rattrapage trop long, module abandonne | "Vu jusqu'a", "Tout vu", ajouts a la suite                           |
| Derive vers un catalogue de streaming  | Hors perimetre ecrit (S3)                                            |
| Un membre fausse le suivi d'un autre   | Notification, "Je n'y etais pas", refus possible                     |

## 9. Choix du proprietaire (selecteur, 2026-12-29)

| Sujet     | Choix                                                                  |
| --------- | ---------------------------------------------------------------------- |
| Source    | TMDB en cache, suivi et fiche d'identite chez nous [D238]              |
| Audit UX  | Maintenant, puis a l'ouverture de tout lot qui ajoute un module [D239] |
| Decoupage | Suivi personnel en `v2.5.0`, groupe en `v2.6.0` [D238]                 |

## Sources

1. TV Time, Wikipedia : https://en.wikipedia.org/wiki/TV_Time
2. TV Time, HandWiki : https://handwiki.org/wiki/Software:TV_Time
3. TechCrunch, 2015 : https://techcrunch.com/?p=1183048
4. Television Time, MacStories : https://www.macstories.net/reviews/television-time-review-a-modern-guide-to-tv/
5. Comparatif FlickPicker (editeur concurrent) : https://theflickpicker.com/alternatives/tv-time
6. Netflix mobile : https://help.netflix.com/en/node/575087423404644
7. TMDB, conditions (version du 2023-10-20) : https://www.themoviedb.org/api-terms-of-use ; FAQ : https://developer.themoviedb.org/docs/faq ; plateformes : https://developer.themoviedb.org/reference/tv-series-watch-providers
8. TVmaze : https://www.tvmaze.com/api
9. TheTVDB : https://thetvdb.com/api-information
