# Journal des decisions - Rework V2

Le CDC porte la conclusion, ce journal porte le debat. On l'ouvre quand une regle parait arbitraire : chercher son `D##`, lire l'entree, pas le fichier entier.

Statuts : **PROPOSEE** (par Claude, en attente) | **VALIDEE** | **REJETEE** | **AMENDEE** (renvoie a la nouvelle decision).
Une decision validee ne se modifie pas : on en ajoute une nouvelle qui l'amende.

---

### D01 - Strategie : reecrire le front, refondre le back par module, dans le meme depot - AMENDEE par D25

- **Constat** : le code V1 est plutot propre (validation Zod, ~1550 tests, securite soignee). Ce qui ne va pas, c'est le modele metier (recettes dupliquees et synchronisees, roles incomplets, moderation qui bloque) et l'interface (daisyUI brut, pages mobiles a part, pas de cache de donnees).
- **Options** : (A) faire evoluer la V1 feature par feature ; (B) reecrire tout from scratch dans un nouveau depot ; (C) reecriture du front + refonte du back par module + migration de donnees unique.
- **Choix propose** : C. Le domaine recettes change trop pour A (chaque etape devrait rester compatible avec un modele que l'on veut supprimer). B jette l'infra, l'admin, la securite, l'import et l'algorithme de generation, qui sont bons.
- **Consequence** : un gel fonctionnel de la V1 pendant le chantier ; la V2 sort en une fois, avec une migration repetee sur une copie de la prod.

### D02 - L'espace personnel est un espace (`Space.kind = PERSONAL`) - VALIDEE (2026-11-03)

- **Constat V1** : "perso" = `communityId: null`. Toute la logique est dupliquee (routes `/recipes` et `/communities/:id/recipes`, regles d'acces separees) et les modules (planning) n'existent pas en perso.
- **Choix** : un seul modele d'espace, perso et groupe ; les modules marchent partout. Question liee : Q01.

### D03 - Une recette, une source de verite ; partage par reference - AMENDEE par D17, puis D140

- **Constat V1** : creer une recette dans une communaute cree 2 recettes (perso + copie, `communityRecipeService.ts:47`) ; publier en cree N ; `syncLinkedRecipes` (`recipeService.ts:303`) recopie titre, etapes et ingredients mais pas les tags ni la suppression. Les forks et variantes ne sont pas synchronises. Resultat : l'utilisateur voit sa recette en double et ne sait pas laquelle il modifie.
- **Choix** : la recette vit dans son espace d'origine ; elle est **partagee** (reference) dans d'autres espaces ; la **copie** est un geste explicite qui cree une recette independante.

### D04 - Suggestions : refuser ne cree rien - VALIDEE (2026-11-03), conversion en copie remplacee par D140

- **Constat V1** : refuser une proposition cree automatiquement une variante au nom du proposeur (`proposalService.ts:277`). Le depart du createur fait auto-refuser ses propositions, donc cree des variantes en cascade (`orphanHandling.ts`). Seul le createur peut trancher (`proposals.ts:354`) : une recette dont l'auteur est parti accepte encore des propositions que personne ne pourra jamais traiter.
- **Choix** : accepter -> nouvelle revision ; refuser -> rien ; le suggereur peut convertir en copie s'il le veut. Si l'auteur n'est plus membre, les moderateurs tranchent.

### D05 - Historique par revisions - VALIDEE (2026-11-03)

- **Constat V1** : aucun historique ; une proposition acceptee ecrase la recette.
- **Choix** : chaque modification cree une `RecipeRevision`. Permet diff, restauration, suggestions basees sur une revision precise. Format : Q12.

### D06 - Roles OWNER / MODERATOR / MEMBER - VALIDEE (2026-11-03)

- **Constat V1** : pas de retrogradation, un moderateur ne peut pas en exclure un autre (`members.ts:251`), aucun moderateur ne peut supprimer une recette d'un membre (`membershipService.ts:57`), on ne peut pas supprimer une communaute sauf en etant le dernier a partir.
- **Choix** : matrice du CDC S3.1, un OWNER unique, transfert de propriete.

### D07 - Invitations par lien - VALIDEE (2026-11-03)

- **Constat V1** : il faut connaitre le username exact ; `GET /api/users/search` permet a tout user connecte de lister les usernames par prefixe.
- **Choix** : lien d'invitation (expiration, nombre d'usages, revocable) + invitation par username exact sans autocompletion globale.

### D08 - Tags d'espace libres, moderes a posteriori - VALIDEE (2026-11-03)

- **Constat V1** : un tag d'espace cree par un membre est PENDING jusqu'a validation d'un moderateur ; suggestions de tags a deux niveaux (PENDING_OWNER puis PENDING_MODERATOR) ; resolution de tags a chaque fork. Beaucoup de code (tagService, tagSuggestions, communityTags) pour un geste simple.
- **Choix** : creation libre, gestion a posteriori par les moderateurs (renommer, fusionner, supprimer). Question liee : Q04, Q08.

### D09 - Ingredients utilisables immediatement - VALIDEE (2026-11-03)

- **Constat V1** : un nouvel ingredient est PENDING et attend l'admin plateforme.
- **Choix** : creation immediate, l'admin fusionne les doublons a posteriori.

### D10 - Modules declares, activables par l'OWNER - AMENDEE par D33

- **Constat V1** : `Feature` / `CommunityFeature` n'est accorde que par le SuperAdmin ; le planning est le seul module gate (`requireFeature("MEAL_PLAN")`) ; le front cable chaque page en dur.
- **Choix** : registre de modules (code, routes, nav, permissions, notifications, widgets). La plateforme dit quels modules sont disponibles ; l'OWNER les active dans son espace.

### D13 - Sessions : 1 jour glissant, 30 jours avec "rester connecte" - VALIDEE (2026-11-03)

- **Constat V1** : 1 h glissante. Sur mobile, on est deconnecte a chaque utilisation espacee.

### D15 - Monorepo avec package partage - VALIDEE (2026-11-03)

- **Constat V1** : types et regles dupliques entre `backend/src/schemas` et `frontend/src/models` ; `frontend/src/network/api.ts` fait 739 lignes.
- **Choix** : `packages/shared` (Zod, types, codes erreur, permissions) importe par l'API et le front.

### D16 - Design system shadcn/ui + Tailwind v4, tokens et accent par espace - VALIDEE (2026-11-03)

- **Constat V1** : daisyUI (themes `coffee` / `winter`), classes `forest-accent` utilisees mais definies nulle part (`routes/adminRoutes.tsx`), composants mobiles separes, 3 jeux d'icones possibles via react-icons.
- **Choix** : CDC S5.3.

_D12 (notifications) et D14 (analytics) : non utilises. Leurs sujets sont couverts par D41 et D118 (notifications) et D39 (statistiques). D11 est ecrite plus bas (planning)._

### D17 - Adapter une recette a un espace sans toucher l'original - VALIDEE (2026-11-03), perimetre allege

- **Constat** : remarque du proprietaire (exemple creme / beurre). En V1, une proposition acceptee sur une recette publiee se propage a tous les espaces (`proposalService.ts:160-215`). D03 seul (partage par reference) ne permet pas a un espace d'adapter une recette.
- **Etude** : `archive/5-Etude-Adaptations.md` (options O1 a O4).
- **Choix valide** : adaptation liee. Deux gestes : **partager** (meme recette) ou **adapter** (copie liee a l'original et a sa revision de depart).
- **Perimetre V2.0 (allege)** : badge "l'original a change depuis votre adaptation" + ecran "Comparer avec l'original" en lecture seule. Pas de reprise ligne a ligne ni de remontee automatique : on reporte a la main, et on peut faire une suggestion classique a l'original.
- **Pourquoi allege** : le besoin de depart (B adapte sans toucher A) ne demande qu'une copie liee. La reprise ligne a ligne exige des identifiants stables par ligne et une fusion a trois sources, pour un cas rare (une recette de famille change peu). Le modele de donnees est le meme : la version complete pourra venir sans migration.

### D18 - Recette d'un auteur parti : reprise par les moderateurs - VALIDEE (2026-11-03)

- La recette reste visible dans l'espace, l'auteur est affiche "ancien membre". Les moderateurs peuvent la modifier, trancher ses suggestions ou la retirer.

### D19 - Tags propres a chaque espace - VALIDEE (2026-11-03)

- Les tags d'espace sont attaches a la recette **dans** un espace : une meme recette partagee peut etre taguee differemment dans chaque espace. Les tags globaux (vegetarien, dessert...) restent communs a la recette.

### D20 - Suppression de compte : contenus partages conserves, auteur anonymise - VALIDEE (2026-11-03)

- Les recettes partagees ou adaptees dans des espaces GROUP restent, auteur affiche "ancien membre", reprises par les moderateurs (meme regle que D18). L'espace personnel est supprime.

### D21 - Emails optionnels, service gratuit sans carte bancaire - VALIDEE (2026-11-03)

- Cible : un service SMTP gratuit sans carte bancaire (type Brevo), choisi en conception.
- **L'application doit fonctionner sans email configure** : si le SMTP n'est pas parametre, l'inscription ne demande pas de verification, "mot de passe oublie" est masque et un admin peut reinitialiser un mot de passe a la main. Rien ne plante au demarrage.

### D22 - Suppression d'espace avec delai de 30 jours - VALIDEE (2026-11-03)

- L'espace est masque pour tous, les membres sont prevenus, l'OWNER peut restaurer pendant 30 jours ; ensuite purge (photos comprises).

### D23 - Pas de migration de donnees V1 -> V2 - VALIDEE (2026-11-03)

- La V1 n'a pas d'utilisateurs reels. La base et la stack deployee seront remises a zero avant la mise en prod de la V2.
- Consequences : pas de script de migration ; la V2 part de son propre schema et de nouvelles migrations ; la strategie D01 est a reexaminer (la contrainte de reprise des donnees disparait).
- Regle conservee pour plus tard : l'OWNER d'un espace est son createur, sinon le moderateur le plus ancien.

### D24 - Recettes composees de blocs (locaux ou liens vers d'autres recettes) - VALIDEE (2026-11-03)

- **Constat** : idee du proprietaire (escalope milanaise + compotee de tomates cerises ; sauce teriyaki reutilisee dans plusieurs plats). Rejoint la question des sections de recette.
- **Etude** : `archive/6-Etude-Recettes-Composees.md`.
- **Choix valide** : une recette = blocs ordonnes, locaux (ingredients + etapes) ou liens vers une autre recette avec une quantite exprimee dans le rendement de celle-ci ; **lien vivant** (le plat montre toujours la version actuelle de la sous-recette) ; blocs locaux et liens des la V2.0 ; pas de boucle, 3 niveaux maximum. Maquette : `7-Proposition-Recettes-Composees.html`.

### D25 - Strategie : reecriture propre dans le meme depot - VALIDEE (2026-11-03)

- **Contexte** : D23 supprime la contrainte de reprise des donnees, qui etait la principale raison de refondre le backend existant plutot que de le reecrire (D01).
- **Choix** : nouveau code de zero dans ce depot (monorepo `apps/api`, `apps/web`, `packages/shared`), nouveau schema, nouvelles migrations. Les parties solides de la V1 (securite, admin 2FA, import JSON-LD, algorithme de generation, CI/CD) sont reprises a la main, relues, pas copiees en bloc. Historique git et CI conserves ; le code V1 est supprime a la fin du chantier.

### D11 - Repas du planning configurables par espace - VALIDEE (2026-11-03)

- Chaque espace choisit ses repas parmi petit-dejeuner, midi, gouter, soir (midi et soir par defaut). La grille, les exclusions, les epinglages et la generation suivent ce reglage.
- **Amendee le 2026-11-09 (plan C5, choix du proprietaire)** : deux repas par jour, midi et soir ; ni petit-dejeuner ni gouter. L'espace choisit de planifier midi, soir ou les deux (les deux par defaut). La maquette F-CREER-PLANNING (devenue F-REGLAGES-PLANNING) proposait encore les quatre.

### D26 - Partager une recette composee partage ses sous-recettes - VALIDEE (2026-11-03)

- L'ecran de partage liste les sous-recettes qui seront partagees avec la recette composee. Le reste de D24 (blocs, lien vivant ou fige) attend la maquette de proposition.

### D27 - Suppression des suggestions de tags et du masquage des tags - VALIDEE (2026-11-03)

- Avec des tags d'espace libres (D08, D19), tout membre tague directement dans son espace ; les moderateurs nettoient a posteriori. Les suggestions de tags et l'option "masquer les tags" disparaissent.

### D28 - Import depuis un texte colle en V2.0 - VALIDEE (2026-11-03)

- Decoupage heuristique sans LLM payant (blocs ingredients / etapes, lecture de "200 g de farine"), puis formulaire pre-rempli corrige et valide par l'utilisateur.

### D29 - Catalogue de composants en page interne `/design` - VALIDEE (2026-11-03)

- Route de l'app visible en dev et pour l'admin, montrant chaque composant dans tous ses etats et themes. Pas de Storybook.

### D30 - Revisions stockees en instantane JSON - VALIDEE (2026-11-03)

- Chaque revision enregistre une photo complete de la recette (blocs, ingredients, etapes). La version courante reste en tables normales pour la recherche et les filtres.

### D31 - Ordre du travail de design : design system d'abord, maquettes ensuite - VALIDEE (2026-11-03)

- Design system (couleurs, themes clair / sombre, accents d'espace, typographie, composants de base, app shell avec rail d'espaces facon Discord) avant le modele de donnees.
- Maquettes de toutes les vues apres validation du modele de donnees, des permissions et des parcours, dont elles dependent.
- Repart d'une page blanche visuelle ; seule la navigation par rail d'espaces a gauche est imposee.

### D32 - Direction visuelle : Braise en signature, Sous-bois et Potager en alternatives - VALIDEE (2026-11-03)

- **Braise** (charbon, ardoise, accent ambre de braise) est l'ambiance signature : icone, page d'accueil, captures, ambiance par defaut.
- **Sous-bois** et **Potager** sont proposees en alternatives dans Profil > Apparence. Polices communes a toutes les ambiances ; seules les couleurs changent.
- Mode par defaut : **suivre le systeme** (clair ou sombre). Braise est soignee dans les deux modes ; l'utilisateur peut forcer l'un ou l'autre.
- Consequence : 6 palettes (3 ambiances x clair / sombre) a verifier dans la page `/design`, contrastes AA compris.
- Maquette de comparaison : `archive/8-Directions-Visuelles.html`.

### D33 - Modules accordes par la plateforme sur demande de l'OWNER - VALIDEE (2026-11-03)

- **Constat** : remarque du proprietaire sur D10. Les modules sont un levier de l'application (premiere brique gratuite, d'autres peut-etre payantes un jour au cas par cas) : un espace n'a pas acces a tout.
- **Regles** :
  - A la creation d'un espace (perso ou groupe), seul le module **Recettes** est accorde et actif.
  - L'OWNER voit le **catalogue des modules** de la plateforme avec leur statut (ex : disponible, beta, bientot).
  - L'OWNER **demande l'acces** a un module pour son espace. Les super admins recoivent la demande et l'acceptent ou la refusent.
  - L'acces est accorde **a l'espace demandeur** (pas a la personne) : il reste si l'espace change d'OWNER ; chaque espace fait sa propre demande.
  - Une fois l'acces accorde, l'OWNER **active ou desactive** le module dans son espace quand il veut.
  - L'espace personnel suit exactement les memes regles.
  - Le super admin peut aussi accorder ou retirer un module de sa propre initiative ; tout est trace dans l'audit.
- **Technique** : le registre de modules de D10 est conserve (routes, navigation, permissions, notifications, widgets declares par module) ; seule la gouvernance change.
- **Monetisation** : le modele garde de quoi brancher un jour un tarif par module, sans rien implementer en V2.0.

### D34 - Multi-langue prevu des le depart, francais seul livre - VALIDEE (2026-11-03)

- Tous les textes de l'interface passent par des cles de traduction ; dates, nombres et unites sont formates selon la langue.
- Referentiels globaux (ingredients, unites, tags globaux, noms de modules) : un nom par langue en base.
- Les contenus des utilisateurs (recettes, tags d'espace) ne se traduisent pas.
- V2.0 livree en francais ; l'anglais = ajouter les traductions, sans toucher au code.

### D35 - PWA installable avec lecture hors ligne - VALIDEE (2026-11-03)

- Installable sur l'ecran d'accueil (manifest, icone, plein ecran). Pas d'appli native sur les stores.
- Hors connexion : consultation des recettes deja ouvertes et du planning de la semaine. Toute modification demande une connexion ; l'interface le signale clairement.
- Mode cuisine : l'ecran reste allume pendant la recette.

### D36 - Conversions d'unites et rayons modelises des la V2.0 - VALIDEE (2026-11-03)

- Le schema V2.0 porte les conversions entre unites (poids, volume, cuilleres) et un rayon par defaut pour chaque ingredient (fruits et legumes, boucherie...), geres par l'admin.
- Les conversions servent deja aux recettes composees (quantite d'une sous-recette dans son unite de rendement). Le module liste de courses reste en V2.1.

### D37 - Export natif : ses recettes, et tout l'espace pour l'OWNER - VALIDEE (2026-11-03)

- Chaque utilisateur exporte ses propres recettes : c'est un droit (portabilite de ses donnees), pas une option a accorder.
- L'OWNER exporte toutes les recettes de son espace : garantie de garder ses recettes si la plateforme s'arrete. Il ne recupere que ce que les membres voient deja, donc pas de module a accorder.
- Transparence : l'export d'un espace apparait dans le fil d'activite ("X a exporte l'espace") ; un export d'espace par jour au maximum.
- Formats : JSON (reimportable) et Markdown (lisible), photos dans une archive zip.
- Choix fait par Claude sur demande du proprietaire, qui hesitait (natif ou accorde par le super admin). Confirme tel quel par le proprietaire le 2026-11-05 (D142) : definitif.

### D38 - Mobile first et gestes tactiles - VALIDEE (2026-11-03)

- **Mobile first** : chaque ecran est concu et developpe d'abord pour le telephone, puis enrichi pour le grand ecran.
- Gestes integres au design system : glisser vers le bas pour fermer les panneaux du bas, appui long sur une carte (recette, repas) pour son menu d'actions (le bouton "..." reste visible), tirer pour rafraichir sur les listes.
- Exclus de la V2.0 : glisser depuis le bord (conflits avec le defilement) et vibration (absente sur iPhone).

### D39 - Statistiques : compteurs utiles, pas de suivi des vues - VALIDEE (2026-11-03)

- Choix laisse a Claude par le proprietaire.
- On n'enregistre pas qui regarde quoi (pas d'interet pour un cercle prive, et des donnees personnelles en moins).
- On affiche ce que l'application sait deja : nombre de fois ou la recette a ete planifiee et date de la derniere fois (sert au generateur et a "pas cuisinee depuis longtemps"), nombre d'adaptations, espaces ou elle est partagee. Sur l'accueil : "vos recettes les plus cuisinees".
- Les tables V1 `RecipeView` et `RecipeAnalytics` ne sont pas reprises.

### D40 - Socle generique : aucun module n'est code en dur - VALIDEE (2026-11-03)

- Le socle (comptes, espaces, membres, permissions, invitations, notifications, activite, recherche, administration) ne connait aucun module.
- Recettes se branche par le registre de modules comme tous les autres (D10, D33), meme s'il est fourni a tous les espaces.
- Objectif : un futur module sans rapport avec la cuisine (jeux, films) s'ajoute sans toucher au socle.

---

## Phase B - decisions de conception (validees en bloc le 2026-11-03)

Le detail de chacune est dans le document qui l'a proposee ; ce journal porte le statut. Validees en bloc par le proprietaire, sauf les arbitrages ci-dessous.

### Modele de donnees (`11-Modele-Donnees/`)

- **D41 - Types de notification et d'activite en cles texte declarees par les modules** - VALIDEE (2026-11-03). Pas d'enum en base : un nouveau module n'impose pas de migration du socle (precise F-NOT-3).
- **D42 - Suggestions et revisions au meme format (instantane JSON)** - VALIDEE (2026-11-03). Remplace les tables de proposition de la V1.
- **D43 - Compteurs de recettes calcules depuis le planning, pas stockes** - VALIDEE (2026-11-03).
- **D44 - Compte supprime : ligne utilisateur anonymisee conservee** - VALIDEE (2026-11-03).
- **D45 - Referentiels globaux traduits par tables de traduction ; tags d'espace en nom simple** - VALIDEE (2026-11-03).
- **D46 - Conversions : dimension et facteur vers la base, poids par ingredient et par unite** - VALIDEE (2026-11-03).
- **D47 - Partage automatique des sous-recettes trace (viaRecipeId)** - VALIDEE (2026-11-03).

### Permissions (`Permissions.md`)

- **D50 - Pas d'annuaire d'utilisateurs** - VALIDEE (2026-11-03).
- **D51 - Suppression du compte d'un OWNER : transfert automatique, plafond de 20 espaces possedes** - VALIDEE (2026-11-03).
- **D52 - Super admin : acces au contenu seulement pour une moderation motivee et tracee** - VALIDEE (2026-11-03).
- **D53 - Seul l'OWNER exclut ou retrograde un moderateur** - VALIDEE (2026-11-03).
- **D54 - Catalogue des modules visible par tous les membres, demande par l'OWNER** - VALIDEE (2026-11-03).
- **D55 - Restaurer une revision = meme droit que modifier** - VALIDEE (2026-11-03).
- **D56 - Seul l'auteur partage sa recette dans un autre espace** - AMENDEE par D81.
- **D57 - Recette d'un auteur parti : MOD et OWNER de l'espace d'origine la reprennent** - VALIDEE (2026-11-03).
- **D58 - Planning : role minimal reglable pour modifier un repas (MEMBER par defaut) ; generation et reglages aux moderateurs** - VALIDEE (2026-11-03), MEMBER confirme.
- **D59 - Un ancien membre qui revient retrouve ses droits d'auteur** - VALIDEE (2026-11-03).

### Parcours (`Parcours.md`)

- **D60 - Ouverture sur le dernier espace et module visites** - VALIDEE (2026-11-03).
- **D61 - Ecran de bienvenue a 3 choix apres l'inscription** - VALIDEE (2026-11-03). Une visite guidee est notee comme idee future.
- **D62 - Lien d'invitation : apercu de l'espace, survit a l'inscription, confirmation** - VALIDEE (2026-11-03).
- **D63 - Une seule porte d'entree pour creer ou importer une recette** - VALIDEE (2026-11-03).
- **D64 - Suggestion redigee en mode suggestion, acceptee ou refusee en entier** - VALIDEE (2026-11-03).
- **D65 - Partage regle dans une feuille a cases** - VALIDEE (2026-11-03).
- **D66 - Espace en suppression grise dans le rail de l'OWNER avec compte a rebours** - VALIDEE (2026-11-03).
- **D67 - Mode cuisine : une etape a la fois** - VALIDEE (2026-11-03).
- **D68 - Hors ligne : bandeau, ecriture desactivee, brouillon local** - VALIDEE (2026-11-03).
- **D69 - Echange de repas : glisser en desktop, menu puis cible sur mobile** - VALIDEE (2026-11-03).

### Architecture et tests (`Architecture.md`, `Plan-Tests.md`)

- **D70 - Monorepo npm workspaces** - VALIDEE (2026-11-03).
- **D71 - Registre de modules statique (manifestes API et web)** - VALIDEE (2026-11-03).
- **D72 - API REST /api/v1, Zod partage, format d'erreur unique, pagination par curseur** - VALIDEE (2026-11-03).
- **D73 - i18next, un namespace par module** - VALIDEE (2026-11-03).
- **D74 - PWA : vite-plugin-pwa, donnees hors ligne par TanStack Query persiste** - VALIDEE (2026-11-03).
- **D75 - Suivi d'erreurs : SDK Sentry, recepteur Bugsink auto-heberge** - VALIDEE (2026-11-03).
- **D76 - CI/CD : preprod au push de Developement, images version + SHA, sauvegarde avant prod** - VALIDEE (2026-11-03).
- **D77 - Outils de test : Vitest, Supertest sur vraie base, Testing Library + MSW, Playwright + axe** - VALIDEE (2026-11-03).
- **D78 - CI bloquante et seuils de couverture** - VALIDEE (2026-11-03).
- **D79 - Donnees de test partagees, sans appel a Internet en CI** - VALIDEE (2026-11-03).

### Arbitrages du proprietaire (2026-11-03)

- **D80 - Backend en TypeScript avec Express 5** - VALIDEE. Rust envisage puis ecarte : pour quelques foyers (moins d'une requete par seconde), la performance n'est pas un enjeu ; on perdrait le package partage (schemas et types communs au front et au back), l'experience acquise sur la V1 et beaucoup de temps d'apprentissage. Versions : dernieres stables compatibles (TypeScript 6.0, Prisma 7, React 19, Express 5, Tailwind 4).
- **D81 - Partager la recette de quelqu'un d'autre : demande + confiance par espace** - VALIDEE (amende D56). Tout membre qui voit une recette peut demander a la partager dans un autre de ses espaces ; l'auteur accepte ou refuse. L'auteur peut autoriser une fois pour toutes les membres d'un espace a partager ses recettes sans lui demander (il est informe). Il faut etre membre des deux espaces. Auteur parti : les moderateurs de l'espace d'origine decident. Exemple : partager dans Famille une recette creee par sa compagne dans Foyer.
- **D82 - Espace perso : contenu propre + vue "Mes recettes"** - VALIDEE. La vue liste toutes les recettes dont on est l'auteur, dans tous ses espaces, avec leur espace d'origine.
- **D83 - Espace d'origine purge : recettes partagees ailleurs rapatriees dans l'espace perso de l'auteur** - VALIDEE. Sans auteur (compte supprime), elles restent dans les espaces de partage, gerees par leurs moderateurs.
- **D84 - Quitter un groupe ou l'on a partage des recettes de son espace perso : on demande** - VALIDEE. L'ecran "Quitter" liste ces recettes et l'utilisateur choisit de laisser ou de retirer chaque partage.
- **D85 - Donnees d'un module desactive ou retire : conservees indefiniment, masquees** - VALIDEE. Elles reviennent a la reactivation ; elles partent seulement avec l'espace.
- Confirmes au passage : suivi d'erreurs Bugsink auto-heberge (D75), photos servies par liens signes de courte duree, E2E a chaque push et PR sur Chromium + WebKit, seuils de couverture 90 / 80 / 60 % (D77, D78), super admin limite a la moderation motivee (D52), transfert automatique a la suppression du compte d'un OWNER (D51), ouverture sur le dernier espace visite (D60), suggestion acceptee en entier (D64), echange de repas par menu sur mobile (D69).
- **D86 - Prisma 7 confirme comme ORM** - VALIDEE (2026-11-03). Drizzle compare : il declare index partiels et CHECK dans le schema, mais Prisma est maitrise, le schema V2 est deja ecrit et valide, et ses limites se contournent (contraintes ecrites une fois en SQL dans la premiere migration, requetes recursives et recherche floue en TypedSQL), couvertes par les tests.
- **D87 - Textes d'interface en francais correct (accents, accords)** - VALIDEE (2026-11-04). La regle "ASCII uniquement" vaut pour le code, les commentaires et la documentation. Les textes vus par les utilisateurs (fichiers de traduction i18n, maquettes) sont en francais correct, accents compris.

## Phase B5 - decisions issues des maquettes (validees le 2026-11-04)

### Acces et espaces (canevas 1)

- **D90 - La verification de l'email ne bloque rien** - VALIDEE (2026-11-04), amendee par le proprietaire : on peut rejoindre un espace sans email verifie ; un rappel arrive par notification dans l'app.
- **D91 - Le module Recettes est toujours actif, il ne se desactive pas** - VALIDEE (2026-11-04).
- **D92 - Le transfert de propriete est une proposition que le destinataire accepte ; l'ancien OWNER devient moderateur** - VALIDEE (2026-11-04).
- **D93 - Supprimer un espace se confirme en tapant son nom, avec l'export propose dans la meme feuille** - VALIDEE (2026-11-04).
- **D94 - Lien d'invitation : deux reglages seulement (duree 1, 7 ou 30 jours ; nombre de personnes), revocation dans la meme feuille** - VALIDEE (2026-11-04).
- **D95 - Navigation de l'espace perso : Accueil, Recettes, Mes recettes, Plus** - VALIDEE (2026-11-04).
- **D96 - Ajouter au design system un composant de choix (radio, nuancier) et l'etat "en suppression" du rail** - VALIDEE (2026-11-04).

### Recettes (canevas 2)

- **D100 - Detail d'une recette sur mobile : en-tete avec retour, une seule action principale fixee en bas (Mode cuisine)** - VALIDEE (2026-11-04).
- **D101 - Une demande de partage s'ouvre en feuille depuis la notification, avec le reglage de confiance sur place** - VALIDEE (2026-11-04).
- **D102 - Le bouton d'enregistrement annonce la revision creee ("Enregistrer la revision 5")** - VALIDEE (2026-11-04).
- **D103 - Champs importes douteux : badge "A verifier" et bandeau, sans bloquer l'enregistrement** - VALIDEE (2026-11-04).
- **D104 - Quitter l'editeur sans enregistrer garde un brouillon sur l'appareil** - VALIDEE (2026-11-04).
- **D105 - Comparer avec l'original : "Original modifie" et "Ce que ton espace a change", plus "Proposer a l'original"** - VALIDEE (2026-11-04).
- **D106 - Hors ligne, les actions d'ecriture sont desactivees (pas masquees) et les cartes portent un badge** - VALIDEE (2026-11-04).
- **D107 - Lier une recette : les bases d'abord, quantite saisie dans l'unite de rendement de la sous-recette** - VALIDEE (2026-11-04).
- **D108 - Ajouter un composant QuantityInput au design system** - VALIDEE (2026-11-04).
- **D109 - Ajouter les icones arrow-left et wifi-off au design system** - VALIDEE (2026-11-04).

### Planning et profil (canevas 3)

- **D110 - La generation produit un apercu ; rien n'est enregistre avant "Garder ce planning"** - VALIDEE (2026-11-04).
- **D111 - Planning sur mobile : selecteur "Jour | Semaine"** - VALIDEE (2026-11-04), amendee : Jour = vue detaillee ; Semaine = liste compacte des 7 jours, une ligne par jour avec ses repas en pastilles, toucher un repas l'ouvre. Grille semaine complete en bureau.
- **D112 - Echange de repas sur mobile en mode "echange" (bandeau, cibles en pointilles, Annuler)** - VALIDEE (2026-11-04).
- **D113 - Le rapport de generation explique chaque repas laisse vide au lieu de le remplir de force** - VALIDEE (2026-11-04).
- **D114 - Exclusions et epinglages dans une seule grille jours x repas** - VALIDEE (2026-11-04).
- **D115 - Choix de l'ambiance avec apercu reel, applique immediatement** - VALIDEE (2026-11-04).
- **D116 - Suppression de compte : consequences espace par espace et export propose avant le mot de passe** - VALIDEE (2026-11-04).
- **D117 - Hors ligne, notifications lisibles et actions desactivees avec la raison** - VALIDEE (2026-11-04).
- **D118 - Preferences de notifications globales par categorie, reglage personnalise par espace** - VALIDEE (2026-11-04).
- **D119 - La recherche Ctrl K couvre aussi le planning et les actions** - VALIDEE (2026-11-04).

### Administration (canevas 4)

- **D120 - Un ingredient fusionne devient un synonyme : propose a la saisie, remplace par la cible** - VALIDEE (2026-11-04).
- **D121 - L'OWNER est informe, avec le motif, quand un admin ouvre son espace pour moderation** - VALIDEE (2026-11-04).
- **D122 - Acces de moderation en lecture seule, 30 minutes, seules les actions de moderation possibles** - VALIDEE (2026-11-04). Complete le 2026-11-05 : les actions de moderation sur une recette sont masquer, supprimer et retirer d'un espace de partage (plus doux que supprimer : la recette reste chez son auteur), toujours avec motif obligatoire et trace dans le journal d'audit.
- **D123 - Un module "bientot" est visible au catalogue mais pas encore demandable** - VALIDEE (2026-11-04).
- **D124 - Refuser une demande d'acces exige un motif visible par l'OWNER, qui peut redemander** - VALIDEE (2026-11-04).
- **D125 - Les rayons suivent le parcours en magasin ; sans rayon, l'ingredient va dans "Autres"** - VALIDEE (2026-11-04).
- **D126 - La liste de courses additionne pieces et grammes grace au poids par unite, sinon deux lignes** - VALIDEE (2026-11-04).
- **D127 - Publier une version du changelog peut notifier tous les utilisateurs (interrupteur a la publication)** - VALIDEE (2026-11-04).
- **D128 - Le journal d'audit ne se modifie ni ne se supprime ; il se filtre par categorie** - VALIDEE (2026-11-04).
- **D129 - Le tableau de bord admin s'ouvre sur "A traiter" et l'etat des services** - VALIDEE (2026-11-04).

### Arbitrages du 2026-11-04

- **D130 - Selecteur d'espace mobile dans l'en-tete** - VALIDEE. Sur mobile, l'espace courant (avatar + nom) est un bouton de l'en-tete qui ouvre la liste des espaces en feuille (avatars, pastilles de nouveautes, "+"). Remplace la bande d'espaces en haut. Le rail vertical reste en bureau. Choix fait par Claude a la demande du proprietaire ("au plus solide"), confirme tel quel le 2026-11-05 (D142) : definitif.
- **D131 - Barre d'onglets mobile : 4 modules maximum puis "Plus"** - VALIDEE. "Plus" regroupe membres, reglages et modules au-dela du quatrieme, dans l'ordre choisi par l'OWNER ; moins de modules = moins d'onglets.

### Arbitrages apres B5b (2026-11-04)

- **D132 - Donnees d'exemple : Matthias est OWNER de Colloc** - VALIDEE. Les maquettes de demande de module (E-MODULES, F-DEMANDE-MODULE) le supposaient ; ajoute au brief.
- **D133 - Une idee de repas devient une recette dans l'editeur de recette pre-rempli** - VALIDEE. Une seule maquette : E-RECETTE-EDITION-Idee (canevas Recettes) ; E-IDEES y renvoie par "Transformer en recette". F-IDEE-RECETTE (canevas Planning) est supprimee.
- **D134 - Reinitialisation d'un mot de passe sans SMTP : mot de passe temporaire de 24 h, a usage unique** - VALIDEE. Precise D21. L'admin le genere et le transmet lui-meme ; l'utilisateur doit en choisir un nouveau a la connexion. L'ancien mot de passe reste valable tant que le temporaire n'a pas servi ; ensuite les autres sessions sont fermees.
- **D135 - Reglages de la plateforme en lecture seule** - VALIDEE. SMTP, Bugsink et stockage restent configures par variables d'environnement (14-Architecture) ; l'ecran admin affiche l'etat, les valeurs non secretes et un bouton "Tester" par service.
- **D136 - TopBar en mode edition** - VALIDEE. Le design system fournit l'en-tete des editeurs : "Annuler" a gauche, titre, action principale a droite ("Enregistrer", "Envoyer"). Remplace les en-tetes faits main.
- **D137 - RadioGroup avec apercu** - VALIDEE. Une option peut afficher un apercu en pastilles de couleur ; E-APPARENCE l'utilise pour le choix de l'ambiance.
- **D138 - Pas de compteur d'etapes a la connexion admin** - VALIDEE. Le nombre d'etapes varie (2 ou 3 selon que la 2FA est deja configuree) : les titres suffisent.
- **D139 - Teinte Cendre : le bouton principal n'est pas grise** - VALIDEE (2026-11-04, revue du rendu). En Braise, la teinte 5 est grise et un bouton plein gris parait desactive : les remplissages pleins (bouton principal, interrupteur, case, pastille) reprennent la teinte 1 de l'ambiance dans un espace Cendre ; la navigation et les elements actifs gardent Cendre.

## Phase B9 - validation finale (2026-11-05)

Points ouverts releves a la preparation de B9 (relecture croisee du CDC, du schema et des documents de conception), tranches par le proprietaire le 2026-11-05 : toutes les recommandations sont retenues.

### D140 - Pas de copie independante : l'adaptation est la seule facon de copier une recette - VALIDEE (2026-11-05)

- **Constat** : le CDC gardait une "Copie (fork)" independante (glossaire S2, F-REC-7, roadmap C3) et D04 laissait le suggereur "convertir en copie". Elle n'existe ni dans le schema, ni dans `Permissions.md`, ni dans les parcours ou les maquettes : partout, la seule copie est l'adaptation (D17), et 12 dit deja "transformer sa suggestion refusee en adaptation".
- **Options** : (A) supprimer la copie independante ; (B) l'ajouter partout (schema, permissions, parcours, maquettes).
- **Choix** : A. Deux gestes seulement, partager et adapter (principe "un seul chemin evident par action"). Une adaptation dont on ignore les mises a jour se comporte deja comme une copie (`archive/5-Etude-Adaptations.md`, O1). Une suggestion refusee peut devenir une adaptation dans l'espace du suggereur.
- **Consequence** : amende D03 (la "copie" explicite devient l'adaptation) et remplace la conversion en copie de D04. Retire du CDC (S2, F-REC-7) et de la roadmap (C3). Aucun changement de schema.

### D141 - Liste de courses : role minimal reglable pour la modifier, MEMBER par defaut - VALIDEE (2026-11-05)

- **Constat** : les droits de la liste de courses (V2.1) etaient seulement "proposes" dans `Permissions.md` (memes droits que modifier le planning), sans decision au journal.
- **Options** : (A) role minimal reglable par l'OWNER, MEMBER par defaut, comme les repas du planning (D58) ; (B) droits fixes.
- **Choix** : A. Un seul reglage `editRole` (MEMBER par defaut, l'OWNER peut restreindre) couvre generer depuis le planning, ajouter des articles libres, cocher et archiver. Il sera modelise avec le module en V2.1, sur le modele de `MealPlanSettings.editRole`.

### D142 - Validation B9 : schema a jour des maquettes, super admin sans modification, statuts au journal, confirmations - VALIDEE (2026-11-05)

- **Constat** : la preparation de B9 a releve cinq autres ecarts entre le CDC, le journal et les documents de conception.
- **Choix**, point par point :
  - **Schema** : `11-Modele-Donnees/schema.prisma` est mis a jour avant la 1.0 (pas en C1) avec les decisions B5 : proposition de transfert de propriete (`SpaceOwnershipTransfer`, D92) ; expiration obligatoire du lien d'invitation (`SpaceInviteLink.expiresAt` non nullable, D94) ; ingredient `MERGED` = synonyme propose a la saisie et remplace par la cible (D120) ; ordre des modules choisi par l'OWNER (`SpaceModule.sortOrder`, D131) ; mot de passe temporaire de 24 h a usage unique (`AuthTokenKind.TEMP_PASSWORD`, D134) ; choix et ordre des widgets d'accueil (`User.homeWidgets`, CDC S5.2).
  - **Super admin** : il ne modifie jamais une recette. Lecture et actions de moderation seulement (masquer, retirer, supprimer, avec motif), conformement a D52 et D122. `12-Permissions` est corrige.
  - **Statuts des documents de conception** : 12, 13, 15 et le schema ne portent plus de statut propre (PROPOSEE, BROUILLON...) mais renvoient au journal (un statut a un seul endroit). Les questions P1 a P7 de 12 sont marquees tranchees avec leur `D##` (P1 = D83, P2 = D85).
  - **D37** (export natif) et **D130** (selecteur d'espace mobile) : confirmes tels quels, definitifs.
  - **D12 et D14** : jamais ecrites, marquees non utilisees ; leurs sujets sont couverts par D41, D118 et D39.

## Phase C1 - plan du socle (2026-11-05)

Questions posees avec le plan `17-Plan-C1.md`, tranchees par le proprietaire le 2026-11-05.

### D143 - La V2 remplace la V1 des C1 - VALIDEE (2026-11-05)

- **Constat** : le plan proposait de faire vivre la V2 a cote de la V1 (ports differents, V1 intacte jusqu'a C8). Le proprietaire indique que la V1 n'est plus utilisee et qu'elle est obsolete.
- **Options** : (A) coexistence jusqu'a C8 ; (B) remplacement immediat.
- **Choix** : B. Tag `v1-final` puis suppression du code et de l'infra V1 en C1.1 ; la V2 prend les noms courts des scripts et les ports d'origine. Les parties a reprendre plus tard se relisent depuis le tag. Plus aucun deploy jusqu'a C7 : les stacks V1 tournent sans etre redeployees.
- **Consequence** : amende la strategie du CDC (S9, "code V1 supprime a la fin du chantier") et la regle "V1 figee" de `CLAUDE.md`.

### D144 - C1 livre l'API seule - VALIDEE (2026-11-05)

- **Choix** : C1 = API, package partage et squelette Vite vide. Les ecrans du socle arrivent en C2 avec le design system, pour n'ecrire aucun ecran jetable. Les tests d'integration prouvent C1.

### D145 - PostgreSQL 17 - VALIDEE (2026-11-05)

- **Choix** : la base repart de zero (D23), on passe de 15 a 17.

### D146 - Stockage MinIO et avatars en C3 - VALIDEE (2026-11-05)

- **Choix** : avatars d'utilisateur et d'espace livres en C3 avec les photos de recettes : un seul chantier stockage. C1 reste centre sur comptes, espaces, invitations et modules.

### D147 - CI et deploy V2 repris de la V1 : meme Portainer, memes stacks, Traefik - VALIDEE (2026-11-05)

- **Constat** : le plan C1.10 ne prevoyait qu'une CI de verification. Le proprietaire demande de reprendre le processus de la V1 (`.github/workflows/deploy.yml`, `deploy_prod.sh`, `docker-compose.preprod.yml` et `.prod.yml` au tag `v1-final`) et de deployer sur le meme Portainer, idealement dans les memes stacks.
- **Choix** : la V2 reprend la chaine V1 en l'ameliorant, sans en changer les points de contact :
  - memes secrets GitHub (`REGISTRY_*`, `IMAGE_NAME`, `PORTAINER_URL`, `PORTAINER_API`, `STACK_ID`, `DEV_STACK_ID`, `ENDPOINT_ID`, `POSTGRES_*`, `SESSION_SECRET`, `ADMIN_SESSION_SECRET`), nouveaux secrets seulement si une fonction l'exige ;
  - memes images (`<registre>/<IMAGE_NAME>/backend` et `/frontend`), memes noms de services et de conteneurs (`forestmanager-*`, `forestmanager-dev-*` en preprod), meme alias `forestmanager-backend` vise par le nginx du front ;
  - memes stacks Portainer mises a jour par API (`deploy_prod.sh` : envsubst puis PUT de la stack), memes reseaux externes (`proxy` pour Traefik, `minio-net`), memes labels Traefik (entrypoint `https`, certresolver `cloudflare`, memes domaines) ;
  - meme declenchement : PR vers `master` = preprod, push sur `master` = prod, changelog et tag apres la prod.
- **Ameliorations prevues** : contexte de build monorepo (`docker/*.Dockerfile`), images taguees `sha-<court>` en plus de `latest` (B6), verification unique dans le conteneur de test (`docker/compose.test.yml`, identique en local et en CI), volume PostgreSQL neuf en 17 (remise a zero D23).
- **Consequence** : C1.10 ecrit le workflow complet et les compose preprod et prod dans `docker/`. D143 tient toujours : rien ne se deploie avant C7, puisque rien ne part vers `master` avant.

### D148 - Store de sessions maison et colonne `UserSession.userId` - VALIDEE (2026-11-05, realisation C1.5)

- **Constat** : changer de mot de passe doit fermer les autres sessions (F-ACC-4), la reinitialisation et la suppression du compte toutes ses sessions. Le schema cible ne reliait pas une session a son compte (donnees serialisees seulement), et la V1 dependait de `@quixo3/prisma-session-store`.
- **Choix** : store express-session ecrit dans `core/auth/session.ts` sur la table `UserSession`, avec une colonne `userId` indexee (sans cle etrangere : les sessions d'un compte sont supprimees explicitement). Purge horaire des sessions expirees. Schema cible mis a jour.

### D149 - Exclusion distinguee d'un depart : `Membership.excludedAt` - VALIDEE (2026-11-05, realisation C1.6)

- **Constat** : un membre exclu ne revient que par invitation directe, jamais par un lien (D07, D53) ; un membre parti de lui-meme peut revenir par un lien. Le schema cible n'avait que `leftAt` et ne permettait pas de les distinguer.
- **Choix** : colonne `excludedAt` sur `Membership`, renseignee a l'exclusion et effacee au retour. Au depart, le role revient a MEMBER et les propositions de transfert de propriete en cours qui le concernent sont annulees. Schema cible mis a jour.

### D150 - Invitation par username : meme reponse que le compte existe ou non - VALIDEE (2026-11-05, realisation C1.7)

- **Constat** : le parcours P02 affichait "Aucun compte avec ce nom" pour un username inconnu, ce qui permet de tester l'existence des comptes. Le plan C1.7 demande une reponse identique (D07, D50).
- **Choix** : `POST /spaces/:id/invitations` repond toujours 202 sans corps (compte inconnu, supprime, deja membre ou deja invite). Rate limit de 30 invitations par heure. La liste des invitations en attente de l'espace (moderateurs) ne montre que les invitations reelles : fuite residuelle acceptee, limitee par le rate limit et reservee aux moderateurs. P02 mis a jour : message neutre "Si ce compte existe, il recevra l'invitation".
- **Liens** : un code inconnu, expire, revoque, epuise ou d'un espace supprime repond pareil (SPACE_014). Rejoindre par un lien accepte l'invitation directe en attente pour le meme espace.

### D151 - TDD par defaut en phase C - VALIDEE (2026-11-05, demande du proprietaire)

- **Choix** : a partir de C1.8, chaque regle s'ecrit test d'abord (constate rouge), puis code, puis nettoyage. Exceptions : outillage, configuration, Docker, CI.

### D152 - Registre : statut initial declare par le manifeste, modules a venir declares - VALIDEE (2026-11-05, realisation C1.8)

- **Constat** : l'architecture (S3.2) ajoutait tout code nouveau en `COMING_SOON`, alors que le seed creait Recettes en `AVAILABLE`. Retirer du catalogue un code absent du registre aurait aussi retire Planning et Courses, qui n'ont pas encore de code.
- **Choix** : chaque manifeste API declare son entree de catalogue (`catalog.status` initial, `isDefault`, `sortOrder`). Le seed appelle `syncCatalog` : code nouveau -> statut declare ; code absent -> `RETIRED` (donnees conservees, D85) ; code revenu apres retrait -> statut declare. Le statut n'est jamais reecrit ensuite (il appartient au super admin). Planning et Courses ont des manifestes minimaux (`COMING_SOON`, aucune route). `alwaysOn` dans le contrat partage porte D91.
- **Reporte** : la surcharge du role minimal d'une permission `configurable` (D58) attend les reglages de module (C5) ; `requirePermission` applique le role par defaut du manifeste.

### D153 - Suppression du compte : heritier au plafond, anonymisation - VALIDEE (2026-11-05, realisation C1.9)

- **Heritier (D51)** : MODERATOR le plus ancien, sinon MEMBER le plus ancien, en sautant ceux qui possedent deja 20 espaces. Si tous sont au plafond, le premier herite quand meme : le plafond freine la creation abusive, il ne doit pas faire disparaitre l'espace de ses membres.
- **Anonymisation (D20)** : username `deleted-<id>` et email `deleted-<id>@invalid` (l'ancien username et l'ancien email redeviennent libres), mot de passe vide, jetons et sessions supprimes. Invitations, liens, transferts et demandes d'acces en cours a son nom sont annules. Espace perso supprime avec purge a la tache horaire suivante (les crochets des modules s'appliquent). Les espaces groupe deja supprimes qu'il possedait ne sont plus restaurables.

### D154 - Perimetre de C2 : ecrans du socle complets, sans notifications ni Recettes - VALIDEE (2026-11-05, plan C2)

- **Choix** : C2 livre l'outillage web, le design system en code, les themes, l'app shell, le registre web et tous les ecrans du socle branches sur l'API de C1, plus une coquille PWA. Notifications, Ctrl K et widgets complets en C6 ; persistance hors ligne et avatars en C3 ; E2E en C7. Detail : `18-Plan-C2.md`.

### D155 - Composants : le design system porte en TSX avec son CSS, comportements Radix - VALIDEE (2026-11-05, plan C2)

- **Constat** : le design system valide (B4) existe deja en composants React (`components/bundle.js`) et en CSS base sur les tokens (`bundle.css`), utilises par les maquettes. Repartir des primitives shadcn generiques obligerait a redessiner chaque composant pour retrouver ce rendu.
- **Choix** : porter ces composants en TSX types dans `apps/web/src/ui` et `patterns`, garder leur CSS, et confier les comportements accessibles a Radix (Dialog, DropdownMenu, Toast, Switch, RadioGroup). Tailwind 4 (theme lu dans les tokens) pour la mise en page des ecrans. C'est la demarche shadcn de D16 (code possede, Radix, Tailwind, tokens) appliquee au design system valide.

### D156 - Polices auto-hebergees - VALIDEE (2026-11-05, plan C2)

- **Choix** : Sora, Manrope et IBM Plex Mono servies par l'application (`@fontsource`), au lieu de Google Fonts : CSP stricte, aucune requete vers un tiers.

### D157 - Tests de composants : jsdom, MSW, reponses validees par les schemas partages - VALIDEE (2026-11-05, plan C2)

- **Choix** : Vitest + jsdom + Testing Library + MSW. Les reponses mockees sont construites par des fabriques et validees contre les schemas Zod du partage ; axe-core verifie les ecrans ; chaque composant est rendu dans les six themes.

### D158 - Taille du texte et densite cote application - VALIDEE (2026-11-05, realisation C2.3)

- **Constat** : le design system est en px et ne prevoit ni densite ni taille du texte, alors que le profil les propose (F-ACC-4, `textScale` 90 a 130 %, `density`).
- **Choix** : la taille du texte agrandit toute l'interface (`zoom` sur `body`, comme un zoom du navigateur : les requetes de conteneur s'adaptent) ; la densite compacte resserre les espacements (`--space-3` a `--space-6`) sans toucher aux cibles tactiles de 44px. Preferences posees sur `<html>` (`data-theme`, `data-density`, `--text-scale`), la teinte de l'espace aussi (`data-space`) pour que les portails (feuilles, menus) la recoivent.

### D159 - Hors ligne en C2 : ecritures refusees par le client, bandeau global - VALIDEE (2026-11-05, realisation C2.9)

- **Constat** : D106 demande des actions d'ecriture desactivees avec la raison quand on est hors ligne. En C2, aucune donnee n'est encore lisible hors ligne (la persistance TanStack Query arrive avec les recettes, C3).
- **Choix** : en C2, un bandeau global annonce le hors ligne et le client API refuse toute ecriture sans reseau (`OFFLINE`, message clair, aucune file d'attente conforme a D35). La desactivation bouton par bouton se fait en C3, avec la persistance hors ligne et le badge des cartes. Service worker : coquille en precache (polices latines seulement), mise a jour proposee par un bandeau, jamais de reponse de l'API en cache ; icone provisoire (un "F" ambre sur fond Braise) en attendant un logo.

### D160 - Referentiels minimaux livres avec les recettes (C3), gestion admin en C4 - VALIDEE (2026-11-05, plan C3)

- **Constat** : la roadmap place les referentiels en C4 avec l'admin, mais une recette ne s'ecrit pas sans unites ni ingredients.
- **Choix** : C3 livre les tables et le seed des unites, des rayons et des tags globaux, l'autocompletion et la creation a la volee des ingredients (D09), les tags d'espace et leur moderation par les moderateurs (D08). C4 ajoute la gestion par le super admin (fusion D120, traductions, poids par unite, ordre des rayons, tags globaux).

### D161 - C3 en tranches verticales - VALIDEE (2026-11-05, plan C3)

- **Choix** : chaque sous-etape de C3 livre l'API et les ecrans d'une meme fonction (au lieu de toute l'API puis tous les ecrans), pour montrer un resultat utilisable a chaque etape et valider le contrat partage au plus tot. Detail : `19-Plan-C3.md`.

### D162 - Plan C3 ecrit sans validation formelle - EN ATTENTE DE RELECTURE (2026-11-05)

- **Constat** : le proprietaire a demande de poursuivre C1, C2 et C3 sans questions pendant la session du 2026-11-05.
- **Choix** : le plan C3 est ecrit et suivi ; le proprietaire le relit a la prochaine session (perimetre, decoupage, D160, D161). Meme chose pour le plan C2 (D154 a D157), deja realise.

### D163 - Enregistrement d'une recette : verrou optimiste sur la revision - VALIDEE (2026-11-05, realisation C3.2)

- **Constat** : deux personnes peuvent modifier la meme recette en meme temps (auteur et moderateur, deux appareils). Sans controle, la seconde ecrase la premiere sans le savoir ; le bouton "Enregistrer la revision N" (D102) suppose deja de connaitre la revision de depart.
- **Choix** : la modification envoie la revision sur laquelle elle a ete faite ; si la recette a avance entre-temps, l'API refuse (`RECIPE_004`, 409) et l'editeur propose de recharger, le brouillon local (D104) restant sur l'appareil. Les revisions (instantane CREATE puis EDIT) sont ecrites des C3.2 ; C3.3 ajoute l'historique et la restauration.

### D164 - Liens de recettes composees : les liens deja presents survivent - VALIDEE (2026-11-05, realisation C3.4)

- **Constat** : une sous-recette peut etre supprimee, ou ne plus etre visible dans l'espace du plat (partage retire, C3.5). Si l'enregistrement exigeait que chaque lien soit visible, le plat ne serait plus modifiable sans retirer le lien, et une restauration (D55) echouerait.
- **Choix** : un **nouveau** lien doit viser une recette visible et non supprimee de l'espace ; un lien **deja present** dans la recette (ou dans la revision restauree) est garde tel quel. Le bloc s'affiche "Recette supprimee" ou "Recette non disponible" avec sa quantite. La quantite d'un lien garde son unite : si le rendement de la sous-recette change d'unite, elle est convertie dans la meme dimension, sinon le rapport direct des quantites s'applique (`linkFactor`). Supprimer une recette liee previent : "utilisee dans N recettes" (`usedBy`).
- **Reporte** : recuperer le contenu d'une sous-recette supprimee en bloc local (etude 6) ; "Demander le partage" sur un bloc non disponible (C3.5).

### D165 - Partage des recettes : regles de realisation - VALIDEE (2026-11-06, realisation C3.5)

- **Constat** : D03, D26, D81, D83 et D84 laissent des cas ouverts : origine d'une recette dont l'auteur n'existe plus, portee de la confiance, place des demandes sans notifications (C6), message de la maquette F-PARTAGER-Demande absent du schema, depart d'un membre alors que le socle ne connait pas les modules (D40).
- **Choix** (selecteur du 2026-11-05 pour les trois premiers points) :
  - **Purge de l'origine** : une recette partagee ailleurs, ou liee par une recette gardee, part dans l'espace perso de son auteur ; sans auteur, son **plus ancien espace de partage** devient son origine et ses moderateurs la gerent (D18). Les autres recettes de l'espace sont effacees.
  - **Demandes** : un **bandeau** "N demandes de partage" en tete de "Mes recettes" (espace perso : toutes celles de l'auteur) et de la liste d'un groupe (recettes nees dans ce groupe, pour ses moderateurs quand l'auteur est parti). Il ouvre F-DEMANDE-PARTAGE.
  - **Message** : "Un mot pour l'auteur", 280 caracteres, facultatif (`RecipeShareRequest.message`).
  - **Confiance** : elle porte sur l'espace ou le demandeur voit la recette (`sourceSpaceId`) ; le reglage se fait dans la feuille de la demande (D101) et tombe quand l'auteur quitte cet espace.
  - **Partage direct** par l'auteur (s'il est encore membre de l'origine) ou, auteur parti, par les MOD et OWNER de l'origine. L'auteur modifie, supprime et retire aussi depuis un espace de partage.
  - **Sous-recettes** (D26) : seules celles du meme auteur partent avec le plat ; retirer le plat retire celles partagees avec lui si aucune autre recette de l'espace ne les utilise.
  - **Depart** (D84) : le module Recettes fournit l'apercu (recettes creees ici, recettes perso partagees ici) ; l'ecran retire les partages choisis avant le depart. Rien n'est retire d'office, ni a l'exclusion.

### D166 - Adaptation et suggestions : regles de realisation - VALIDEE (2026-11-06, realisation C3.6)

- **Constat** : D04, D17, D105 et D140 laissent ouverts l'espace cible d'une adaptation, le mot du refus montre par la maquette E-SUGGESTION-Refusee (absent du schema), l'endroit ou le decideur trouve les suggestions avant les notifications (C6) et ce que voit un membre de l'espace de l'adaptation qui ne voit pas l'original.
- **Choix** (selecteur du 2026-11-06 pour les trois premiers points) :
  - **Cibles** : tout espace ou l'utilisateur peut creer une recette (module actif, `recipes.create`), y compris l'espace courant et l'espace perso : l'adaptation est la seule copie (D140).
  - **Refus** : un mot facultatif du decideur (280 caracteres, `RecipeSuggestion.decisionMessage`), montre au suggereur.
  - **Suggestions en attente** : bandeau "N suggestions a examiner" sur "Mes recettes" et la liste d'un groupe (comme D165), et bandeau sur le detail de la recette.
  - **Contenu adapte** : contenu de la revision actuelle de l'original, ses tags globaux (pas ses tags d'espace, D19), ses liens gardes meme non visibles dans l'espace cible (D164). Revision 1 `CREATE` a l'auteur de l'adaptation.
  - **Suggerer** : tout membre qui voit la recette sauf son auteur, moderateurs compris (12-Permissions) ; une seule suggestion en attente par personne et par recette (`RECIPE_013`, index partiel). Contenu complet propose, sans tags (non versionnes, D19).
  - **Accepter une suggestion basee sur une ancienne revision** : les parties changees par la suggestion (chaque champ, chaque bloc, ou tous les blocs si leur nombre differe) sont appliquees a la version actuelle ; une partie changee aussi depuis la base est signalee en conflit, et la suggestion l'emporte si on accepte. Revision `SUGGESTION` au nom du suggereur, verrou optimiste (D163).
  - **Annulation** : statut `CANCELLED` (ajoute au schema cible) quand le suggereur quitte ou est exclu de l'espace ou il a suggere.
  - **Transformer en adaptation** : seulement une suggestion refusee, par son auteur, vers un de ses espaces ; adaptation liee a la revision de depart de la suggestion.
  - **Comparer** : lisible par tout membre qui voit l'adaptation, meme sans voir l'original (l'adaptation en est deja une copie). L'API renvoie l'original a la revision vue, l'original actuel et l'adaptation ; les differences se calculent dans `packages/shared` (`diffContents`), partagees avec les suggestions. "Marquer comme vu" : qui peut modifier l'adaptation. Original supprime : plus de badge, comparaison avec la seule revision vue.

### D167 - Photos et avatars : stockage S3 - VALIDEE (2026-11-06, realisation C3.7)

- **Constat** : le plan C3 prevoit une URL presignee PUT de 60 s ; une URL PUT ne borne pas la taille du fichier. Q-ARCH-4 est tranche (liens signes de courte duree), mais un lien signe nouveau a chaque reponse empeche le navigateur de garder l'image en cache. Les images MinIO ne sont plus telechargeables publiquement (Docker Hub et quay.io refusent en 2026-11) : impossible d'en lancer une neuve en dev, en test ou en CI. La photo et les revisions (D13) ne sont pas reliees.
- **Choix** (selecteur du 2026-11-06 pour les trois premiers points) :
  - **Bucket** : celui de la V1 (`forestmanager-images-preprod` / `-prod`) rendu **prive** (lecture publique retiree a la main avant la mise en prod V2) ; les images V1 restantes ne sont plus lisibles.
  - **Photo hors revisions** : changer ou retirer la photo est immediat, sans revision ; restaurer une revision garde la photo actuelle ; une suggestion ne propose pas de photo ; une adaptation copie la photo de l'original. Droit : celui de modifier la recette.
  - **Envoi par POST signe** (60 s) au lieu de PUT : le stockage refuse un fichier de plus de 2 Mo ou qui n'est pas de type `image/*`. Le fichier arrive dans une zone d'attente `uploads/<userId>/<uploadId>`, puis l'API le verifie (signature, dimensions bornees : 2048 px pour une photo, 512 px pour un avatar) en l'attachant et le range a sa place avec le type lu dans le contenu.
  - **WebP, ou JPEG sur Safari** (ajout du 2026-11-06, realisation web) : le navigateur convertit en WebP quand il sait l'encoder ; Safari ne l'encode pas (le canvas rend du PNG), il envoie alors du JPEG. L'API accepte ces deux formats, verifies par leur contenu ; PNG refuse (trop lourd).
  - **Cles uniques par version** : `recipes/<recipeId>/<uuid>.webp` (ou `.jpg`), `users/<userId>/<uuid>.webp`, `spaces/<spaceId>/<uuid>.webp` ; l'ancienne image est effacee apres le changement.
  - **Lecture** : URL signee GET dont la date de signature est arrondie a l'heure (valable 2 h) : la meme URL pendant une heure, donc le cache du navigateur sert.
  - **Menage** par balayage horaire : les envois en attente de plus d'une heure, et tout objet que la base ne reference plus (compte supprime, espace purge, image remplacee) et vieux de plus d'une heure. Les recettes supprimees depuis plus de 30 jours perdent leur photo.
  - **Stockage facultatif** (comme les emails, D21) : sans variables `MINIO_*`, `features.uploads` vaut false et le front masque les choix de photo.
  - **Serveur de dev, de test et de CI : RustFS** (`rustfs/rustfs`, compatible S3, licence Apache 2). La preprod et la prod gardent le MinIO deja installe (D147). En dev, le bucket est servi par le proxy de Vite (meme origine, pas de CORS).

### D168 - Import de recettes : regles de realisation - VALIDEE (2026-11-06, realisation C3.8)

- **Constat** : le plan C3 fixe l'import par lien (JSON-LD, anti-SSRF) et par texte colle, sans dire ou vit l'analyse, ce que devient une recette importee avant relecture, ni quoi faire des unites absentes du referentiel.
- **Choix** :
  - **Analyse partagee** (`packages/shared/src/recipes/import.ts`) : lignes d'ingredients (unites francaises vers les codes du referentiel, dl converti en cl, "a gout" vers `to-taste`, detail apres la virgule en note), JSON-LD (`@graph`, tableaux, `mainEntity`, sections d'etapes, HTML et entites), texte colle. Le texte est analyse sur l'appareil, sans appel a l'API ; seule la lecture d'une page passe par l'API.
  - **Rien n'est enregistre a l'import** : l'API renvoie la recette lue, l'editeur s'ouvre pre-rempli (bandeau "Recette importee", nombre de quantites a verifier) ; l'enregistrement cree la revision 1 de source `IMPORT`.
  - **Anti-SSRF** (`apps/api/src/core/net/page-fetcher.ts`) : http et https seulement, 5 redirections, a chaque saut toutes les adresses du nom doivent etre publiques (privees, locales, partagees, link-local, metadata, reservees, multicast, IPv6 locales et mappees refusees) et la connexion se fait sur l'adresse verifiee (pas de rebinding DNS) ; 10 s au total, 3 Mo apres decompression ; 20 imports par 15 min.
  - **Unite inconnue** (pot, brin, feuille...) : le mot reste dans le nom de l'ingredient, a corriger a la relecture.
  - **Reporte** : photo de la page importee (lecture d'image distante, a voir avec le menage du stockage).

### D169 - Hors ligne : cache persistant limite et relu par schema - VALIDEE (2026-11-06, realisation C3.9)

- **Constat** : D35 et D106 demandent les recettes deja ouvertes lisibles sans reseau, sans dire quoi garder sur l'appareil ni comment survivre a une nouvelle version de l'application.
- **Choix** :
  - **Ce qui est garde** (IndexedDB, 14 jours) : session, configuration, espaces, unites et le detail de chaque recette ouverte. Pas les listes (filtrees et paginees), ni l'historique, ni les recherches : hors ligne, la liste d'un espace montre les recettes ouvertes sur l'appareil ("Disponibles hors ligne : N recettes ouvertes recemment", badge "Hors ligne"), filtrees sur place.
  - **Relecture par schema** : chaque donnee relue repasse par son schema Zod ; une forme perimee est ecartee, sans numero de version a tenir a jour.
  - **Vidage** : deconnexion, connexion et suppression du compte vident le client, donc l'appareil.
  - **Ecritures** : desactivees, pas masquees, et reliees au bandeau qui donne la raison (`useWriteGuard`, `aria-describedby`) ; menu du detail desactive en entier ; le client API les refuse de toute facon (D159). Mode cuisine disponible hors ligne.

### D170 - Administration dans la meme SPA, sous /admin, chargee a part - VALIDEE (2026-11-06, plan C4)

- **Constat** : les maquettes A01 a A13 decrivent une interface admin a part entiere ; elle peut vivre dans `apps/web` ou dans une application separee.
- **Options** : meme SPA avec des routes `/admin` chargees dans un bundle separe ; workspace `apps/admin` avec son build et son image.
- **Choix** : meme SPA (comme la V1), routes `/admin` chargees a la demande, shell AdminNav, session admin dans un cookie distinct. Un seul build, un seul nginx, design system reutilise directement ; l'isolation est portee par l'API (session et `requireAdmin`), pas par le deploiement.

### D171 - Changelog en C6 - VALIDEE (2026-11-06, plan C4)

- **Choix** : l'ecran admin A10, la page utilisateur et la generation par la CI restent en C6 comme le prevoit la roadmap. C4 n'affiche pas d'entree "Changelog" dans la navigation admin.

### D172 - Acces de moderation : audit en C4, OWNER prevenu en C6 - VALIDEE (2026-11-06, plan C4)

- **Constat** : D121 demande que l'OWNER soit informe, avec le motif, quand un admin ouvre son espace ; les notifications n'existent qu'a partir de C6.
- **Options** : audit seul en C4 et notification en C6 ; bandeau provisoire dans l'espace en C4.
- **Choix** : C4 enregistre l'acces et son motif dans le journal d'audit et pose un point d'accroche ; C6 y branche la notification. Une case sous C6 dans la roadmap evite l'oubli.

### D173 - C4 en tranches verticales - VALIDEE (2026-11-06, plan C4)

- **Choix** : comme C3 (D161), chaque sous-etape de C4 livre l'API et les ecrans d'une meme fonction : compte admin et shell, modules, referentiels, utilisateurs, espaces et moderation, journal et reglages. Detail : `20-Plan-C4.md`.

### D174 - Connexion admin : regles de realisation - VALIDEE (2026-11-06, realisation C4.1)

- **Constat** : le CDC et `Architecture.md` fixent une session admin isolee de 30 min non glissante avec 2FA TOTP, sans dire comment l'isoler de la session des utilisateurs, ni comment traiter le rejeu d'un code ou la creation du premier compte.
- **Choix** :
  - **Session isolee** : routeur `/api/v1/admin` monte avant la session des utilisateurs, cookie `fm.admin.sid` (httpOnly, SameSite strict, chemin `/api/v1/admin`), table `AdminSession`. Un compte utilisateur n'ouvre rien cote admin, et l'inverse. L'etape mot de passe ouvre une session d'attente de 5 min ; le code valide ouvre une session neuve de 30 min que les requetes ne prolongent jamais.
  - **Code TOTP** : tolerance d'un pas (30 s) ; un code deja accepte est refuse (`AdminUser.totpLastStep`, ecrit sous condition en SQL) ; 3 codes faux ferment la tentative (retour au mot de passe). Rate limit : 5 mots de passe et 10 codes par 15 min.
  - **Audit** : connexions (`auth.login`, `auth.totp-enabled`, `auth.totp-failed`, `auth.totp-locked`, `auth.logout`) avec l'IP. La categorie d'une entree se deduit du prefixe de l'action (`auditCategory` dans `packages/shared`) ; une action sans categorie est refusee. Trigger en base qui refuse UPDATE et DELETE sur `AdminAuditLog` [D128].
  - **Premier compte** : script `apps/api/src/scripts/create-admin.ts` (`npm run admin:create`), dans `src/` pour etre present dans l'image de prod ; meme politique de mot de passe que les utilisateurs, argon2id.

### D175 - Modules cote admin : regles de realisation - VALIDEE (2026-11-06, realisation C4.2)

- **Constat** : le plan C4 fixe la file des demandes et le catalogue, sans dire ce que deviennent une demande en attente quand l'admin accorde d'office, ni l'etat "active" d'un module retire puis rendu.
- **Choix** :
  - **Accorder** (demande ou d'office) : l'acces est rendu sans activer le module ; l'OWNER l'active. Accorder d'office accepte la demande en attente du meme espace.
  - **Retirer** : `revokedAt` seulement ; le choix "active" de l'OWNER est garde et revient avec l'acces (D85).
  - **Module par defaut** (Recettes) : ni statut modifiable, ni acces retirable (`ADMIN_007`).
  - **Refus** : motif obligatoire (500 caracteres), lu par l'OWNER dans les modules de son espace ; la notification viendra en C6 (D172). Une demande deja traitee ou annulee repond `ADMIN_006`.
  - **Recherche d'espace** pour accorder : `GET /admin/spaces/lookup` (espaces groupe actifs, nom et OWNER, 10 resultats), reprise par la liste des espaces en C4.5.

### D176 - Referentiels cote admin : regles de realisation - VALIDEE (2026-11-09, realisation C4.3)

- **Constat** : le plan C4 fixe les ecrans A05 a A08 et la fusion D120, sans dire ce que garde la cible d'une fusion, quand un nouveau est un "doublon probable", ni comment renommer un tag global sans que le seed le recree.
- **Choix** :
  - **Doublon probable** : nouvel ingredient dont le nom francais ressemble (pg_trgm, similarite >= 0,45) a celui d'un ingredient verifie. Le detail propose les 5 ingredients les plus proches comme cibles de fusion, plus une recherche.
  - **Fusion d'ingredients** : la cible garde ses propres attributs (rien n'est copie du fusionne : rayon, unite, poids, anglais) ; les synonymes du fusionne passent a la cible (un seul niveau de synonymes). La recherche de l'admin trouve un ingredient par ses synonymes.
  - **Ajout par l'admin** : l'ingredient est cree verifie (ACTIVE). "Marquer comme verifie" enregistre le formulaire et verifie dans le meme appel.
  - **Poids par unite** (D46) : seulement pour les unites de pieces (COUNT) ; masses et volumes se convertissent deja. Un champ par unite de pieces, vide = pas de poids.
  - **Codes stables** : le code d'une unite, d'un rayon (tire du nom a la creation) et le slug d'un tag global ne changent plus ; renommer ne touche que les noms. Le seed retrouve donc tout et ne recree ni un tag renomme ni un tag supprime.
  - **Tags globaux** : nom unique sans casse ni accents parmi les tags vivants (`ADMIN_009`) ; fusionner deplace les recettes et masque le tag (`mergedIntoId`, `deletedAt`) ; supprimer le retire de toutes les recettes.
  - **Rayons** : l'ordre s'enregistre en entier (`PUT /admin/aisles/order`, chaque rayon une fois, `ADMIN_012`) ; les boutons Monter / Descendre l'envoient.
  - **Testeur d'addition** (A06) : `addQuantities` de `packages/shared/src/units/` (masses et volumes par la base puis unite la plus lisible, pieces en grammes avec le poids de l'ingredient, sinon une ligne par unite), le calcul que reprendra la liste de courses.

### D177 - Comptes cote admin et mot de passe temporaire : regles de realisation - VALIDEE (2026-11-09, realisation C4.4)

- **Constat** : D134 fixe le principe (24 h, usage unique, l'ancien reste valable, autres sessions fermees ensuite) et le schema la session restreinte, sans dire comment elle est restreinte, ni la forme du mot de passe.
- **Choix** :
  - **Forme** : trois mots courts sans accents et quatre chiffres (`tison-7342-cendre-houx`, environ 31 bits), facile a dicter ; seul son hash argon2id est garde (`AuthToken.tokenHash`). Un nouveau temporaire remplace celui qui n'a pas servi. La reponse n'est jamais mise en cache (`no-store`).
  - **Connexion** : le mot de passe habituel est essaye d'abord, puis les temporaires valables du compte. Le temporaire ouvre une session courte (pas de "rester connecte") marquee `passwordChoice` : `requireAuth` repond `AUTH_011` partout ; seuls `GET /me` (avec `mustChoosePassword: true`), `POST /auth/choose-password` et la deconnexion passent.
  - **Choix du mot de passe** : meme politique que l'inscription ; le temporaire est consomme (`usedAt`) dans la meme transaction que le nouveau hash, les autres sessions sont fermees et la session courante tourne (nouvel identifiant). Temporaire expire entre-temps : `AUTH_014`, la session restreinte est fermee et l'ecran revient a la connexion.
  - **Web** : `PasswordChoiceGate` n'affiche que "Choisis ton mot de passe" tant que `mustChoosePassword` (hors `/admin`).
  - **Liste A12** : comptes non supprimes, par derniere connexion ; espaces groupe dont le compte est membre actif ; filtres "OWNER d'un espace" (groupe) et "Inactifs depuis 6 mois" (derniere connexion, ou inscription si jamais connecte) ; pagination admin plafonnee a 100, au-dela on affine la recherche. Le rappel "E-mails non configures" vient de `GET /config`.

### D178 - Moderation : acces en table dediee, recette masquee visible de son auteur - VALIDEE (2026-11-09, realisation C4.5, choix du proprietaire)

- **Constat** : le plan C4 laissait deux points a trancher : la forme de l'acces de moderation en base et l'etat "masquee" d'une recette (absent du schema cible).
- **Options** : acces dans une table dediee ou dans la session admin ; recette masquee visible de son auteur avec le motif, cachee pour tous, ou pas d'etat masque.
- **Choix** (recommandations retenues) :
  - **Acces** : table `ModerationAccess` (admin, espace, motif parmi 4, precision obligatoire, ouverture, expiration a 30 min). Chaque route de moderation exige un acces valable de cet admin a cet espace non supprime (`ADMIN_013`) ; "Fermer l'acces" l'expire tout de suite. C6 y branchera la notification de l'OWNER (D172).
  - **Masquer** : `Recipe.hiddenAt` et `hiddenReason`. La recette disparait des listes et du detail pour tous les membres, sauf son auteur qui la voit avec le bandeau "Masquee par la moderation" et le motif. L'admin peut la reafficher (audit `recipe.unhidden`).
  - **Autres actions**, motif obligatoire et audit : retirer d'un espace de partage (la recette reste chez son auteur ; refuse dans l'espace d'origine, `ADMIN_014`), supprimer une recette (comme la suppression par l'auteur), supprimer un espace groupe (suppression masquee de 30 jours, D22 ; l'espace perso ne se supprime pas). La vue de moderation lit les recettes en lecture seule, masquees comprises.
  - **Restaurer** un espace en suppression depuis la liste, a la demande de l'OWNER, avant la purge (`ADMIN_015` sinon).

### D179 - Journal, reglages et tableau de bord admin : regles de realisation - VALIDEE (2026-11-09, realisation C4.6)

- **Constat** : D128, D129 et D135 fixent les ecrans A11, A02 et A13 ; le SDK Sentry (D75) n'est pas encore dans le code, et le plan ne dit pas si tester un service s'audite.
- **Choix** :
  - **Journal** : du plus recent au plus ancien, filtre par categorie (prefixe de l'action, `auditPrefixes`), pagination par offset avec "Voir les plus anciennes". Libelles, cible et detail des actions calcules cote web (`core/admin/format.ts`) depuis les donnees de l'entree.
  - **Reglages** : lus des variables d'environnement, jamais de secret (adresse SMTP sans identifiants, cles de stockage nommees mais masquees). Tester l'e-mail envoie un message a l'adresse de l'admin ; tester le stockage ecrit, relit et supprime un petit objet. Un test ne modifie rien : pas d'entree d'audit. Le suivi d'erreurs est affiche "Pas encore branche" ; son branchement (SDK Sentry front et back, DSN Bugsink, test depuis A13) est ajoute a C7.
  - **Tableau de bord** : "A traiter" = demandes de modules, nouveaux ingredients (et jusqu'a 3 doublons probables), espaces en suppression ; chiffres de la plateforme ; etat des services ; version (package.json racine) ; 5 dernieres actions. A02m est le meme ecran en mobile.

## Phase C5 - plan du module Planning (2026-11-09)

Revue du module avant le plan (CDC S4.6, P10, matrice B2, schema cible, maquettes du canevas Planning, specs V1 `SPEC_MEAL_PLAN.md` et `SPEC_MEAL_GENERATION.md`). Les quatre points a trancher l'ont ete par le proprietaire, recommandations retenues.

### D180 - Planning en calendrier continu, sans planning date ni archives - VALIDEE (2026-11-09, plan C5, choix du proprietaire)

- **Constat** : le modele V1 (un planning actif a dates libres cree par un moderateur, les anciens archives) oblige a creer un planning chaque semaine, bloque un MEMBER tant qu'aucun planning n'existe (alors que D58 donne la main aux membres), redemande dans F-CREER-PLANNING les repas et portions deja dans `MealPlanSettings`, et demande des regles de chevauchement, un index "un seul actif" et un cooldown "inter-plannings" qui lit l'archive precedente. Ajouter un repas dans les reglages laisse le planning en cours sans ces cases.
- **Options** : calendrier continu par espace ; plannings dates et archives comme la V1.
- **Choix** : calendrier continu. Les repas sont ranges par espace et par date (`MealSlot (spaceId, date, mealTime)`), sans entite `MealPlan`. On navigue de semaine en semaine ; le passe tient lieu d'archives (lecture et modification avec les memes droits). La generation porte sur une periode choisie (31 jours au plus). Les cooldowns lisent les repas deja places autour de la periode, la frequence "par semaine" suit les semaines du calendrier (`weekStartsOn`). La future liste de courses prendra aussi une periode.
- **Consequences** : F-CREER-PLANNING, les archives et `MealPlanStatus` disparaissent ; E-PLANNING-vide montre la semaine vide avec "Touche un repas pour le remplir" et "Generer". Les reglages du planning (repas de la journee, portions, debut de semaine, role minimal) vivent dans une feuille de reglages du module.

### D181 - Un etat "Pas de repas" remplace le drapeau disabled - VALIDEE (2026-11-09, plan C5, choix du proprietaire)

- **Constat** : trois facons de dire "pas de repas ici" : `disabled` sur la case, l'exclusion du profil et un repas vide verrouille.
- **Choix** : un repas est vide (pas de ligne), recette, texte libre ou "Pas de repas" (`SKIPPED`, la generation le saute). Les exclusions du profil restent pour ce qui revient chaque semaine. Plus de drapeau `disabled`, plus de repas vide verrouille : le verrou ne porte que sur une recette ou un texte.

### D182 - Idee de repas en texte libre, retiree a la conversion - VALIDEE (2026-11-09, plan C5, choix du proprietaire)

- **Constat** : `MealIdea` avait deux liens vers une recette (`recipeId`, `convertedRecipeId`) ; une idee liee a une recette existante doublait le poids de cette recette au tirage.
- **Choix** : une idee est un nom et un commentaire. "Transformer en recette" ouvre l'editeur pre-rempli (D133) ; une fois la recette enregistree, l'idee est retiree (soft delete). A la generation, une idee tiree donne un repas en texte libre (poids 1, aucune regle de tag ne s'y applique, comme la V1). La mention "Liee a ..." de la maquette E-IDEES disparait.

### D183 - Profil de generation "Standard" cree d'office - VALIDEE (2026-11-09, plan C5, choix du proprietaire)

- **Choix** : chaque espace a toujours exactement un profil par defaut. Un profil "Standard" sans regle (delai de 3 jours, idees incluses) est cree au premier acces au planning de l'espace s'il n'en a aucun. Supprimer le profil par defaut demande d'en designer un autre ; le dernier profil ne se supprime pas. "Generer" et "Proposer un autre repas" marchent des le premier jour.

### D184 - Planning : regles de realisation fixees au plan - VALIDEE (2026-11-09, plan C5, defauts annonces au proprietaire)

- **Tags fusionnes ou supprimes** : la fusion d'un tag le masque (`mergedIntoId`, `deletedAt`) sans cascade. Regles et epinglages sont resolus a la lecture : un tag fusionne suit sa cible, un tag supprime rend la regle inactive, affichee "Tag supprime" dans le profil. Pas de crochet entre modules.
- **Recette devenue invisible** (retiree du partage, supprimee, masquee par la moderation) : le repas reste et s'affiche en texte avec le dernier titre connu (garde dans `MealSlot.text` a chaque choix de recette) ; la generation ne la propose plus.
- **Pool de la generation** : recettes visibles dans l'espace (origine ou partagees, F-MPL-5), non supprimees, non masquees, jamais une recette de base (D24) ; tags pris en compte : globaux et tags de cet espace (D19) ; idees si le profil les inclut.
- **Garder ce planning** (D110) sans etat serveur : l'apercu renvoie la proposition et l'etat de chaque case au moment du tirage ; a l'enregistrement, une case modifiee entre-temps par un membre n'est pas ecrasee et le resultat la signale.
- **Echange** (D69, D112) : tout le contenu change de case, verrou compris (le verrou suit le repas). Echanger avec une case vide revient a deplacer le repas.
- **Poids** (complete par le proprietaire) : par defaut cinq paliers (Jamais x0, Moins souvent x0,5, Normal x1, Plus souvent x1,5, Beaucoup plus x2), valeurs deja montrees par les maquettes. Un mode "Avance" dans la regle ouvre une jauge de 0 a 200 % par pas de 5 % pour un reglage fin. En base, un nombre de 0 a 2 ; une regle dont le poids n'est pas un palier s'affiche en pourcentage et s'ouvre en mode avance. Les poids se multiplient comme en V1.
- **Algorithme** : celui de la V1 (passe principale, rattrapage des minimums, rapport), avec une graine aleatoire injectable pour des tests deterministes ; ordre de priorite des contraintes V1 conserve ; la generation ne refuse jamais, elle explique chaque case laissee vide (D113).
- **Temps reel** : pas de socket en C5 ; relecture au retour sur l'onglet et en tirant l'ecran (P10). La salle `space:<id>` arrive avec C6.
- **Services entre modules** (`Architecture.md`, `provides` / `requires`) : Recettes fournit le catalogue des recettes visibles d'un espace (recherche et generation) ; le Planning fournit les compteurs D39 ("planifiee N fois", "derniere fois le ..."), que Recettes affiche seulement si le module est present et actif.
- **Droits** (D58, F-MPL-3) : modifier, echanger, verrouiller, remplacer un repas = role minimal `editRole` ; le role minimal se regle par l'OWNER seul ; les autres reglages, les profils et la generation : MODERATOR et OWNER.
- **Catalogue** : le statut d'un module n'est ecrit qu'a la creation de sa ligne (D175) ; sur une base existante, passer le Planning de "Bientot" a "Disponible" se fait dans A04.

### D185 - C5 en tranches verticales - VALIDEE (2026-11-09, plan C5)

- **Choix** : comme C3 et C4, chaque sous-etape livre l'API, le partage et les ecrans d'une meme fonction. Detail : `21-Plan-C5.md`.

### D186 - Planning : pas d'appui long sur un repas, tirer pour rafraichir garde - VALIDEE (2026-11-09, revue de C5, choix du proprietaire)

- **Constat** : la maquette prevoyait un appui long sur un repas (menu d'actions) et PullToRefresh sur E-PLANNING. Toucher un repas ouvre F-REPAS, qui porte deja toutes ses actions (vider, verrouiller, echanger, proposer un autre repas) ; le planning se relit deja au retour sur l'onglet et apres chaque modification.
- **Options** : appui long en plus de F-REPAS, ou rien ; PullToRefresh, ou la relecture automatique seule.
- **Choix** : pas d'appui long sur un repas (un seul geste, rien en double) ; PullToRefresh garde sur E-PLANNING en mobile. Ecart au geste general du CDC S5.1 [D38] limite aux repas du planning.

### D187 - Changelog : brouillon embarque dans l'image, cree au demarrage - VALIDEE (2026-11-09, plan C6, choix du proprietaire)

- **Constat** : la V1 inserait le changelog apres la prod par `exec` Portainer dans le conteneur (fragile, non testable, JSON en ligne de commande). Les commits sont ecrits pour les developpeurs (`feat(api): ... (C5.5)`) : publies tels quels, ils seraient illisibles. Le modele cible n'a pas de statut alors que A10 montre Brouillon, Publiee, Masquee. `release-tag` lit `package.json` (`2.0.0-dev`), qui ne change pas : deux sources de version. `git describe --match "v*"` trouverait `v1-final`.
- **Options** : `exec` Portainer comme la V1 ; brouillon embarque dans l'image et cree au demarrage ; changelog entierement manuel.
- **Choix** : la CI calcule la version (dernier tag `v[0-9]*`, semver depuis les commits conventionnels) et les items classes (etapes `(Cx.y)` regroupees, scopes retires), les ecrit dans `release.json` dans l'image API ; le seed cree le brouillon de cette version s'il n'existe pas ; l'admin reformule et publie dans A10 (interrupteur D127). Le tag pose apres la prod est cette version. `ChangelogEntry` gagne `status`, `publishedAt` facultatif et `notifiedAt`. La 2.0.0 (premiere version V2, une centaine de commits depuis `v1-final`) s'ecrit a la main.

### D188 - Temps reel en SSE plutot que Socket.IO - VALIDEE (2026-11-09, plan C6, choix du proprietaire)

- **Constat** : les besoins vont du serveur vers le client seulement (notifications, invalidation des donnees d'un espace) ; une seule instance d'API.
- **Options** : Socket.IO (prevu par `Architecture.md` S6, comme la V1) ; Server-Sent Events.
- **Choix** : SSE (`GET /api/v1/events`, `EventSource` natif) : aucune dependance, reprise native, passe par nginx et Traefik en HTTP. Diffusion en memoire derriere une interface (PostgreSQL `LISTEN/NOTIFY` si un jour plusieurs instances). Amende `Architecture.md` S6.

### D189 - C6 recentre, recherche globale, export et widgets en C6b - VALIDEE (2026-11-09, plan C6, choix du proprietaire)

- **Constat** : les etapes precedentes ont reporte vers C6 la recherche globale (loupe masquee depuis C2.4), l'export (C2.6, C2.8) et les widgets d'accueil (C2.8), sans lien avec les notifications.
- **Options** : tout dans C6 ; C6b separe avant C7 ; apres la prod (V2.1).
- **Choix** : C6 = notifications, temps reel, activite, changelog. C6b = recherche globale, export, widgets d'accueil, avant C7.

### D190 - C6 : decoupage et regles de realisation - PROPOSEE (2026-11-09, plan C6, defauts annonces au proprietaire)

- **Decoupage** : tranches verticales C6.1 a C6.6 (`22-Plan-C6.md`).
- **Retention** : notifications lues purgees apres 30 jours, toutes apres 90 jours, dans la tache horaire.
- **Regroupement** : `groupKey` sur 24 h ; jamais de notification a l'auteur de l'action.
- **Admin** : pas de notification en base pour l'admin (`AdminUser` isole) ; "A traiter" du tableau de bord [D129] et un compteur dans l'AdminNav suffisent.
- **Nouvelle version** [D127] : une ligne de notification par utilisateur actif dont la categorie est activee, ecrite en une requete a la publication.
- **Fil d'activite** : sans maquette, page "Activite" de l'espace calquee sur E-NOTIFICATIONS.

### D191 - Recherche globale : contributions des modules, actions cote client - PROPOSEE (2026-11-10, plan C6b, defauts annonces au proprietaire)

- **Constat** : P16 et D119 demandent une recherche qui couvre recettes, ingredients, membres, espaces, planning et actions, sans que le socle connaisse les modules [D40].
- **Choix** : un seul appel `GET /search?q=`, chaque module contribue ses groupes par `ApiModule.search` ; perimetre = espaces ou l'utilisateur est membre actif et ou le module est actif ; 5 resultats par groupe, 2 caracteres minimum. Les actions sont declarees cote web (`WebModule.actions` et socle) et filtrees sans appel API. Repas cherches de 2 semaines en arriere a 4 semaines en avant.

### D192 - Export : tache de fond, MinIO 24 h, archive zip, reimport en V2.1 - VALIDEE (2026-11-10, plan C6b, choix du proprietaire)

- **Options** : tache de fond avec `DataExport` et fichier dans MinIO (schema cible) ; telechargement direct dans la reponse HTTP.
- **Choix** : tache de fond. L'export est genere dans l'API juste apres la demande (pas de file d'attente, une seule instance), stocke 24 h dans MinIO puis efface par la tache horaire ; l'ecran relit le statut puis propose "Telecharger". Toujours une archive zip (JSON ou Markdown, photos si demande).
- **Reimport** : le format JSON est versionne, valide par Zod et teste en aller-retour des C6b ; l'ecran d'import arrive en V2.1 (choix du proprietaire).
- **Limite d'espace** [D37] : un export par espace sur 24 h glissantes, message avec l'heure du prochain possible (maquette F-EXPORT).

### D193 - Widgets d'accueil : feuille "Personnaliser", registre de widgets - VALIDEE (2026-11-10, plan C6b, choix du proprietaire pour la feuille)

- **Options** : feuille "Personnaliser l'accueil" ; mode edition sur l'accueil.
- **Choix** : feuille (interrupteur + monter / descendre, comme E-MODULES, "Retablir par defaut"), enregistree a chaque changement dans `User.homeWidgets`.
- **Defauts annonces** : widgets declares par cle `<module>.<nom>` des deux cotes ; un seul appel `GET /me/home` ; widgets V2.0 : en attente (invitations, transferts), prochains repas, recettes les plus cuisinees (repas passes planifies, D39), recemment ajoutees, activite des groupes (coupe par defaut).
- **Ecarts a la realisation (C6b.3, 2026-11-11)** : invitations et transferts en attente ne sont pas un widget mais restent en tete de l'accueil quand il y en a (pas de section vide a choisir) ; "les plus cuisinees" devient `meal-plan.most-cooked`, ses donnees venant du Planning [D40].

### D194 - C6b : decoupage - PROPOSEE (2026-11-10, plan C6b)

- Tranches verticales C6b.1 (recherche), C6b.2 (export), C6b.3 (widgets), puis revue visuelle et cloture (`23-Plan-C6b.md`).

### D195 - E2E : Chromium seul, WebKit reporte en V2.1 - VALIDEE (2026-11-11, plan C7, choix du proprietaire)

- **Constat** : D78 rendait WebKit bloquant sur `master` ; le proprietaire a demande depuis d'ignorer Safari pour l'instant.
- **Options** : Chromium seul ; WebKit informatif ; WebKit bloquant sur `master` (D78).
- **Choix** : Chromium seul, projets mobile (390x844) et desktop (1280x800). D78 amendee : la ligne WebKit sort de la CI. WebKit revient en V2.1 (case dans `4-Roadmap.md`).

### D196 - Suivi d'erreurs : Bugsink en stack a part, tunnel par l'API - VALIDEE (2026-11-11, plan C7, choix du proprietaire pour l'hebergement)

- **Options d'hebergement** : stack Portainer a part ; conteneur dans la stack de l'app ; SDK seul, Bugsink plus tard.
- **Choix** : un seul Bugsink dans sa propre stack Portainer, creee par le proprietaire a partir de `docker/bugsink/compose.yml`, un projet par environnement. Le code ne recoit qu'un DSN (`SENTRY_DSN`, secrets GitHub `DEV_SENTRY_DSN` et `SENTRY_DSN`, facultatifs) : sans DSN, le suivi est coupe.
- **Front** (defaut annonce) : le SDK du navigateur envoie par un tunnel de l'API (`POST /api/v1/monitoring`) ; le front ne connait pas le DSN, la CSP ne change pas, une seule image pour la preprod et la prod.
- **Donnees** (defaut annonce) : erreurs 5xx et rejets non geres seulement ; ni corps, ni cookies, ni IP ; l'utilisateur n'est qu'un UUID.

### D197 - Stack E2E, route de test, seuils de couverture - VALIDEE (2026-11-11, plan C7, defauts annonces au proprietaire ; realisation de la CI : D200)

- **Stack** : `docker/compose.e2e.yml`, front en image prod (nginx, bundle de production) devant une API en `NODE_ENV=test`, PostgreSQL et RustFS en tmpfs, conteneur Playwright officiel.
- **Route de test** [D79] : `POST /api/v1/__test/scenario` et `/__test/reset`, montees seulement en `NODE_ENV=test`, absence en production prouvee par un test.
- **Couverture** [D78] : seuils 90 / 80 / 60 % vises ; une zone en dessous recoit des tests la ou un comportement n'est pas prouve, sinon son seuil est pose au niveau mesure et l'ecart est note dans `Plan-Tests.md`.
- **E2E en CI** : job bloquant a chaque push et pull request, artefacts des echecs gardes 7 jours.

### D198 - C7 : decoupage et changement de poste avant tout deploy - REMPLACEE par D201 (2026-11-11, plan C7, demande du proprietaire pour le changement de poste)

- **Constat** : le proprietaire fait depuis un autre ordinateur tout ce qui pousse vers Portainer (preprod et prod).
- **Choix** : C7.1 a C7.6 (E2E, suivi d'erreurs, CI) sur le poste actuel, sans toucher Portainer ni `master` ; C7.6 se termine par l'etat ecrit et un push. C7.7 (preprod) et C8 (prod) reprennent sur l'autre poste (`24-Plan-C7.md`).

## Phase C7 - realisation du suivi d'erreurs (2026-11-11)

### D199 - Suivi d'erreurs : regles de realisation - VALIDEE (2026-11-11, realisation C7.5, defauts annonces)

- **Constat** : D196 cite `@sentry/node` ; en version 11 il embarque OpenTelemetry et une instrumentation automatique dont l'API n'a pas besoin. Sentry 11 remplace aussi `sendDefaultPii` par `dataCollection`. Preprod et prod tournent toutes deux en `NODE_ENV=production`.
- **Choix** :
  - **API** : `@sentry/core` 11.9.0 seul (`ServerRuntimeClient` de `@sentry/core/server`, meme protocole, aucune dependance de plus), transport par `fetch` (5 s), un client par application (pas d'etat global, testable). Erreurs 500 du gestionnaire unique (UUID de l'utilisateur, identifiant de requete), rejets et exceptions non geres, echec des taches horaires. `dataCollection` tout coupe et `beforeSend` qui retire requete, nom du serveur et tout champ de l'utilisateur hors `id`.
  - **Environnement** : variable `SENTRY_ENVIRONMENT` (`preprod`, `production` dans les compose ; `NODE_ENV` par defaut). Version = `release.json` (module `core/changelog/version.ts`, partage avec le tableau de bord). Un `SENTRY_DSN` vide (secret absent) vaut absent ; un DSN illisible arrete le demarrage.
  - **Configuration publique** : `GET /config` ajoute `features.errorTracking`, `release` et `environment` (jamais le DSN).
  - **Tunnel** : `POST /api/v1/monitoring` monte avant le CSRF et la session (une erreur peut survenir avant la connexion), corps texte de 200 ko au plus, 30 par minute ; en-tete d'enveloppe illisible -> `VALIDATION_001` sans appel au recepteur ; seul le corps est relaye (ni cookies, ni en-tetes, ni IP) avec le vrai DSN ; reponse 202 meme si le recepteur echoue (journalise en `warn`).
  - **Web** : `@sentry/react` 11.9.0 importe a la demande par `app/error-tracking.ts` si `features.errorTracking` ; DSN factice `https://forest@monitoring.invalid/1` remplace par le tunnel ; integrations par defaut (erreurs et rejets globaux) ; utilisateur = UUID suivi par la requete `["me"]`.
  - **A13** : carte "Configure" / "Non configure" comme les autres services, hote du DSN et environnement, "Envoyer un evenement de test" (evenement d'information construit a la main, pour lire le statut HTTP du recepteur). Tableau de bord : "En ligne" / "Non configure".
  - **Bugsink** : `bugsink/bugsink:2.6.2` (date a reverifier sur Docker Hub avant la mise en place), SQLite dans le volume `bugsink_data`, inscription par l'admin seulement, une equipe, garde-fous de volume. Notice : `docker/bugsink/README.md`.

## Phase C7 - realisation de la CI complete (2026-11-11)

### D200 - CI complete : couverture, cles i18n, E2E - VALIDEE (2026-11-11, realisation C7.6, defauts annonces)

- **Constat** : mesure du 2026-11-11 (`@vitest/coverage-v8` 5.0.5), lignes / branches : `packages/shared` 99,7 / 92,1, `apps/api` 95,8 / 83,1, `apps/web` 91,4 / 80,8. Toutes les zones depassent les seuils de `Plan-Tests.md` S7. Cote web, aucun texte ne passe encore par `t()` : les seules cles lues sont les codes d'erreur.
- **Choix** :
  - **Couverture** : seuils du plan gardes tels quels (90/85, 80/70, 60/50), aucun test ajoute pour le chiffre. Configuration dans `vitest.config.ts` (seuils par motif de fichiers), lancee par `npm run test:coverage` ; generated, scripts et aides de test exclus. Rapport texte seul, ecrit dans `/tmp` du conteneur (il tourne en root sur l'arbre monte).
  - **Cles i18n** : par le typage d'i18next (`apps/web/src/i18n/i18next.d.ts`, `CustomTypeOptions.resources`) plutot qu'un script : une cle absente de `fr` echoue au typecheck, bloquant en CI. Le namespace `errors` est construit depuis `ERROR_CODES` et le type `ClientErrorCode` (`lib/api.ts`), complet par construction ; un code inconnu venu du serveur reste lu par `i18n.exists`.
  - **E2E** : job `e2e` apres `verify`, `build` attend les deux ; `npm run e2e` (avec `CI` : une relance, `test.only` interdit), rapport et `test-results` envoyes en artefact 7 jours sur echec seulement, 30 min au plus.

## Phase C7 - preprod (2026-11-12)

### D201 - Preprod et prod depuis ce poste - VALIDEE (2026-11-12, demande du proprietaire)

- **Constat** : D198 renvoyait C7.7 et C8 sur un autre ordinateur. Le proprietaire a acces a Portainer et a GitHub depuis ce poste.
- **Choix** : C7.7 et C8 se font depuis ce poste, pas a pas. Le proprietaire saisit lui-meme toute valeur secrete (GitHub, Portainer, MinIO) ; seuls les noms circulent.
- **Etat des acces (2026-11-12)** : les 14 secrets de la V1 et `MINIO_ACCESS_KEY` / `MINIO_SECRET_KEY` (cles V1, deja presents) sont en place ; `CORS_ORIGIN` (V1) n'est plus lu. DNS generique `*.matthias-bouloc.fr` : rien a creer pour Bugsink. Stack Bugsink creee, projets `forestmanager-preprod` et `forestmanager-prod`, secret `DEV_SENTRY_DSN` ajoute. Bugsink n'envoie aucun mail (pas de SMTP dans sa stack) : l'adresse du compte ne sert qu'a la connexion.
- **Flux git et CI** (2026-11-12) : branche de travail -> `Developement` (preprod) -> `master` (prod), par PR ; pendant la preprod V2, travail direct sur `Developement`. La CI ne se lance plus au push sur `Developement` (`branches-ignore`) : la PR vers `master` la verifie et la deploie, un run de push en double n'apportait rien. Branches de travail verifiees au push, `master` au push avant la prod ; rien n'est deploye sans verification.
- **Raccourci de deploy** (2026-11-12) : label `deploy-only` sur une PR vers `master` : `verify` et `e2e` sautes, build et deploy preprod gardes (cycle de 15 a 4 min environ) pour iterer sur le deploy. Sans effet sur `master` : la prod est toujours verifiee par le run du push. **Temporaire** : retire de `ci.yml` le 2026-11-12 (revert de `3aa8cab`) une fois le deploy preprod stable ; a reprendre par un revert de ce retrait si besoin.

### D202 - Connexion avec Discord avant la mise en prod - VALIDEE (2026-11-12, demande du proprietaire)

- **Constat** : les premiers utilisateurs viendront surtout par Discord. Reportee en V2.1, la connexion Discord les obligerait a creer un compte classique puis a le relier.
- **Options** : (a) V2.1, apres la prod (recommandation initiale : ne pas retarder C8, ne pas toucher l'authentification juste avant) ; (b) avant la prod.
- **Choix** : (b), etape C7b entre la cloture de C7 et C8. Perimetre : inscription par Discord (OAuth2), liaison et deliaison depuis le profil, connexion par Discord. Regles deja posees : jamais de liaison automatique par email (seulement une fois connecte, contre la prise de compte) ; un compte cree par Discord n'a pas de mot de passe (revoir suppression de compte et changement de mot de passe, permettre d'en definir un) ; le super admin n'est pas concerne. Le reste (portees Discord, nom d'utilisateur propose, ecrans) se tranche dans le plan C7b. Un bot Discord pour les notifications reste une piste lointaine.

### D203 - Ajouter ses recettes a un espace depuis cet espace - VALIDEE (2026-11-12, demande du proprietaire pendant la recette preprod)

- **Constat** : dans un espace, "Nouvelle recette" propose Saisir, Importer un lien, Coller un texte. Pour y mettre des recettes que l'on a deja, il faut ouvrir chaque fiche et passer par "..." > "Partager dans un espace" : une par une, depuis l'autre espace.
- **Options** : sens de l'import : (a) partage par reference, en lot ; (b) adaptation (copie liee) ; (c) au choix dans la feuille. Calendrier : V2.1 apres la prod (recommande), avec C7b avant la prod, ou tout de suite.
- **Choix** : (a), avant la prod (etape C7c, avec C7b). Le bouton de l'espace devient "Ajouter une recette" : Creer (saisir) ou Importer (un lien, un texte colle, **depuis mes recettes**). "Depuis mes recettes" ouvre une feuille a selection multiple (recherche, tags) des recettes dont on est l'auteur et qui ne sont pas deja visibles dans l'espace ; valider les partage par reference (F-REC-5 : meme recette, une seule source de verite, D03, pas de copie D140). Les sous-recettes des recettes composees suivent et sont listees avant de valider (D26). L'auteur partage directement : pas de demande (D81) dans ce parcours. Absent de l'espace perso (ses recettes y sont deja).
- **A trancher dans le plan** : endpoint de partage en lot (tout ou rien, ou resultat par recette) ou boucle cote client, plafond de selection, maquette de la feuille, ligne ajoutee a la feuille de recette.

### D204 - Repas : toucher ouvre la recette, appui long ouvre le repas et le deplace - VALIDEE (2026-11-12, demande du proprietaire pendant la recette preprod) - AMENDE D186 et D69

- **Constat** : depuis "Prochains repas" (accueil) ou le planning, le but premier est de lire la recette du repas. Aujourd'hui toucher un repas ouvre F-REPAS (planning) ou le planning a ce jour (accueil) : un geste de plus pour la recette. Sur l'accueil, "Ouvrir le planning" n'apparait que si rien n'est prevu. Sur mobile, echanger deux repas demande trois gestes (F-REPAS, "Echanger", case cible, D69) ; le glisser-deposer n'existe qu'en bureau.
- **Choix** :
  - **Toucher un repas-recette ouvre la recette** (planning et accueil). Case vide et texte libre : inchange (F-REPAS au planning, planning a ce jour depuis l'accueil).
  - **F-REPAS s'ouvre par l'appui long, le clic droit ou la touche Menu** (geste general D38) : D186 est amende.
  - **Accueil** : lien "Planning" a cote du nom de chaque espace du bloc, vers le planning de cet espace (semaine en cours), qu'il y ait des repas ou non.
  - **Echange a la volee sur mobile** (le proprietaire laisse le choix le plus ergonomique) : appui long, la case se souleve ; si le doigt bouge, on la glisse sur une autre case (defilement automatique au bord) et les deux repas s'echangent ; si le doigt ne bouge pas, F-REPAS s'ouvre. Glisser au doigt ecrit avec les evenements pointeur (le drag natif ne marche pas au toucher). **Bureau** : le meme glisser pointeur remplace le drag natif, style "Trello" (demande du proprietaire) : la carte se souleve (ombre, legere inclinaison) et suit le curseur, la case d'origine reste en creux, la case survolee s'eclaire, l'echange s'anime ; souris et doigt partagent le code. "Echanger" reste dans F-REPAS (clavier, accessibilite). D69 est amende.
- **Calendrier** : avant la prod, avec C7c.

### D205 - La prod attend un produit fini - VALIDEE (2026-11-12, demande du proprietaire)

- **Constat** : la recette preprod a fait remonter des defauts et des envies d'ergonomie (D203, D204, parcours mobile juge labyrinthique).
- **Choix** : pas de date pour C8. La prod ne part que lorsque l'application donne l'impression d'un produit propre et termine : optimisee, sans defaut connu, parcours simples (mobile d'abord). Repousser la prod est accepte. Avant C8 : toutes les suites de la recette traitees, le tour mobile fait et ses simplifications realisees, une seconde recette complete sans echec ni remarque ouverte, puis le feu vert explicite du proprietaire.

### D206 - Accueil depuis un espace de groupe (mobile) : en tete du selecteur d'espaces ; pas d'accueil par espace - VALIDEE (2026-11-12, demande du proprietaire)

- **Constat** : sur mobile, dans un espace de groupe, revenir a l'Accueil demande trois gestes (bouton d'espace, espace perso, onglet Accueil) ; en bureau, le rail y mene en un clic. Le proprietaire demande aussi s'il faudrait un accueil propre a chaque espace.
- **Options** : (a) icone Accueil dans la barre du haut (un geste) ; (b) ligne "Accueil" en tete du selecteur d'espaces (deux gestes) ; (c) onglet Accueil propre a chaque espace de groupe (widgets de cet espace).
- **Choix** : (b). (a) a ete code puis retire le jour meme : le proprietaire l'a juge deroutant, car un bouton de la barre de l'espace faisait changer d'espace sans le montrer ; dans le selecteur, changer d'espace est attendu. (c) ecarte : l'Accueil perso regroupe deja les widgets de tous les espaces (D193) avec un lien "Planning" par espace (D204) ; un accueil par espace ferait doublon et prendrait un onglet.

### D207 - Espace perso : un seul onglet "Mes recettes" - VALIDEE (2026-11-12, remarque du proprietaire) - AMENDE D95

- **Constat** : dans l'espace perso, "Recettes" (recettes nees dans l'espace perso) et "Mes recettes" (toutes celles dont on est l'auteur, D82) menent a des pages presque identiques ; la premiere est contenue dans la seconde. Deux onglets sur quatre pour une meme chose.
- **Options** : (a) un seul onglet "Mes recettes" avec un filtre par espace ; (b) garder les deux ; (c) reporter au tour mobile.
- **Choix** : (a). La liste de l'espace perso (`recipes`) devient "Mes recettes" (`GET .../recipes/mine`, nouveau filtre `homeSpaceId`) avec une rangee de puces "Tous les espaces", "Perso", puis les groupes ; "Nouvelle recette" cree dans l'espace perso ; l'ancien chemin `recipes/mine` redirige. Un onglet libere sur mobile (place pour le Planning).

### D208 - C7c avant l'etude UX mobile ; choix du plan C7c - VALIDEE (2026-11-12, proprietaire)

- **Constat** : l'etude UX mobile (D205) doit porter sur l'application livree. C7c (D203, D204) raccourcit justement des chemins juges labyrinthiques (recettes ajoutees depuis l'espace, repas -> recette en un geste) ; faite apres, l'etude serait a refaire sur ces ecrans.
- **Choix** : ordre C7c, etude UX mobile, cloture de C7, C7b (Discord, independant). Plan `26-Plan-C7c.md` ; C7b passe a `27-Plan-C7b.md`.
- **Choix du plan** (selecteur) : ajout en lot **tout ou rien** (une transaction, refus = rien d'ajoute) ; **une ligne d'activite par lot** ("a ajoute 12 recettes", type `recipes.recipes.added`) ; **50 recettes** au plus par ajout ; feuille "Ajouter une recette" : **"Depuis mes recettes" en premier, puis "Creer"** qui ouvre un sous-menu Saisir / Un lien / Un texte colle (demande du proprietaire, a la place des deux groupes proposes).

### D209 - Etude UX de la navigation mobile : trois simplifications - VALIDEE (2026-11-13, proprietaire au selecteur) - AMENDE D131

- **Constat** : tour complet en fenetre mobile (carte et constats : `28-Etude-UX-Mobile.md`). Aucun ecran courant a plus de 4 gestes ; l'impression de labyrinthe vient surtout de trois points : (1) hors espace (profil, notifications, nouveautes), une bande d'icones d'espaces apparait au-dessus de l'en-tete, absente partout ailleurs (deux modeles de navigation) ; (2) dans le Planning, Idees de repas, Profils de generation et Reglages sont trois icones sans libelle (ampoule, puzzle, engrenage) qui ne se devinent pas ; (3) dans l'espace perso, "Plus" ouvre une feuille d'une seule ligne ("Reglages"). Aussi : un groupe a deux places d'onglet libres (Planning, Recettes, Plus).
- **Options** : (1) retirer la bande sur mobile, ouvrir ces ecrans dans le shell de l'espace, ou rien ; (2) un menu "..." libelle, icones avec un mot court dessous, ou rien ; (3) regle "une seule entree = onglet direct", ou rien ; (4) garder 3 onglets en groupe, Activite en onglet, ou Membres et Activite en onglets.
- **Choix** : (1) bande retiree sur mobile, le bureau garde son rail ; le retour mene a "/", qui rouvre le dernier espace et sa section (D60). (2) icone et mot court dessous : "Idees", "Profils", "Reglages" (le proprietaire a prefere des boutons visibles au menu "..." recommande) ; la barre tient sur une ligne a 360 px. (3) regle generale : quand "Plus" n'aurait qu'une entree, elle devient un onglet et "Plus" disparait (espace perso : Accueil, Mes recettes, Reglages). (4) groupe inchange : Membres, Activite et Reglages restent dans "Plus", places gardees pour les futurs modules.

### D210 - Plan C7b : connexion Discord - VALIDEE (2026-11-13, proprietaire au selecteur ; choix techniques annonces)

- **Constat** : D202 laissait au plan les portees, le nom propose et les ecrans. L'email est obligatoire et unique ; un compte cree par Discord n'a pas de mot de passe.
- **Options** : email (Discord verifie sinon saisi, toujours saisi, facultatif) ; creation (ecran de confirmation, directe) ; suppression sans mot de passe (taper son nom, repasser par Discord, mot de passe obligatoire) ; avatar (repris une fois, non).
- **Choix** : portees `identify email`, email Discord verifie repris (sinon saisi), jamais de liaison par email ; ecran de confirmation a la premiere connexion (evite le doublon silencieux d'un utilisateur qui a deja un compte avec mot de passe) ; suppression sans mot de passe en tapant son nom d'utilisateur, changement d'email apres avoir defini un mot de passe ; avatar Discord copie une fois dans le stockage ; un compte cree par Discord est invite a definir un mot de passe de secours (notification retiree une fois fait, encart du profil) et a verifier son email (demande du proprietaire pendant C7b.1). Choix techniques : colonnes `discordId` / `discordUsername` sur `User`, `passwordHash` nullable, code d'autorisation avec `state` en session, `prompt=none`, variables `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` facultatives (`features.discord`). Detail : `27-Plan-C7b.md`.

### D211 - Avatars recadres par l'utilisateur a l'envoi - VALIDEE (2026-11-13, proprietaire au selecteur, remarque de test en preprod)

- **Constat** : une photo d'espace non carree s'affichait en ovale (l'image debordait de sa pastille en gardant l'arrondi) et un avatar en hauteur montrait son haut au lieu de son centre ; les images gardaient leurs proportions d'origine a l'envoi.
- **Options** : corriger l'affichage seulement ; recadrer au centre a l'envoi ; laisser l'utilisateur recadrer (deplacer, zoomer) comme Discord ou Facebook. Pour le recadreur : react-easy-crop ou code maison. Maquette ou revue dans l'app.
- **Choix** : affichage corrige (l'image remplit toujours la pastille, recadree au centre, y compris pour les photos deja envoyees) et recadrage par l'utilisateur a l'envoi des avatars de compte (masque rond) et d'espace (masque carre) : feuille "Recadrer la photo", deplacer au doigt ou a la souris, zoom au pincement, a la molette ou au curseur "Zoom", carre de 512 px au plus envoye. Bibliotheque react-easy-crop (MIT, 6.2.4) ; pas de maquette, revue dans l'app. Les photos de recette gardent leurs proportions.

### D212 - Importer dans une recette existante - VALIDEE (2026-11-17, proprietaire au selecteur, retour d'usage en prod)

- **Constat** : l'import (lien ou texte colle, F-IMP-1/2) n'existe qu'a la creation. Une fiche creee vide comme idee, puis redigee ailleurs, ne peut pas recevoir l'import : il faut tout ressaisir ou creer une seconde fiche.
- **Options** : acces par le menu "..." de l'editeur, ou par un encart quand la fiche est vide ; l'import remplace le contenu en gardant le reste, ne complete que les champs vides, ou remplace tout titre compris.
- **Choix** : entree "Importer un lien" / "Importer un texte" dans le menu "..." de l'editeur en modification (invisible au quotidien). L'import remplace ingredients, etapes, portions, temps et lien ; titre, tags, notes et photo restent, la photo de la page n'est reprise que si la fiche n'en a pas. Rien n'est enregistre avant "Enregistrer" ; badges "A verifier" comme a la creation [D103] ; la revision porte la source IMPORT (l'historique garde l'ancienne version).

### D213 - Icones d'espace en carre arrondi, comme Discord - VALIDEE (2026-11-17, proprietaire au selecteur, amende D211)

- **Constat** : les icones d'espace etaient rondes et devenaient des carres arrondis au survol et a l'ouverture ; le recadrage d'une photo d'espace (D211) utilisait un masque carre a angles vifs, qui ne correspond a aucune des deux formes affichees.
- **Options** : masque carre arrondi ou rond ; icones rondes qui changent de forme, ou carre arrondi en permanence.
- **Choix** (demande du proprietaire) : icones d'espace en carre arrondi en permanence (30 % de la taille), espace perso compris ; pastille blanche courte au survol et barre pour l'espace ouvert, comme Discord ; masque du recadrage d'une photo d'espace au meme arrondi. L'avatar de compte reste rond (masque rond de D211).

### D214 - Delai de recette propre aux recettes d'un tag - VALIDEE (2026-11-17, demande du proprietaire)

- **Constat** : le delai avant de reproposer une recette (7 jours dans les profils du Nid) vaut pour tout le profil. Certaines recettes reviennent par nature plus souvent ("Soupe du moment") : il faudrait baisser le delai de tout le profil, ou renoncer a les voir revenir.
- **Options** : delai par recette (regle de recette) ; delai propre aux recettes d'un tag (regle de tag) ; plusieurs delais au niveau du profil.
- **Choix** : champ "Delai propre a ses recettes" sur une regle de tag (0 a 30 jours, 0 : sans delai), qui remplace le delai du profil pour les recettes portant ce tag ; plusieurs tags avec un delai : le plus court l'emporte. Independant du delai de tag (jours entre deux recettes du tag) et des frequences. Regle de tag seulement (contrainte en base et a la validation) ; la copie d'un profil le garde.

### D215 - Repas choisi a la main verrouille d'office - VALIDEE (2026-11-17, demande du proprietaire)

- **Constat** : l'usage courant est de placer quelques repas a la main puis de completer avec la generation. Un repas saisi a la main n'etait pas verrouille : en mode "Remplacer", la generation pouvait l'ecraser, sauf a penser a cocher "Verrouiller" a chaque fois.
- **Choix** : un nouveau repas (recette ou texte libre) est verrouille d'office dans la feuille du repas ; la glissiere reste decochable. Un repas existant garde son etat (un repas place par la generation reste deverrouille).

### D216 - Affichage et edition des tags harmonises, familles de tags - VALIDEE (2026-11-17, proprietaire au selecteur ; etude `32-Etude-Tags.md`, maquette `32-Maquette-Tags.html`)

- **Constat** : dans Le Nid, la rangee de filtres de la liste des recettes compte 35 pastilles (18 tags globaux, 15 tags d'espace) a plat, en scroll horizontal sans fin sur mobile ; le filtre fait un ET entre tous les tags (Hiver + Automne ne donne que les recettes des deux saisons) ; quatre composants differents listent tous les tags (filtres, editeur, planning, "Depuis mes recettes"). Manque fonctionnel : le front ne permet ni de creer un tag d'espace, ni de modifier les tags d'un espace de partage, ni aux moderateurs de gerer les tags d'espace (routes presentes, ecrans absents).
- **Options** : feuille de filtres (A), A + raccourcis des tags les plus utilises (B), rangee reduite aux plus utilises + "Plus" (C), colonne de filtres en bureau (D) ; familles declarees (F1) ou deux sections fixes globaux / espace (F2) ; tags sur les cartes : deux en texte, rien, trois en pastilles ; tags modifiables depuis la fiche, ou depuis l'editeur seulement.
- **Choix** :
  - **Liste des recettes (A)** : recherche + bouton "Filtres" (nombre de filtres actifs) ; dessous, seulement les filtres actifs, retirables. Feuille de filtres : recherche de tag, tags par famille avec leur nombre de recettes, tags sans recette masques, "Bases", espace d'origine (Mes recettes) ; "Effacer" et "Voir N recettes". Meme feuille dans "Depuis mes recettes".
  - **Familles declarees (F1)** : une famille globale (admin) ou d'espace (moderateurs), ordonnee ; un tag a au plus une famille, sinon "Autres". Filtre : OU dans une famille, ET entre familles ("Autres" : chaque tag compte comme sa propre famille, donc ET).
  - **Un seul composant de choix de tags** (feuille, recherche, familles) : filtres, editeur, regles et epinglages du planning (choix unique), "Depuis mes recettes".
  - **Cartes** : les deux premiers tags (ordre des familles, puis des tags) en texte discret sous le titre.
  - **Edition des tags dans l'editeur seulement**, avec les tags de l'espace ou il est ouvert : ouvert depuis un espace de partage, il montre les tags globaux et ceux de cet espace (les tags de l'espace d'origine restent inchanges). Qui ne peut pas modifier la recette ne tague pas ; pas de bouton sur la fiche. Amende F-REF-2 ("tout membre peut creer un tag en taguant").
  - **Creer un tag d'espace** depuis la feuille de l'editeur quand la recherche ne trouve rien ("Creer le tag ... dans Le Nid", famille "Autres").
  - **Reglages de l'espace > Tags** (moderateurs) : familles de l'espace (creer, renommer, ordonner, supprimer) et tags avec leur nombre de recettes (renommer, changer de famille, fusionner, supprimer).
  - **Recherche globale** : groupe "Tags" ; un tag ouvre la liste des recettes de l'espace filtree sur lui.
  - **Tags repris au partage** (demande du proprietaire) : partager une recette (F-PARTAGER, "Depuis mes recettes") propose ses tags d'espace d'origine en cases, toutes cochees, "Tags a reprendre dans Le Nid" : un tag de meme nom (slug) dans l'espace cible est pose, sinon il y est cree (famille "Autres") ; decocher pour ne pas le reprendre.

### D217 - Ordre des listes de recettes - VALIDEE (2026-11-18, proprietaire au selecteur)

- **Constat** : l'API savait trier (plus recentes par date de modification, alphabetique, temps total) mais l'interface ne proposait aucun choix ; "Mes recettes" et "Recettes d'un espace" sortaient par derniere modification.
- **Choix** :
  - **Six ordres**, chacun dans les deux sens : A a Z (defaut) et Z a A ; plus recentes et plus anciennes ; plus rapides et plus longues (temps total, une recette sans temps toujours a la fin).
  - **A a Z par defaut** (demande du proprietaire : le plus logique en arrivant, sans reglage), dans l'API comme dans l'interface.
  - **"Plus recentes" = date de creation** : ordre stable, une recette retouchee ne remonte pas en tete.
  - **Dans la feuille Filtres**, section "Trier par" en tete (pas de bouton de plus) ; un ordre autre que A a Z apparait en filtre actif retirable ("Tri : Plus recentes") et compte dans "Filtres (n)" ; "Effacer" revient a A a Z.
  - **Retenu sur l'appareil** (une valeur pour toutes les listes, simple confort) ; hors ligne, meme ordre applique aux recettes disponibles.

### D218 - Ordre des espaces dans le rail et le selecteur - VALIDEE (2026-11-18, proprietaire au selecteur)

- **Constat** : les espaces de groupe sortaient par nom ; le proprietaire veut les ranger lui-meme (demande du 2026-11-17), l'espace perso toujours en haut, "+" toujours en bas.
- **Choix** :
  - **Ordre garde dans le compte** (`Membership.sortOrder`, propre a chaque personne) : meme ordre sur le telephone et l'ordinateur, les autres membres ne sont pas touches. `PUT /me/space-order` recoit la liste complete ; un espace absent (nouveau) passe apres les autres, par nom.
  - **Souris** : glisser un espace du rail sur un autre lui fait prendre sa place. **Doigt** : meme geste que le planning [D204] (appui long, l'espace se souleve, glisser), dans le rail comme dans la feuille de choix d'espace du telephone. **Clavier** : Alt+Haut / Alt+Bas sur l'espace qui a le focus, annonce "Amis : position 2 sur 3".

### D219 - Fleche de retour d'une recette selon l'origine - VALIDEE (2026-11-18, demande du proprietaire)

- **Constat** : la fleche de retour de la recette menait toujours a la liste des recettes, meme ouverte depuis le planning, un widget de l'accueil, la recherche, les notifications ou l'activite ; la vue Jour / Semaine du planning (mobile) n'etait pas dans l'adresse et se perdait au retour.
- **Choix** : une seule logique commune (`core/shell/return-to.ts`) : chaque page connectee visitee hors des pages d'une recette (recette, edition, cuisine, historique, comparer, suggestion, creation) est retenue par onglet (sessionStorage, chemin et parametres) ; la fleche de la recette y ramene, la liste des recettes sinon (lien direct, onglet neuf). Les sous-pages reviennent a la recette puis la fleche a l'origine ; une sous-recette ouverte depuis une recette revient aussi a l'origine. Survit au rechargement. Suppression ou retrait de la recette et "Annuler" d'une nouvelle recette suivent la meme regle. Vue du planning dans l'adresse (`?view=week`, la semaine l'etait deja par `?day=`). La fleche navigue vers l'origine (pas `navigate(-1)`), comme les autres fleches de l'appli.

### D220 - PWA de preprod reconnaissable : variante construite au build, choisie au demarrage du conteneur - VALIDEE (2026-11-18, demande du proprietaire)

- **Constat** : la PWA de preprod installee sur le telephone porte le meme nom et la meme icone que la prod. La CI construit le front sans distinction d'environnement (la prod reconstruit l'image au push sur master, un retour arriere redeploie un tag `sha-*`) : un choix au build ne suivrait pas l'image d'un environnement a l'autre.
- **Choix** : le build ecrit a cote de la prod une variante `dist/preprod/` (manifeste "Forest Manager Preprod" / nom court "FM Preprod", titre d'onglet et `apple-mobile-web-app-title`, icones a bandeau rouge "PREPROD", maskable dans la zone sure), hors precache du service worker ; l'entrypoint nginx (`docker/web-variant.sh`) la recopie a la racine si `WEB_VARIANT=preprod`, pose dans `docker/compose.preprod.yml`. Sans la variable (ou valeur inconnue) : prod, racine servie identique octet pour octet. Icones generees au build sans dependance (PNG via zlib de Node, police pixel 5x7), aucun binaire committe. `theme_color` inchange (reecrit par le theme a l'execution). Apres le premier deploy : desinstaller puis reinstaller la PWA de preprod sur le telephone (nom et icone d'une PWA installee rarement mis a jour).

### D221 - Organisation des docs apres la v2.1.0 : reference vivante, chantier V2.2, le code fait foi - VALIDEE (2026-11-18, demande du proprietaire)

- **Constat** : le dossier du chantier Rework V2 melait la reference durable (CDC, journal, permissions, parcours, architecture, tests, design system) et l'histoire du chantier (plans C1 a C7b, etudes, maquettes, recettes, README de 120 Ko). Le design system et le schema cible existaient en double : copies dans les docs et code, et le code s'en etait deja ecarte.
- **Choix** :
  - `.claude/docs/Reference/` : documents vivants utiles au developpement (CDC, journal qui continue sa numerotation, permissions, parcours, architecture, plan de tests, regles du design system). Ils ne portent plus de numero.
  - `.claude/docs/V2.2/` : chantier en cours, README court (etat, reprise) et roadmap (lot V2.2, actions infra du proprietaire reprises de C8, idees a etudier reprises du brainstorming).
  - `.claude/docs/Archive/Rework-V2/` : tout le reste du chantier Rework V2, intact ; l'ancien brainstorming dans `Archive/`.
  - **Le code fait foi** pour le design system (`apps/web/src/styles/`) et le schema (`apps/api/prisma/schema.prisma`) : les copies des docs sont archivees et ne sont plus recopiees.

### D222 - Texte colle : etapes en blocs "ETAPE N", lignes parasites ecartees - VALIDEE (2026-11-18, proprietaire au selecteur, recette reelle importee en prod)

- **Constat** : un texte colle de recette (copie Discord) donnait zero etape : le titre "Process" n'etait pas reconnu, donc tout restait dans la section Ingredients, y compris les "ETAPE N" ; "Repos: --", l'intertitre "Pour servir :" et la date du message devenaient des ingredients ; "(facultatif)" restait dans le nom.
- **Choix** :
  - Une ligne "ETAPE N" seule ouvre une etape faite des lignes qui suivent (une etape par bloc), et fait passer aux etapes meme sans titre de section reconnu. Les etapes ecrites "Etape 3 : texte" ou "1. texte" restent une par ligne.
  - Titres d'etapes reconnus en plus : "Process", "Procede", "Deroulement".
  - Ignores : une duree sans valeur ("Repos: --", "Cuisson : aucun"), un intertitre sans quantite finissant par ":" dans la section Ingredients, une ligne qui n'est qu'une date et une heure ("— 03/04/2026 12:23").
  - "(facultatif)" / "(optionnel)" sort du nom et passe en note : le flag `optional` n'est ni affiche ni editable dans l'appli, l'activer a l'import le rendrait invisible et irreversible. Revu par D232 : le flag devient visible et editable, l'import le regle.
  - Non retenu : "2 a 4 gousses d'ail selon le gout" reste lu "a gout" (le proprietaire ne l'a pas pris).

### D223 - Ordre des tags dans une famille, choisi a la main - VALIDEE (2026-11-18, demande du proprietaire)

- **Constat** : les tags d'une famille s'affichaient par ordre alphabetique [D216] : Automne, Ete, Hiver, Printemps au lieu de Printemps -> Hiver ; A tester avant Incontournable.
- **Choix** : chaque tag porte un rang dans sa famille (`Tag.sortOrder`), regle comme l'ordre des familles : "Monter" / "Descendre" dans le menu du tag (Reglages de l'espace > Tags, moderateurs) et fleches sur la ligne du tag dans l'admin (tags globaux, regroupes par famille dans l'ordre des familles). Un tag qui entre dans une famille arrive en fin ; l'ordre envoye contient chaque tag de la famille une fois. "Autres" (sans famille) reste alphabetique. Le catalogue suit cet ordre, donc les filtres, la feuille de tags, les cartes et la fiche aussi. La migration part de l'ordre alphabetique existant : rien ne bouge a l'arrivee, l'ordre des familles creees en prod (Saison, Palier...) se regle ensuite a la main.

### D224 - Fleche de retour d'une recette : remonter l'historique plutot qu'empiler - VALIDEE (2026-11-18, demande du proprietaire)

- **Constat** : la fleche de la recette [D219] empilait la page d'origine dans l'historique ([origine, recette, origine]) : le geste retour d'Android (ou le bouton du navigateur) revenait alors sur la recette.
- **Choix** : la page retenue garde aussi sa position dans l'historique de l'onglet (`idx` du routeur). Si l'origine est plus haut dans l'historique, la fleche y remonte (`history.go(-n)`, sous-pages comprises) ; sinon (lien direct, onglet neuf, position inconnue) elle pose l'origine, ou la liste, a la place de la recette (`replace`). Meme regle a la suppression ou au retrait de la recette et a "Annuler" d'une nouvelle recette. Le geste retour part ainsi d'avant l'origine. Parcours E2E 19.

### D225 - Reimport d'un export de recettes - VALIDEE (2026-11-18, proprietaire au selecteur ; plan `V2.2/1-Plan-Reimport.md`)

- **Options** : fichier zip ou JSON seul ; doublons par apercu a cocher, tout importer ou ignorer ; tags repris ou non ; entree dans l'ajout de recette (200 ou 50 max) ou dans le profil.
- **Choix** : l'archive zip telle que telechargee (photos reprises) ou le `recettes.json` seul ; entree "Importer un export" dans "Ajouter une recette" > "Creer", dans l'espace courant ; apercu a cocher, les titres deja presents dans l'espace decoches et marques ; la personne qui importe devient l'auteur, tags globaux retrouves par nom et tags d'espace crees s'ils manquent ; 200 recettes maximum, tout ou rien. Regles de conversion (sous-recettes, unites inconnues, photos) dans le plan.

### D226 - Changelog public et Markdown dans les notes de version - VALIDEE (2026-11-18, choix pris en autonomie par un agent, valides tels quels par le proprietaire au selecteur)

- **Constat** : les Nouveautes ne se lisent que connecte (`GET /releases` derriere `requireAuth`) ; une version ne peut pas etre montree a quelqu'un sans compte. Les lignes sont du texte brut (300 caracteres, trois sections) : ni gras, ni lien.
- **Options et choix** (alternative ecartee entre parentheses) :
  - **Flag** : `ChangelogEntry.isPublic`, par version, faux par defaut ; migration `20261118130000_changelog_public` (colonne avec defaut, les versions deja en prod restent reservees aux connectes). (Ecarte : tout le changelog public d'un coup, ou vrai par defaut : rendrait publiques sans relecture les versions deja publiees.)
  - **Reglage** : interrupteur "Visible sans connexion" dans A10, envoye avec le titre et les lignes (`PATCH /admin/releases/:id`, `isPublic` obligatoire) ; brouillon ou version publiee, comme le reste de l'edition. Une version brouillon ou masquee n'est jamais lue sans connexion, meme cochee. (Ecarte : une action dediee `publish-public` ou un choix au moment de publier seulement.)
  - **Route** : la meme `GET /api/v1/releases`, ouverte sans connexion : connecte (session complete), toutes les versions publiees ; visiteur ou session a mot de passe temporaire [D134], les versions publiees et publiques seulement. Meme forme de reponse dans les deux cas (version, titre, lignes, date de publication : ni id, ni statut, ni `isPublic`, ni date de notification). Limite de debit 60 requetes par minute et par IP. (Ecarte : une seconde route `/public/releases`, qui doublerait la page et le cache.)
  - **Page** : la meme adresse `/news`, sortie de `RequireAuth` : connecte, la page du profil ; sinon la mise en page des ecrans d'acces (colonne de lecture) avec un lien "Se connecter". Lien "Nouveautes" sous le formulaire de connexion. (Ecarte : une adresse publique a part, `/changelog`, a partager en plus de `/news`.)
  - **Markdown** : en ligne seulement, dans chaque ligne : `**gras**`, `*italique*`, `` `code` ``, `[lien](https://...)` (http et https seulement, nouvel onglet, `noopener noreferrer`). Analyseur maison de quelques lignes (`apps/web/src/core/changelog/markdown.ts`), rendu en elements React : aucun HTML injecte, une balise ecrite reste du texte, un marqueur orphelin reste tel quel. Pas d'imbrication. Le stockage ne change pas (texte des lignes). (Ecarte : Markdown complet par bloc, titres et listes, avec une dependance du type `marked` + `DOMPurify` ou `react-markdown` : plus lourd, et les trois sections font deja la structure.)
  - **Admin** : pas d'apercu separe : chaque ligne s'affiche rendue hors edition, en texte brut quand on la reformule ; un rappel de la syntaxe sous le titre. (Ecarte : un panneau d'apercu a cote de l'editeur.)
- **A noter** : sortie de `RequireAuth`, la page ouvre elle-meme le temps reel et retient la page visitee quand l'utilisateur est connecte (la nouvelle version apparait toujours sans recharger).

### D227 - E2E WebKit (Safari iOS) : projet iPhone, tous les parcours, job de CI a part et informatif - VALIDEE (2026-11-18, V2.2, proprietaire au selecteur ; reprend D195)

- **Constat** : D195 reportait WebKit ; l'app est surtout utilisee sur telephone. L'image Playwright officielle (`mcr.microsoft.com/playwright`, meme version que `@playwright/test`) fournit deja WebKit : l'image E2E ne change pas.
- **Options** : projet WebKit dans `npm run e2e` et le job `e2e` existant, bloquant (ecartee) ; script `e2e:webkit` et job a part, informatif (retenue).
- **Choix** :
  - Un projet Playwright `webkit` (profil `iPhone 13` : agent Safari iOS, tactile, echelle 3, viewport 390x844 comme le projet `mobile`), qui joue tous les parcours ; il n'existe que si `E2E_WEBKIT` est pose.
  - En local : `npm run e2e` reste Chromium seul (mobile + desktop) ; `npm run e2e:webkit` joue WebKit sur la meme stack (`e2e:down` arrete les deux). Environ 2 min.
  - En CI : le job `e2e` (Chromium) reste bloquant ; un job `e2e-webkit` a part, `continue-on-error` et hors des `needs` de `build`, ne bloque ni les images ni la fusion (pas de controle requis).
  - Pas de verification manuelle sur iPhone dans la feuille de recette : ni le proprietaire ni les utilisateurs n'ont d'iPhone ; Safari n'est couvert que par ce job informatif.
- **Ecarts propres a WebKit, dans les parcours et pas dans l'app** :
  - Parcours 9 (glisser au doigt) : pas de CDP sous WebKit, `touchscreen` ne sait que taper ; le geste passe par des evenements de pointeur "touch" synthetiques (la logique de l'app est prouvee, pas le defilement natif).
  - Parcours 11 (photo) : WebKit ne transmet pas a Playwright la partie fichier d'un `FormData` intercepte ; le formulaire vers le stockage est serialise en octets dans la page avant l'envoi (`e2e/support/storage.ts`).
  - Bruit de console accepte, seulement pour les requetes vers l'app : "WebKit encountered an internal error" (requete sans reseau, parcours 12) et "Fetch API cannot load ... due to access control checks" (requete annulee par une navigation, parcours 19).
  - Parcours 14 : partie desktop et partie mobile choisies par `isMobile` du projet, plus par son nom.
- **Limites** : WebKit de Playwright sous Linux n'est pas Safari iOS (moteur proche, pas le meme systeme) : il encode le WebP, donc le repli JPEG de Safari [D167] reste couvert par les tests unitaires de `lib/image.ts` ; l'installation de la PWA et les gestes natifs sur iPhone ne sont pas verifies.

### D228 - Liste de courses : une liste par espace, sections de l'espace, apercu depuis le planning - VALIDEE (2026-11-18, proprietaire au selecteur ; plan `V2.2/2-Plan-C9.md`)

- **Constat** : le CDC prevoyait des rayons globaux et un "magasin favori par ingredient". La liste Google Keep du proprietaire range par endroit ou acheter (Pharmacie, Primeur, Boucher, Marche, Epicerie asiatique, Ikea...), avec beaucoup d'articles hors cuisine et rarement une quantite.
- **Options et choix** (alternative ecartee entre parentheses) :
  - Une seule liste par espace (plusieurs listes nommees).
  - Depuis le planning : apercu a cocher, on decoche ce qu'on a deja (ajout direct puis tri dans la liste).
  - Hors ligne : lecture et coches, envoyees au retour du reseau (lecture seule ; tout hors ligne avec conflits).
  - Articles a la main : ingredient du catalogue ou texte libre (texte libre seulement).
  - Doublons : additionnes sur une ligne, detail des recettes (une ligne par generation).
  - "Archiver" = retirer les achetes, avec Annuler, sans historique (historique des courses).
  - Sous-recettes depliees en leurs ingredients (une ligne par sous-recette).
  - Sections propres a l'espace, creees depuis les rayons, memoire des deplacements par l'espace (sections vides au depart ; rayons figes de la plateforme). Remplace le magasin favori.
  - Sections et articles se reordonnent a la main ; un nouvel article arrive en fin des non coches de sa section, les achetes restent en fin de section (ordre d'ajout fixe ; d'abord retenu au selecteur, change a la maquette).
- **Ergonomie** : mobile first, juge au nombre de gestes (ajouter 5 articles, generer une semaine, faire une section) ; detail dans le plan.
- **Maquette validee** (2026-11-18, proprietaire au selecteur ; `V2.2/3-Maquette-C9.html`) :
  - Unites melangees : une ligne et une case par produit ; pieces et grammes additionnes par le poids par unite quand il est connu, sinon les parts jointes sur la ligne ("500 g + 3"), le detail dit quelle recette apporte quelle part. (Ecarte : deux lignes, regle de D126 pour la liste ; une ligne jamais convertie.) Pourquoi : en magasin, deux lignes pour un meme produit font cocher l'une et oublier l'autre.
  - Gestes : toucher la ligne coche, appui long puis glisser deplace (dans la section ou vers une autre, placement retenu), "..." ouvre le detail. (Ecarte : toucher la ligne ouvre le detail, seule la case coche.) Pourquoi : le geste le plus frequent en magasin doit etre le plus simple.
  - Onglet "Courses" dans la barre du bas du telephone : Planning, Recettes, Courses, Plus. (Ecarte : dans "Plus".) Idee notee a la roadmap : un accueil par espace, ou chacun regle ses widgets et raccourcis.
  - Pas de maintien de l'ecran allume. (Ecarte : un choix dans le menu ; toujours allume liste ouverte.)
  - "Depuis le planning" dans la liste et dans la barre du planning [D209], meme feuille ; planning modifie apres l'ajout : rien d'automatique, l'apercu signale les repas deja ajoutes. (Ecarte : depuis la liste seulement.)

### D229 - Flux git par lot : `Developement` reserve a ce qui part en prod, une branche par lot, hotfix depuis `master` - VALIDEE (2026-11-18, demande du proprietaire)

- **Constat** : jusqu'a la `v2.2.0`, on developpait directement sur `Developement`. Un correctif urgent pendant un lot aurait embarque en preprod puis en prod le travail non fini du lot.
- **Choix** : `Developement` ne recoit plus qu'un hotfix ou un lot termine ; chaque lot se developpe sur `lot/v<X.Y.0>` (nommee par le tag vise), creee depuis `Developement` quand il est egal a `master`, poussee pour la CI ; un hotfix part de `master` dans `hotfix/<sujet>`, suit le flux normal (PR -> `Developement` -> `master`), puis `Developement` est fusionne dans le lot. Procedure et commandes : `Architecture.md` S13.
- **Ecarte** : rebaser le lot sur les hotfixes (reecrit une branche poussee) ; corriger dans le lot puis cherry-pick vers `Developement` (le correctif arrive deux fois, avec deux SHA) ; worktree permanent pour les hotfixes (les deux stacks Docker se disputent les ports 3000 et 3001).
- **Migrations** : eviter les migrations en hotfix ; sinon regenerer les migrations non deployees du lot apres le merge, pour garder l'ordre des dates.

### D230 - Patch planning : toucher ouvre le repas, recette aux portions du repas, grille ponctuelle a la generation, raccourcis du texte libre - VALIDEE (2026-11-23, retours d'usage du proprietaire, choix au selecteur ; plan `V2.2/4-Plan-Patch-Planning.md`) - AMENDE D204

- **Constat** : a l'usage, depuis le planning on veut d'abord le repas (portions, commentaire), puis la recette ; la recette ouverte depuis un repas repart aux portions par defaut au lieu de celles du repas ; pour une generation ponctuelle (sauter un soir, imposer une soupe lundi), il faut modifier la grille du profil puis la remettre ; le texte libre se retape toujours ("Restes"). Le proprietaire demandait aussi que les membres generent et gerent les profils : il garde finalement D58.
- **Choix** :
  - **Planning, gestes inverses** : clic gauche ou toucher sur un repas, recette comprise, ouvre F-REPAS ; clic droit, touche Menu ou appui long sans bouger ouvrent la recette d'un repas-recette ; appui long puis glisser echange toujours ; "Voir la recette" aussi en tete de F-REPAS (clavier). **Accueil** inchange (toucher ouvre la recette). D204 est amende pour le planning seulement.
  - **Recette aux portions du repas** partout ou un repas y mene (`?servings=`).
  - **F-GENERER** : sous profil, periode et "Remplacer", un accordeon facultatif "Choisir les repas", ferme par defaut (on genere en un toucher comme avant) ; ouvert, la grille des repas de la periode, pre-remplie par la grille du profil [D114] ; un toucher sur une case ouvre son choix (genere, exclu, tag epingle), comme la grille du profil ; pour cette generation seulement, le profil n'est pas modifie. Telephone : un jour par ligne, Midi et Soir en colonnes ; grand ecran : la disposition du planning (une grille par semaine), dans une feuille elargie. D'abord livre en etape obligatoire "Repas a generer" (liste a cocher), revu en preprod par le proprietaire le 2026-11-23 avant la prod.
  - **Texte libre** : raccourcis fixes Restes, Resto, A emporter, Chez des amis, Pique-nique ; un toucher remplit le champ.
- **Ecarte** : planning et accueil ouvrant tous deux le repas (sur l'accueil on vient lire la recette) ; apercu cochable apres generation, ou les deux ; etape obligatoire et liste a cocher (un toucher de plus a chaque generation) ; choix Liste / Grille ; toucher qui bascule la case (le tag moins visible) ; raccourcis tires des textes deja saisis, ou mixtes ; ouvrir generation et profils aux membres (D58 garde).
- **Version** : hotfix `v2.2.1` depuis `master` [D229], sans migration.

### D231 - Liste de courses : section favorite d'un produit par espace, un produit sur plusieurs sections, toucher ouvre le detail - VALIDEE (2026-11-23, proprietaire au selecteur, a l'ouverture de C9) - AMENDE D228

- **Constat** : a la revue des ingredients de la prod, chaque groupe du proprietaire (liste Keep : Alimentaire, Marche...) couvre plusieurs rayons de la plateforme, alors qu'une section ne suivait qu'un rayon. A l'usage, un produit change parfois d'endroit d'une semaine a l'autre (poivrons d'habitude au primeur, parfois pris en grande surface avec "Alimentaire"), et peut etre dans les deux la meme semaine ; ce cas est toujours regle a la main.
- **Choix** :
  - **Sections propres a chaque espace**, avec pour chaque produit sa section favorite dans l'espace. A l'activation du module, les sections sont creees depuis les rayons de la plateforme [D125]. Une section creee depuis un rayon recoit les produits de ce rayon tant qu'elle existe. On peut toutes les supprimer (Le Nid garde ses propres sections). Ordre de recherche : section favorite, puis section du rayon si elle existe encore, puis "Autres".
  - **Deplacer** : le premier deplacement d'un produit sans favorite fixe sa favorite. Ensuite, deplacer ne change que cette ligne ; "Toujours ranger ici" (dans le detail) change la favorite.
  - **Doublons** : additionnes par produit et par section. Une quantite ajoutee (planning ou a la main) va sur la ligne non cochee du produit dans sa section favorite, ou la cree. Une ligne deplacee ailleurs reste a part : poivrons au primeur et poivrons dans Alimentaire sur deux lignes. Le reste de D228 tient sur une meme ligne (unites melangees, parts jointes).
  - **Gestes** : la case coche l'article ; toucher le produit ouvre son detail (quantites, recettes "pour : ...", section, "Toujours ranger ici", Monter / Descendre, Retirer) ; appui long puis glisser deplace. Le bouton "..." de chaque ligne disparait.
- **Ecarte** : une section qui couvre plusieurs rayons, avec des puces de rayon a deplacer (lien durable superflu, puisque chaque espace range ses produits par favorite) ; choisir les rayons de chaque section a l'activation ; memoriser chaque deplacement (un ecart d'une semaine changerait la favorite) ou n'en memoriser aucun (un geste de plus pour la mise en place) ; une ligne par produit quelle que soit la section ; jamais de fusion (doublons a chaque generation) ; toucher la ligne pour cocher (D228 : un toucher pour lire le detail coche par erreur).

### D232 - Editeur de recette : precision et facultatif d'une ligne d'ingredient - VALIDEE (2026-11-23, demande du proprietaire, choix au selecteur) - AMENDE D222

- **Constat** : la precision d'une ligne ("ou bouillon de legumes", "une poignee") ne se saisit que si la ligne en a deja une (import, API) ; le flag `optional` est garde a l'enregistrement mais ni affiche ni editable, et seule la liste de courses s'en sert (ingredient facultatif non precoche dans "Depuis le planning"). L'import met "facultatif" dans la precision [D222].
- **Choix** :
  - **Editeur** : sous chaque ligne d'ingredient, un lien discret "+ Precision" ouvre le champ (focus) ; le champ reste affiche des que la ligne a une precision. A cote, une case "Facultatif" regle le flag `optional`.
  - **Affichage** : "facultatif" en gris apres le nom et la precision ("Parmesan, rape · facultatif"), sur la fiche, en mode cuisine et dans le texte copie.
  - **Import** : "(facultatif)" / "(optionnel)" regle le flag au lieu d'aller dans la precision.
  - **Existant** : une migration SQL convertit les precisions qui valent "facultatif" ou "optionnel" (le flag passe a vrai, la precision a null) ou qui finissent par ", facultatif" / ", optionnel" (le suffixe est retire). Idempotente, elle passe une fois en preprod puis en prod.
- **Ecarte** : un champ de precision toujours visible (editeur deux fois plus haut sur mobile) ; "facultatif" ecrit dans la precision seulement (la liste de courses ne le reconnait pas) ; un badge "Facultatif" en bout de ligne (ligne chargee sur mobile) ; garder les anciennes precisions telles quelles.

### D233 - Retours d'usage : tags dans les suggestions, proposition directe d'un repas, semaine du planning gardee, notification lue depuis la liste, ingredients a glisser - VALIDEE (2026-11-30, proprietaire au selecteur) - AMENDE D216, D230

- **Constat** : qui ne peut pas modifier une recette ne peut pas la taguer (D216 : tags dans l'editeur seulement, suggestion sans tags) ; a la generation, "Remplacer les repas non verrouilles" se recoche a chaque fois ; proposer un repas demande une confirmation avant de montrer quoi que ce soit ; le planning revient a aujourd'hui des qu'on le quitte ; une notification ne se marque lue qu'en l'ouvrant, ou toutes a la fois ; l'ordre des ingredients ne se change qu'en les ressaisissant.
- **Choix** :
  - **Tags d'une recette d'un autre** : dans "Suggerer une modification", tags globaux et tags de l'espace ou la suggestion est faite ; seules les differences partent (ajouts, retraits), gardees avec la suggestion (sans migration). L'ecran de la suggestion les montre, l'auteur accepte ou refuse le tout. A l'acceptation : sur les tags actuels, un tag supprime est ignore, un tag fusionne remplace par sa cible ; les tags d'espace sont poses dans l'espace de la suggestion, meme si l'auteur decide d'ailleurs.
  - **F-GENERER** : "Remplacer les repas non verrouilles" coche d'office.
  - **F-REPAS, "Proposer un repas"** : la proposition s'affiche au premier toucher, avec "Une autre" (celles deja vues sont ecartees, puis on recommence) et "Garder" ; rien n'est ecrit avant "Garder".
  - **Semaine du planning** : gardee sur l'appareil, par espace, 24 h apres le dernier changement de jour ; "Aujourd'hui" l'oublie, un lien vers un jour precis passe devant, un autre jour de la semaine en cours n'est pas garde.
  - **Notifications** : bouton "Marquer comme lue" sur chaque non lue.
  - **Editeur de recette** : poignee a gauche de chaque ingredient, a glisser dans son bloc ou vers un autre (au doigt sans appui long) ; Alt+Haut / Alt+Bas au clavier, avec annonce. Un changement d'ordre apparait dans les differences (suggestion, comparaison).
- **Ecarte** : tags poses directement par tout membre, ou tags d'espace directs et globaux suggeres (l'auteur garde la main) ; ecrire le repas propose au premier toucher ; semaine gardee pour la session seulement, ou sans limite (on rouvrirait sur une semaine passee) ; Accepter / Refuser dans la notification ; glisser les etapes.
- **Version** : hotfix `v2.3.2` depuis `master` [D229], sans migration. Le tag global "Long" (famille Pratique, apres "Rapide") est une donnee, creee en prod par l'admin le 2026-11-30.

### D234 - Rester connecte : coche d'office, 90 jours glissants - VALIDEE (2026-11-30, proprietaire au selecteur) - AMENDE D13

- **Constat** : on doit se reconnecter souvent. L'expiration etait bien repoussee a chaque passage, mais de 1 jour seulement sans "Rester connecte", decoche par defaut : 24 h sans ouvrir l'app et la session tombe.
- **Choix** : "Rester connecte" coche d'office sur E-CONNEXION, 90 jours repousses a chaque passage ; le decocher (appareil partage) garde 1 jour glissant. L'inscription, Discord compris, ouvre une session longue. Mot de passe temporaire : session courte, inchange [D134]. Une session deja ouverte garde sa duree jusqu'a la prochaine connexion.
- **Ecarte** : 30 jours (duree precedente) ; supprimer la case (90 jours imposes sur un appareil partage) ; session admin (30 min non glissantes, inchangee).
- **Version** : hotfix `v2.3.2`, sans migration.

### D235 - Droit d'edition sur ses recettes, donne a une personne dans un espace - VALIDEE (2026-11-30, proprietaire ; details au selecteur, etude `V2.2/8-Etude-Droit-Edition.md`) - AMENDE D57, D122

- **Constat** : une recette nee dans un espace perso puis partagee n'est modifiable que par son auteur ; les autres passent par une suggestion. La moderation donne le droit sur les recettes nees dans l'espace, mais aussi celui de moderer l'espace.
- **Choix** : dans un espace commun, un membre autorise une personne a modifier ses recettes visibles dans cet espace ("peut modifier mes recettes", depuis la fiche du membre). Retirable a tout moment ; tombe si l'un des deux quitte l'espace. Supprimer, partager et accorder le droit restent a l'auteur. Chaque modification cree une revision au nom de son editeur.
- **Ecarte** : co-editeurs recette par recette (a refaire a chaque nouvelle recette) ; un interrupteur pour tous les membres d'un espace (trop large dans un grand groupe).
- **Details** (selecteur) :
  - **Etendue** : tout ce que couvre "Modifier" (contenu, tags, base, restauration, import, photo). La photo n'est pas dans l'historique : dit quand on donne le droit. L'auteur tranche seul suggestions et partages.
  - **Auteur prevenu** : notification regroupee par recette pour toute modification par quelqu'un d'autre, moderateurs compris. La personne autorisee est prevenue, pas au retrait.
  - **Ou** : menu "..." de E-MEMBRES (la fiche du membre n'existe pas), et case non cochee quand l'auteur accepte une suggestion.
  - **Limites** : seulement depuis cet espace, tant que l'auteur a ses propres droits sur la recette (D18) ; jamais reciproque ni transmis.
- **Ecarte aussi** : sans la photo, ou contenu et tags seulement (second controle, bouton absent sans raison visible) ; fil d'activite (tout l'espace) ou aucun avis ; suggestions tranchees par la personne ; page "Mes autorisations" du profil.
- **Version** : `v2.4.0`, une migration.

### D236 - Accueil par espace : onglet activable, reglage par personne, depart propose par l'OWNER - VALIDEE (2026-11-30, proprietaire au selecteur ; details et maquette valides apres revue) - AMENDE D193, D206

- **Constat** : l'accueil (D193) est personnel et commun a tous les espaces ; D206 avait ecarte un accueil par espace (doublon, un onglet). Avec trois modules et l'envie de raccourcis propres a un espace, le proprietaire le redemande.
- **Choix** :
  - **Onglet "Accueil"** dans un espace de groupe, range et active dans E-MODULES comme un module, en premier par defaut ; actif partout, espaces existants compris. Choisir un espace ouvre donc son accueil ; l'ouverture de l'app reprend toujours le dernier ecran (D60).
  - **Reglage** de chacun, par espace, garde dans le compte. L'OWNER propose un accueil de depart depuis le sien ("Proposer a tout l'espace") ; un membre qui n'a rien change le suit, "Retablir par defaut" y revient.
  - **Accueil perso** inchange (tous les espaces).
  - **Raccourcis** : actions des modules, tags de recettes, pages de l'espace.
  - **Widgets** : les quatre existants limites a l'espace, plus Liste de courses, Idees de repas, Que cuisiner ? ; En attente pour moi fixe en tete quand il y a quelque chose (suggestions et demandes de partage que je tranche, nees dans l'espace ou venues de lui).
- **Ecarte** : sections par espace dans l'accueil perso (page longue, il faut quitter l'espace) ; onglet impose ; arrivee sur le dernier ecran de l'espace ou sur son premier module ; accueil commun regle par l'OWNER ; page de depart dans les reglages, ou deux onglets dans la feuille ; recette epinglee en raccourci.
- **Detail** : `V2.2/6-Etude-Accueil.md`. Une migration.

### D237 - Idees de repas dans la generation : regle "Idees de repas", idee placee retiree de la liste sans etre perdue - VALIDEE (2026-12-07, proprietaire au selecteur ; etude `V2.2/9-Etude-Idees.md`) - AMENDE D182

- **Constat** : un profil n'a qu'un interrupteur pour les idees ; chaque idee a un poids fixe de 1, sans regle (D182), donc une place qui depend du nombre de recettes. Une idee tiree devient un texte sans lien et peut revenir a chaque generation, alors qu'elle sert a tester un plat ou a repondre a une envie.
- **Choix** :
  - **Regle "Idees de repas"**, au meme titre qu'une regle de tag : poids, midi ou soir, frequences, delai entre deux idees ; pas de delai de recette. L'interrupteur reste general : eteint, la regle dort.
  - **Lien du repas** : un repas ecrit a partir d'une idee ("Garder ce planning", "Garder" d'un seul repas) la garde liee ; le lien suit l'echange, tombe si le texte ou la nature du repas change, s'il est retire ou remplace par la generation.
  - **Liste** : une idee liee sort de la liste, dans une section repliee "Deja planifiees" (date du repas, "Remettre dans les idees", "Transformer en recette") ; le lien tombe, elle revient seule. Seules les idees de la liste sont tirees.
- **Ecarte** : un poids a la place de l'interrupteur ; un nombre d'idees par semaine ; un delai de reproposition ; un retrait sans retour ; laisser tel quel ; sortir de la liste une fois le repas passe.
- **Detail** : `V2.2/9-Etude-Idees.md`. Une migration.

### D238 - Module films et series : suivi a la personne, listes a l'espace, TMDB en cache jetable - VALIDEE (2026-12-29, proprietaire au selecteur ; etude `V2.2/10-Etude-Films-Series.md`)

- **Constat** : TV Time, qui servait au suivi du proprietaire, a ferme sans qu'il ait un export. Il veut un suivi individuel et des listes communes, sans dependre d'un service externe pour garder son historique. TMDB interdit un cache de plus de 6 mois et impose une purge si l'acces prend fin.
- **Choix** :
  - **Un module de Forest Manager**, pas une seconde app : l'espace perso porte l'individuel, les groupes le commun. Le suivi appartient a la personne et survit au depart, a l'exclusion et a la suppression d'un groupe.
  - **Source** : TMDB pour l'affichage (cache jetable) ; suivi et fiche d'identite des titres (nom, annee, identifiants, tires de Wikidata et TVmaze) gardes chez nous.
  - **"Vu ensemble"** : marque l'episode pour les presents choisis, pas pour tout le groupe ; "Je n'y etais pas" annule ; chacun peut refuser.
  - **Acces** : beta privee, invisible au catalogue ; puis l'espace perso des membres d'un groupe equipe recoit le module, eteint, et le garde s'ils quittent le groupe.
  - **Decoupage** : suivi personnel en `v2.5.0`, groupe en `v2.6.0`.
- **Ecarte** : seconde app reliee ; sources libres seules (ni plateformes ni affiches de films) ; TheTVDB (meme editeur que TV Time) ; tout livrer ensemble ; le groupe d'abord.
- **Detail** : `V2.2/10-Etude-Films-Series.md`.

### D239 - Audit UX complet a l'ouverture de tout lot qui ajoute un module - VALIDEE (2026-12-29, demande du proprietaire, rythme au selecteur)

- **Constat** : chaque module charge l'interface. La barre d'onglets mobile d'un groupe complet est deja pleine (Accueil, Recettes, Planning, Courses) : un cinquieme module tombe dans "Plus" (D131).
- **Choix** : audit de toute l'app, mobile d'abord (375 px, une main), avant la maquette du nouveau module ; le premier a l'ouverture de `v2.5.0`. Constats classes (bloquant, genant, detail), corrections choisies au selecteur, bloquants corriges avant le module.
- **Ecarte** : audit apres le module (sa place dans la navigation serait a refaire) ; audit a date fixe, sans lien avec les lots.

### D240 - La barre du bas pour les modules, le nom de l'espace pour l'espace - VALIDEE (2026-12-29, selecteur)

- **Constat** : audit UX [D239]. Un cinquieme module tombe dans "Plus" ; la barre du planning deborde sur deux lignes.
- **Consigne du proprietaire** : pas de labyrinthe de menus, rester logique, simple et sobre.
- **Choix** :
  - **Une regle** : la barre d'onglets ne contient que des modules (5 au plus) ; toucher le nom de l'espace ouvre une seule feuille, avec Membres, Activite et Reglages de l'espace courant, puis les autres espaces. Aucun sous-menu dans cette feuille.
  - "Plus" ne revient qu'a partir de six modules, et ne contient que des modules. L'espace perso suit la meme regle : son onglet Reglages passe dans la feuille.
  - Planning : Idees et Courses restent visibles ; Profils et Reglages passent dans un menu "...".
  - Tablette (768 a 1023 px, constat C4, selecteur du 2026-12-29) : la barre d'onglets et le nom de l'espace restent jusqu'a 1024 px, ou la barre du module prend le relais. Ecarte : barre laterale des 768 px (largeur prise au contenu).
  - Meme passe : constats B1, G2 a G5 et D1 a D4 de l'audit, puis C1 a C3 de son complement : aucune action ne part en differe apres une coupure, "Pas disponible hors ligne" sur les pages sans copie, lien "Aller au contenu" au clavier.
- **Remplace** : la limite de 4 onglets et le contenu de "Plus" (D131), l'onglet Reglages de l'espace perso et les quatre boutons du planning (D209).
- **Ecarte** : onglets choisis par chacun (un reglage de plus) ; barre inchangee (suivi quotidien a deux gestes). Titre de l'editeur et cartes d'idees (D5, D6 de l'audit) : non retenus.
- **Detail** : `V2.2/11-Audit-UX.md`.

### D241 - Films et series : ecrans du suivi personnel - VALIDEE (2026-12-31, proprietaire au selecteur ; maquette `V2.2/12-Maquette-Films-Series.html`)

- **Constat** : l'etude [D238] prevoyait une page, une fiche et une recherche, sans endroit pour les titres termines ou arretes ; "Films et series" est trop long pour un onglet.
- **Choix du proprietaire** : onglet "Series" (titre de page complet) ; une page "Ma liste", filtree par etat ; resume et image d'un episode non vu masques, son titre reste lisible.
- **Relecture UX, demandee par le proprietaire comme condition de sa validation** :
  - "Ou en es-tu ?" : toucher le dernier episode vu suffit, "Annuler" rattrape une erreur.
  - Fiche : une action principale ("Marquer S02E05 vu") ; toucher un episode le deplie ("Afficher", "Vu jusqu'ici"), sans menu par ligne.
  - "A suivre" : cinq series au plus, puis "Tout voir". D'abord les series a jour qui ont un nouvel episode ("Nouveau", 30 jours au plus), puis la derniere regardee : une serie qui reprend ne passe pas inapercue.
  - L'ordre ne change qu'a l'ouverture suivante de la page ; la case d'une ligne est bloquee un court instant apres un appui (pas de double cochage).
  - La plateforme est ecrite sur les lignes "A suivre" et sous les affiches "A voir" ; le titre de l'episode se lit sur la fiche.
  - "Ma liste" : quatre etats (A voir, En cours, Vus, Arretees), puis films ou series ; une serie a jour reste dans "En cours".
- **Ecarte** : onglets "A suivre" (nom de la premiere section) et "Ecran" ; sections repliees sur la page (elle s'allonge) ; masquer aussi le titre des episodes.
