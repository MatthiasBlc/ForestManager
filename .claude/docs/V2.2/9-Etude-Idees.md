# Etude - Idees de repas dans la generation [D237]

Faite le 2026-12-07 pour `v2.4.0`, a la demande du proprietaire. Choix au selecteur le meme jour (tous recommandes, sauf "retiree de la liste", choix du proprietaire). Rien n'est code.

## Constat

- Un profil n'a qu'un interrupteur, "Proposer aussi les idees de repas" (actif d'office, D183). Chaque idee entre au tirage avec un poids fixe de 1 ; aucune regle ne s'y applique (D182). Sa place depend donc du nombre de recettes : 3 idees parmi 60 recettes, environ 5 % des cases ; parmi 10 recettes, environ 23 %.
- Une idee tiree devient un repas en texte (nom et commentaire), sans lien vers l'idee. Elle reste dans la liste et peut revenir a chaque generation ; dans une meme generation, elle n'est proposee qu'une fois.
- Une idee ne se place que par la generation ("Garder ce planning") ou par la proposition d'un seul repas ("Garder", D233) ; ailleurs, le texte libre est une saisie.
- Le but d'une idee (proprietaire) : tester une recette ou un plat, ou repondre a une envie ("je mangerais bien ca dans les prochaines semaines"). Une fois planifiee, elle a servi ; mais elle ne doit pas se perdre.

## Choix du proprietaire (selecteur)

| Sujet       | Choix                                                                                             |
| ----------- | ------------------------------------------------------------------------------------------------- |
| Reglage     | Une regle "Idees de repas", au meme titre qu'une regle de tag ; l'interrupteur reste general      |
| Idee placee | Retiree de la liste, mais pas perdue : section repliee "Deja planifiees"                          |
| Retour      | Le repas garde le lien vers l'idee ; repas retire ou remplace, l'idee revient seule dans la liste |
| Moment      | A l'enregistrement ("Garder ce planning", ou "Garder" pour un seul repas)                         |

Ecartes : un poids a la place de l'interrupteur (ni frequence ni midi/soir) ; un nombre d'idees par semaine (un moteur a part des regles) ; un delai de reproposition (l'idee placee sort du tirage) ; retirer sans retour, ou laisser tout tel quel ; sortir de la liste seulement une fois le repas passe.

## Regles

1. **Regle "Idees de repas"** : une regle cible un tag, une recette ou les idees de repas. Elle a les reglages d'une regle de tag : poids (paliers ou mode avance, D184), midi ou soir, frequence minimale et maximale (par semaine ou par periode), delai entre deux idees. Pas de delai de recette : une idee placee sort du tirage. Elle compte les repas lies a une idee deja places autour de la periode (semaines a cheval, delais).
2. **Sans regle**, rien ne change : chaque idee a le poids 1. Une case epinglee a un tag ne recoit jamais d'idee. Le rattrapage des minimums vaut aussi pour la regle "Idees de repas".
3. **Interrupteur** : "Proposer aussi les idees de repas" reste le reglage general. Eteint, la regle "Idees de repas" n'est plus proposee a l'ajout ; une regle existante dort, affichee "Idees desactivees" (comme une regle de tag supprime, D184).
4. **Lien du repas** : un repas ecrit a partir d'une idee ("Garder ce planning", "Garder" d'un seul repas) garde le lien vers elle. Le lien suit le repas a l'echange (D184) et survit aux changements de commentaire, de portions et de verrou. Il tombe quand le texte change, quand le repas change de nature (recette, "Pas de repas") ou est retire, et quand la generation remplace le repas.
5. **Liste des idees** : une idee liee a au moins un repas sort de la liste et passe dans une section repliee "Deja planifiees", avec la date de son repas (le plus tardif s'il y en a plusieurs). Le lien tombe, elle revient seule dans la liste.
6. **"Deja planifiees"** : "Remettre dans les idees" detache le repas (il reste au planning, en texte) ; "Transformer en recette" comme ailleurs (D182). Remettre : tout membre, comme ajouter une idee. Modifier et supprimer : comme dans la liste.
7. **Tirage** : seules les idees de la liste sont candidates, plus celles liees a un repas que cette generation remplace (regenerer ne les perd pas). "Proposer un autre repas" ecarte toujours l'idee du repas actuel.
8. **Accueil** : le widget "Idees de repas" (D236) montre la liste seulement, sans les deja planifiees.
9. **Temps reel** : un repas ecrit, echange ou retire relit aussi la liste des idees.

## Donnees

- `MealSlot.ideaId` (facultatif, vers `MealIdea`, `SET NULL` ; jamais sur un repas recette ou "Pas de repas") : le lien du repas. "Deja planifiee" se deduit du lien, sans etat sur l'idee.
- `MealGenerationRule.ideas` (booleen) : la cible "Idees de repas" ; la contrainte de cible devient "exactement un : tag, recette ou idees". Frequences et delai entre deux : regles de tag et regle "Idees de repas".
- Une migration ; rien a reprendre (les repas deja ecrits n'ont pas de lien, les idees restent dans la liste).

## Realisation (TDD)

1. **API** : migration ; schemas partages (cible `IDEAS`, `putMeal` texte avec `ideaId`, idee avec `plannedOn`) ; domaine (regle "Idees de repas", repas lies comptes autour de la periode) ; lien ecrit par "Garder ce planning" et par `putMeal`, garde ou tombe selon la regle 4, suivi a l'echange ; liste et route "Remettre" ; tirage (regle 7) ; widget ; temps reel.
   Choix techniques (2026-12-07) :
   - **Domaine** (`domain/generate.ts`) : un pseudo-tag interne `IDEAS_TAG` (pas un UUID). L'adaptateur (`generation.ts`) donne ce tag a la regle "Idees de repas" (`tagId`) et aux idees du tirage, ainsi qu'aux repas lies a une idee (`ExistingMeal.ideaId`, `PlacedMeal.ideaId` : ceux d'autour de la periode entrent aussi dans `context`). Toute la machinerie des regles de tag (poids, frequences, rattrapage, delai de tag, midi ou soir) sert telle quelle. Retirer le `return 1` de `weightOf` pour les idees ; le delai de recette continue de les ignorer ; un repas lie garde (verrou, deja rempli) devient un placement `IDEA`. Interrupteur eteint : l'adaptateur ne passe ni idees ni regle "Idees de repas".
   - **Schemas partages** : cible `{ kind: "IDEAS" }` dans `ruleTargetBodySchema` et `ruleSchema` ; frequences et delai entre deux permis pour `TAG` et `IDEAS`, delai de recette pour `TAG` seulement. Raisons et avertissements : `tag`/`tags` (`namedTagSchema`) deviennent `subject`/`subjects`, union `{ kind: "TAG", id, name } | { kind: "IDEAS" }` (`PIN` garde `tag`) ; le web nomme le sujet (`format.ts`).
   - **Lien** : `putMeal` texte accepte `ideaId` (idee vivante de l'espace, sinon erreur centralisee) ; sans `ideaId`, le lien existant est garde si le texte ne change pas. `applyGeneration` ecrit `ideaId` ; `swapMeals` le recopie ; un remplacement le remet a null.
   - **Liste** : `MealIdea.plannedOn` (date du repas lie le plus tardif, ou null). Route "Remettre" : `POST .../ideas/:id/restore` (detache les repas lies), tout membre.

2. **Web** : feuille de regle (cible "Idees de repas", reglages d'une regle de tag sans delai de recette), ligne de la regle et etat endormi, rapport (minimum non atteint) ; page Idees (section "Deja planifiees", "Remettre dans les idees") ; "Garder" d'un seul repas envoie l'idee.
3. **E2E, revue dans Chrome, docs** : parcours (regle, idee placee qui sort de la liste, repas retire qui la fait revenir, "Remettre"), Parcours, Permissions, Plan de tests.
