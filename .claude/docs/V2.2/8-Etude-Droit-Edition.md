# Etude - Droit d'edition donne a une personne [D235]

Faite le 2026-11-30 pour `v2.4.0`. Principe valide le meme jour ; details tranches au selecteur (tous recommandes). Rien n'est code.

## Constat

- Une recette nee dans un espace perso puis partagee n'est modifiable que par son auteur [D57, D122] ; les autres suggerent. Les moderateurs n'editent que les recettes nees dans leur espace.
- Tout passe par `rightsOf().edit` (`service.ts`) : contenu, tags, base, restauration, import dans une recette, photo, "marquer vu" d'une adaptation. Trancher suggestions et partages passe par `decision()`, a part.
- La photo est hors revisions [D167] : une photo remplacee est perdue.
- Personne n'est prevenu d'une modification, meme par un moderateur. Les notifications savent deja se regrouper (`groupKey`).
- La "fiche du membre" citee par D235 n'existe pas : E-MEMBRES n'a qu'un menu "...", reserve aux moderateurs et a l'OWNER.

## Choix du proprietaire (selecteur)

| Sujet       | Choix                                                                                              |
| ----------- | -------------------------------------------------------------------------------------------------- |
| Etendue     | Tout ce que couvre "Modifier", photo comprise (comme un moderateur sur les recettes de son espace) |
| Auteur      | Notification regroupee par recette, pour toute modification par quelqu'un d'autre                  |
| Suggestions | L'auteur seul les tranche                                                                          |
| Ou          | E-MEMBRES, et case non cochee quand on accepte une suggestion                                      |

## Regles

1. **Portee** : mes recettes (dont je suis l'auteur), visibles dans cet espace commun, ouvertes depuis cet espace. Ouvertes depuis un autre espace commun sans ce droit, la personne suggere. La modification vaut partout ou la recette est partagee : dit quand on donne le droit, et rappele en tete de l'editeur a qui n'est pas l'auteur (moderateurs compris) quand la recette est visible ailleurs, sans nommer les espaces.
2. **Conditions, verifiees a chaque acces** : les deux sont membres actifs de cet espace, la recette y est visible, et l'auteur a encore ses propres droits dessus (membre de l'espace d'origine, D18 : sinon les moderateurs reprennent). Le droit donne ne depasse jamais celui de l'auteur.
3. **Jamais** : supprimer, partager, retirer d'un espace, trancher suggestions et demandes de partage, transmettre le droit. Recette masquee : invisible pour elle [D178].
4. **Tags** : globaux et tags de cet espace, comme tout editeur [D216].
5. **Donner** : E-MEMBRES, menu "..." de chaque autre membre, quel que soit mon role et le sien ("Laisser modifier mes recettes") ; une feuille dit l'etendue (toutes tes recettes ici, presentes et a venir ; partout ou elles sont partagees ; photo comprise et sans retour en arriere) et demande confirmation.
6. **Voir** : sous le nom, "Peut modifier tes recettes" et "Tu peux modifier ses recettes". Le droit n'est pas reciproque. Les autres membres ne le voient pas.
7. **Retirer** : meme menu ("Ne plus laisser modifier mes recettes"), immediat, avec Annuler dans le toast. Enregistrer apres un retrait est refuse (`SPACE_002`) ; le brouillon reste sur l'appareil [D68].
8. **A l'acceptation d'une suggestion** : case "Laisser Camille modifier mes recettes dans Le Nid sans demander", non cochee, au-dessus des boutons d'E-SUGGESTION (accepter reste un toucher). Seulement si c'est l'auteur qui tranche, dans un espace de groupe, le suggereur encore membre et sans le droit. Sans effet sur un refus.
9. **Suggestions en attente** de la personne : restent, l'auteur les tranche.
10. **Fin** : depart ou exclusion de l'un des deux, suppression de l'espace ou du compte. Revenir ne rend pas le droit.
11. **Notifications** (categorie "Suggestions et partages", reglable) :
    - a l'auteur, "Camille a modifie Curry de pois chiches" (ou "a change la photo de"), une par recette tant qu'elle est non lue ; ouvre l'historique, la recette pour une photo. Contenu, tags, restauration et import ; pas une suggestion que l'auteur vient d'accepter. Le lien ouvre la recette dans l'espace ou elle a ete modifiee. Pas d'avis si l'auteur n'est plus membre de cet espace (recette reprise par les moderateurs, D18).
    - a la personne, "Matthias te laisse modifier ses recettes dans Le Nid" ; rien au retrait.
12. **Hors ligne** : donner et retirer desactives avec la raison [D106].

## Technique

- **Migration** : table `RecipeEditGrant` (`id`, `spaceId`, `authorId`, `editorId`, `createdAt`), unique (espace, auteur, personne), suppression en cascade, hard delete. Sans donnee a convertir.
- **Droit** : `rightsOf` ajoute un cas `edit: true` seul (le reste inchange), une requete de plus seulement quand les deux premiers cas echouent. `findEditable` et tout ce qui en depend suivent.
- **API** (module Recettes, avant les routes `:recipeId`) : `GET /spaces/:id/recipes/editors` (`granted`, `grantedBy` : identifiants), `PUT` et `DELETE /spaces/:id/recipes/editors/:userId` (idempotents ; soi-meme, non membre, espace perso refuses). Accepter une suggestion : `trustProposer` facultatif, meme transaction.
- **Nettoyage** : `onMemberLeft` du module (couvre exclusion et suppression de compte).
- **Socle** [D40] : E-MEMBRES ne connait pas les Recettes ; point d'extension au registre web (`memberActions` : ligne sous le nom, entrees de menu, feuille).
- **Notifications** : types `recipes.recipe.edited` (`groupKey` par recette) et `recipes.editors.granted`, emises dans `updateRecipe`, `restoreRevision`, l'import et `photos.ts`.
- **Temps reel** : l'ecriture d'un droit relit la recette ouverte (prefixe Recettes de l'espace, D188).

## Decoupage (TDD)

1. Shared, migration, droit (`rightsOf`), matrice de permissions (dont : autre espace, auteur parti, recette masquee, droit retire).
2. Routes `editors`, nettoyage, `trustProposer`.
3. Notifications.
4. Web : E-MEMBRES, E-SUGGESTION, rappel de l'editeur.
5. E2E a deux comptes (donner, modifier, etre prevenu, retirer), docs (CDC, Permissions, Parcours, Plan-Tests).

Ordre dans le lot : independant de l'accueil [D236]. A faire en premier : plus court, et sa notification ne change rien a l'accueil.

Pas de maquette : composants existants (menu, feuille, case, bandeau) ; revue dans Chrome a la fin du web.
