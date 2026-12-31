# Parcours utilisateurs - Rework V2 (roadmap B3)

Statut : voir le journal des decisions. Ce document a introduit D60 a D69 (section "Decisions").

Conventions :

- **Mobile first** : chaque parcours est decrit au telephone (375px). Les differences a partir de 768px / 1024px sont notees "Desktop".
- **Ecrans** : identifiants stables, repris par les maquettes (B5). `E-...` = ecran plein, `F-...` = feuille (Sheet : feuille du bas sur mobile, dialogue centre en desktop). La liste complete est en fin de document.
- **Composants** : noms du design system (Button, Field, Sheet, ActionMenu, Toast, CommandPalette, SpaceRail, ModuleNav, TabBar, TopBar, AppShell, RecipeCard, RecipeBlock, IngredientRow, MealSlot, PullToRefresh, EmptyState, Stepper, Chip, Badge, Switch, SegmentedControl, Avatar).
- **Navigation** (D240) : TabBar / ModuleNav pour les modules ; Membres, Activite et Reglages s'ouvrent par le nom de l'espace (F-ESPACES) sur telephone et tablette, par ModuleNav a partir de 1024px.
- **Etats communs** a tous les ecrans de liste : chargement (squelettes de cartes, pas de spinner plein ecran), vide (EmptyState avec l'action pour commencer), erreur (message + "Reessayer"), hors ligne (bandeau, D68 ; "Pas disponible hors ligne" si rien n'est garde sur l'appareil, D240). Ils ne sont repetes que lorsqu'ils ont un contenu propre au parcours.

---

## P01 - Premiere visite et inscription

- **Declencheur** : visiteur non connecte ouvre l'app (lien, ecran d'accueil du telephone).
- **Ecrans** : E-ACCUEIL-PUBLIC -> E-INSCRIPTION -> (E-VERIF-EMAIL si SMTP) -> E-BIENVENUE -> E-RECETTES de l'espace perso.
- **Etapes** :
  1. E-ACCUEIL-PUBLIC : nom, phrase de presentation, Button primary "Creer un compte", Button "Se connecter".
  2. E-INSCRIPTION : Field email, Field nom d'utilisateur, Field mot de passe (aide : regles) ; session longue (D234). Erreurs sous le champ (email deja utilise, nom pris).
  3. **Avec SMTP** (D21) : E-VERIF-EMAIL "Un lien t'a ete envoye a ...", Button "Renvoyer le lien" (desactive 60 s). Le lien ouvre l'app connectee, Toast "Adresse confirmee". En attendant la confirmation, l'app est utilisable (bandeau discret "Confirme ton adresse"), seules les invitations par email sont bloquees.
  4. **Sans SMTP** (D21) : pas d'ecran de verification, connexion immediate.
  5. E-BIENVENUE (D61) : 3 choix, tous passables : "Creer un espace" (F-CREER-ESPACE), "J'ai un lien d'invitation" (Field lien), "Ajouter ma premiere recette" (F-AJOUT-RECETTE). Lien "Plus tard".
  6. Arrivee sur l'espace perso (D02), module Recettes, EmptyState "Pas encore de recette".
- **Connexion / mot de passe** : E-CONNEXION (email ou nom, mot de passe, "Rester connecte" coche d'office, D234). "Mot de passe oublie" visible seulement avec SMTP : E-MDP-OUBLIE -> email -> E-MDP-NOUVEAU. Sans SMTP : texte "Demande a l'administrateur de reinitialiser ton mot de passe".
- **Avec Discord** (D202, D210, si configure) : "Continuer avec Discord" sous E-CONNEXION et E-INSCRIPTION (separateur "ou", suit "Rester connecte" et le lien d'invitation). Compte Discord deja relie : connexion directe. Sinon E-INSCRIPTION-DISCORD : nom propose depuis Discord (modifiable), email verifie par Discord repris (badge "Verifiee"), lien "Connecte-toi avec ton mot de passe, puis relie Discord depuis ton profil" (jamais de liaison par email) ; le compte n'a pas de mot de passe, photo Discord reprise. E-PROFIL : encart "Ajoute un mot de passe de secours" et notification tant qu'il n'y en a pas ; ligne "Compte Discord" (Relier, Delier refuse sans mot de passe) ; changement d'email apres un mot de passe ; suppression du compte en tapant son nom.
- **Composants** : Field, Button, Switch, Toast, EmptyState.
- **Notifications** : avec SMTP, rappel "Confirme ton adresse e-mail" (ouvre le compte, Button "Renvoyer le lien"), retire une fois l'adresse confirmee ; de meme apres un changement d'adresse (D90).
- **Decisions** : D02, D13, D21, D34 (textes traduisibles), D61, D90, D202, D210.

## P02 - Creer un espace groupe et inviter par lien

- **Declencheur** : bouton "+" du SpaceRail, ou E-BIENVENUE.
- **Ecrans** : F-CREER-ESPACE -> E-ACCUEIL-ESPACE (nouvel espace) -> F-INVITER.
- **Etapes** :
  1. F-CREER-ESPACE : Field nom, Field description (optionnel), choix de teinte (5 pastilles de la teinte de l'ambiance, D32), photo (optionnel). Button primary "Creer l'espace". Le createur devient OWNER (D06). Seuls l'Accueil et le module Recettes sont actifs (D33, D236).
  2. Arrivee dans l'espace, sur son accueil (P20) : SpaceRail montre la nouvelle icone active, l'interface prend la teinte. Raccourcis "Inviter" (tant qu'on est seul) et "Nouvelle recette".
  3. F-INVITER (D07), deux onglets SegmentedControl :
     - **Lien** : duree (SegmentedControl 1 jour / 7 jours / 30 jours), nombre d'usages (Stepper, illimite possible), Button "Creer le lien" puis "Copier le lien" (Toast "Lien copie"). Liste des liens actifs avec usages restants et ActionMenu "Revoquer".
     - **Nom d'utilisateur** : Field nom exact (pas d'autocompletion globale), Button "Inviter". Message neutre "Si ce compte existe, il recevra l'invitation" dans tous les cas (D150).
  4. Desktop : F-INVITER aussi accessible depuis E-MEMBRES.
- **Notifications** : invitation par nom -> la personne invitee recoit une notification "X t'invite dans Famille".
- **Decisions** : D06, D07, D32, D33.

## P03 - Rejoindre un espace via un lien

- **Declencheur** : ouverture d'un lien `/i/<code>`.
- **Ecrans** : E-REJOINDRE -> (E-INSCRIPTION ou E-CONNEXION si non connecte) -> E-REJOINDRE -> E-ACCUEIL-ESPACE.
- **Etapes** :
  1. E-REJOINDRE (D62) : avatar et nom de l'espace, nombre de membres, nom de qui a cree le lien. Button primary "Rejoindre Famille".
  2. Non connecte : "Creer un compte pour rejoindre" / "Se connecter" ; apres inscription ou connexion, retour automatique sur E-REJOINDRE (le code est conserve), un clic de confirmation reste necessaire.
  3. Lien expire, revoque ou epuise : E-REJOINDRE affiche "Ce lien n'est plus valable. Demande un nouveau lien a un membre de l'espace." Pas d'information sur l'espace.
  4. Deja membre : redirection vers l'espace, Toast "Tu fais deja partie de Famille".
- **Invitation par nom** : la notification ouvre F-INVITATION (Accepter / Refuser).
- **Notifications** : les moderateurs et l'OWNER recoivent "Y a rejoint Famille" ; activite de l'espace.
- **Decisions** : D07, D62.

## P04 - Creer une recette (saisie, import URL, import texte)

- **Declencheur** : Button "Nouvelle recette" (E-RECETTES), CommandPalette "Nouvelle recette", E-BIENVENUE.
- **Ecrans** : F-AJOUT-RECETTE -> (F-IMPORT-URL | F-IMPORT-TEXTE) -> E-RECETTE-EDITION -> E-RECETTE ; ou F-AJOUT-RECETTE -> F-IMPORT-EXPORT -> E-RECETTES.
- **Etapes** :
  1. F-AJOUT-RECETTE (D63) : "Saisir", "Un lien", "Un texte colle", "Importer un export" (D225). La recette sera creee dans l'espace courant (rappel en tete : "Dans Famille").
  2. F-IMPORT-URL : Field lien, Button "Importer". Chargement : "Lecture de la recette...". Echec : "Cette page ne contient pas de recette lisible. Essaie Coller un texte." (bascule proposee).
  3. F-IMPORT-TEXTE (D28) : Field multiline, Button "Analyser". Le texte est decoupe en titre, ingredients, etapes.
  4. E-RECETTE-EDITION, pre-rempli si import : titre, photo, rendement (Stepper + unite : "pers." par defaut, ml, pieces), temps (preparation, cuisson, repos), blocs (RecipeBlock en edition) : ingredients (quantite, unite, ingredient avec autocompletion ; un ingredient inconnu est cree a la volee, D09), etapes (reordonnables), tags de l'espace (Chip, creation libre, D08/D19), tags globaux. Les champs issus d'un import et douteux sont signales "A verifier" (Badge warning).
  5. Button primary "Enregistrer" -> E-RECETTE, Toast "Recette enregistree". Revision 1 creee (D05).
  6. Quitter avec des modifications : F-CONFIRMER "Abandonner les modifications ?".
  7. F-IMPORT-EXPORT (D225) : Button "Choisir le fichier" (archive .zip de P12 ou son `recettes.json`), lu sur l'appareil. Fichier refuse : "Ce fichier n'est pas un export de recettes Forest Manager." ; export Markdown : "refais un export au format JSON". Puis "Recettes a importer" : cases comme F-MES-RECETTES, toutes cochees sauf les titres deja dans l'espace ("Deja dans l'espace"), compteur "2 choisies", 200 max, Button "Importer 2 recettes" ; tout ou rien. Toast "2 recettes importees dans Famille", puis photos de l'archive recette par recette, Toast "1 photo non reprise" si besoin. Pas d'editeur : les recettes sont enregistrees telles quelles.
- **Etats** : brouillon conserve localement si l'app se ferme (pas de perte de saisie) ; hors ligne : Enregistrer desactive avec "Reviens en ligne pour enregistrer" (D68).
- **Notifications** : activite de l'espace "X a ajoute Gratin de pates". Notification regroupee "X et 2 autres ont ajoute des recettes dans Famille" seulement pour qui active la categorie "Nouvelles recettes" (coupee par defaut).
- **Decisions** : D05, D08, D09, D19, D28, D63, D225.

## P05 - Recette composee

- **Declencheur** : dans E-RECETTE-EDITION, Button "Ajouter un bloc".
- **Ecrans** : E-RECETTE-EDITION -> F-AJOUT-BLOC -> F-LIER-RECETTE -> E-RECETTE-EDITION.
- **Etapes** :
  1. F-AJOUT-BLOC : "Bloc local" (titre, ingredients, etapes) ou "Lier une recette".
  2. F-LIER-RECETTE : recherche parmi les recettes visibles dans l'espace courant (les recettes "Base" d'abord, D24) ; choix de la quantite dans le rendement de la sous-recette (Stepper + unite : "150 ml" si la sauce rend 300 ml). Une recette qui creerait une boucle ou depasserait 3 niveaux est grisee avec la raison.
  3. Retour dans l'edition : le bloc lie apparait (RecipeBlock linked, couleur second), repliable, non modifiable ici (lien "Ouvrir la sauce").
  4. Dans E-RECETTE : le bloc lie se deplie, quantites mises a l'echelle des portions (Stepper du rendement).
  5. Option "Extraire en recette" sur un bloc local (ActionMenu) : cree une recette Base a partir du bloc et remplace le bloc par un lien.
- **Partage** : partager la recette composee partage ses sous-recettes (D26), voir P06.
- **Decisions** : D24, D26.

## P06 - Partager ou adapter une recette

- **Declencheur** : ActionMenu d'une RecipeCard (appui long ou "...") ou d'E-RECETTE : "Partager dans un espace", "Adapter pour un espace".
- **Partager** (D03, D26) :
  1. F-PARTAGER (D65) : liste des espaces dont on est membre, avec case cochee pour ceux ou la recette est deja visible (l'espace d'origine est coche et grise). Cocher = partager, decocher = retirer le partage.
  2. Si la recette a des sous-recettes : encart "Seront aussi partagees : Sauce teriyaki".
  3. Button "Enregistrer" -> Toast "Partagee dans TOM".
- **Adapter** (D17) :
  1. F-ADAPTER : choix de l'espace cible (un seul), Field titre pre-rempli ("Gratin de pates - version Colloc" modifiable). Button "Adapter".
  2. E-RECETTE-EDITION de l'adaptation, deja remplie ; Enregistrer cree une recette de l'espace cible liee a l'original.
  3. Plus tard, quand l'original change : Badge warning "Original modifie" sur la RecipeCard et un bandeau dans E-RECETTE avec "Comparer avec l'original" -> E-COMPARER-ORIGINAL (deux colonnes sur desktop, onglets Original / Adaptation sur mobile, differences surlignees). Button "Marquer comme vu" fait disparaitre le badge.
- **Depuis l'espace de groupe** (D203, D208) : E-RECETTES, "Ajouter une recette" -> F-AJOUT-RECETTE : "Depuis mes recettes" (en tete) ou "Creer" (Saisir / Un lien / Un texte colle / Importer un export). F-MES-RECETTES : mes recettes pas encore visibles dans l'espace, recherche et tags, cases, compteur "2 choisies", 50 max ; "Ajouter" confirme seulement si des sous-recettes suivent ; tout ou rien ; Toast "2 recettes ajoutees a Coloc".
- **Notifications** : partage -> activite de l'espace cible "X a partage Gratin de pates" (un lot : "X a ajoute 12 recettes"). Adaptation -> l'auteur de l'original recoit "Ta recette a ete adaptee dans Colloc" (sans le contenu si l'auteur n'est pas membre de Colloc).
- **Decisions** : D03, D17, D26, D65, D203, D208.

## P07 - Suggerer une modification, puis accepter ou refuser

- **Declencheur** : membre non auteur, ActionMenu d'E-RECETTE "Suggerer une modification".
- **Ecrans** : E-SUGGESTION-EDITION -> E-RECETTE ; cote auteur : notification -> E-SUGGESTION -> E-RECETTE.
- **Etapes (suggereur)** :
  1. E-SUGGESTION-EDITION (D64) : meme editeur que E-RECETTE-EDITION, bandeau "Tu proposes une modification a Matthias", Field "Message (optionnel)", tags globaux et de l'espace (D233). Button "Envoyer la suggestion". Toast "Suggestion envoyee".
  2. La suggestion est listee sur E-RECETTE (onglet ou section "Suggestions", Badge "1 en attente").
- **Etapes (decideur : l'auteur, ou un moderateur si l'auteur n'est plus membre, D04/D18)** :
  1. Notification "Lea propose une modification de Gratin de pates" -> E-SUGGESTION : message, differences bloc par bloc (ajouts, retraits, quantites modifiees surlignees), tags ajoutes et retires (D233).
  2. Button primary "Accepter" -> nouvelle revision (D05), Toast "Recette mise a jour" ; au-dessus, la case non cochee "Laisser Lea modifier mes recettes dans Famille sans demander" (P19, D235). Button "Refuser" -> F-CONFIRMER avec Field motif optionnel ; rien n'est cree.
  3. Si la recette a change depuis (base de revision depassee) : bandeau "La recette a ete modifiee depuis cette suggestion" ; accepter reste possible, les differences sont recalculees sur la version actuelle.
- **Apres refus** : le suggereur recoit "Ta suggestion a ete refusee" avec le motif et un Button "En faire mon adaptation" (D04, D17).
- **Historique** : E-HISTORIQUE (ActionMenu "Historique") liste les revisions ; l'auteur peut restaurer (cree une nouvelle revision).
- **Decisions** : D04, D05, D17, D18, D64.

## P08 - Un auteur quitte l'espace

- **Declencheur** : E-REGLAGES-ESPACE "Quitter l'espace" (ou exclusion par un moderateur, E-MEMBRES).
- **Etapes** :
  1. F-QUITTER : "Tes recettes creees dans Famille y restent ; les moderateurs pourront les modifier. Pour chacune de tes recettes partagees depuis ton espace perso, choisis : la laisser dans Famille ou retirer le partage." Rien n'est retire d'office (D84). OWNER : impossible sans transfert -> F-TRANSFERER (choix d'un membre) ou suppression de l'espace (P13).
  2. Apres depart : sur ses recettes restees, l'auteur s'affiche "ancien membre" (Avatar neutre). Les suggestions en attente passent aux moderateurs.
- **Notifications** : moderateurs : "X a quitte Famille. 2 suggestions en attente sur ses recettes." ; activite de l'espace.
- **Decisions** : D06, D18, D84.

## P09 - Demander l'acces a un module et l'activer

- **Declencheur** : OWNER, E-REGLAGES-ESPACE > "Modules", ou carte "Decouvrir les modules" sur l'EmptyState du rail de modules.
- **Ecrans** : E-MODULES -> F-DEMANDE-MODULE ; cote admin : E-ADMIN-DEMANDES ; retour : notification -> E-MODULES.
- **Etapes** :
  1. E-MODULES : catalogue des modules, chacun avec Badge de statut (Disponible, Beta, Bientot) et etat pour cet espace : "Actif", "Accorde, desactive" (Switch), "Demande en cours", "Demander l'acces". Les membres non OWNER voient la liste en lecture seule.
  2. F-DEMANDE-MODULE : Field message optionnel ("Pour planifier nos repas de la semaine"), Button "Envoyer la demande". Toast "Demande envoyee".
  3. Admin (E-ADMIN-DEMANDES) : file des demandes (espace, demandeur, module, message, date), Button "Accorder" / "Refuser" avec motif.
  4. Accorde : l'OWNER recoit "Le module Planning est disponible pour Famille" ; la notification ouvre E-MODULES, qui porte le Switch "Activer" (pas de bouton dans une notification). Le Switch active le module : il apparait dans ModuleNav / TabBar de tous les membres.
  5. Refuse : notification avec le motif ; une nouvelle demande reste possible.
- **Notifications** : admin : pas de notification (compte isole), la demande se voit dans "A traiter" du tableau de bord et au compteur de "Demandes" de l'AdminNav, relu chaque minute (D190) ; OWNER (accorde / refuse) ; membres (activite "Le planning est active").
- **Decisions** : D10, D33, D40.

## P10 - Planning : remplir une semaine, generer, verrouiller, echanger

- **Declencheur** : TabBar / ModuleNav "Planning" (module accorde et actif).
- **Ecrans** : E-PLANNING -> F-REPAS ; F-GENERER ; E-PROFILS-GENERATION ; E-IDEES ; F-REGLAGES-PLANNING.
- **Etapes** :
  1. Premiere ouverture : la semaine en cours, vide, avec "Touche un repas pour le remplir" et Button "Generer" (moderateurs). Pas de planning a creer : calendrier continu, fleches semaine precedente / suivante et "Aujourd'hui" (D180) ; la semaine ou l'on etait est retrouvee pendant 24 h (D233). Les repas affiches suivent les reglages de l'espace (F-REGLAGES-PLANNING ; D11 : midi et soir par defaut).
  2. E-PLANNING mobile : jour par jour (SegmentedControl Jour / Semaine ; vue Jour par defaut sur mobile), une liste de MealSlot par repas. Desktop : grille jours x repas.
  3. Remplir : toucher un MealSlot vide -> F-REPAS : recherche de recette (espace d'abord, puis mes recettes avec "Partager dans l'espace" propose), ou texte libre + commentaire, ou "Pas de repas" (D181) ; Stepper portions ; Switch "Verrouiller". Texte libre : raccourcis Restes, Resto, A emporter, Chez des amis, Pique-nique (D230). Button "Enregistrer".
  4. Generer : Button "Generer" -> F-GENERER : profil de generation (liste), periode, "Remplacer les repas non verrouilles" (Switch, coche d'office, D233) ; accordeon facultatif "Choisir les repas" (ferme) : grille des repas de la periode pre-remplie par le profil, toucher une case ouvre son choix (genere, exclu, tag), pour cette generation seulement ; repas verrouilles, "Pas de repas" et, sans remplacer, repas deja prevus : grises ; telephone un jour par ligne, grand ecran la disposition du planning (D230). Button "Generer". Resultat : rapport (repas remplis, regles non tenues) dans la feuille, Button "Garder" / "Annuler".
  5. Toucher un repas, recette comprise, ouvre F-REPAS ; appui long, clic droit ou touche Menu ouvrent E-RECETTE aux portions du repas, comme "Voir la recette" en tete de F-REPAS (D230, amende D204). Remplacer un repas : F-REPAS, "Proposer un autre repas" : la proposition s'affiche tout de suite, "Une autre" ou "Garder" ; rien n'est ecrit avant "Garder" (D233).
  6. Echanger (D69, D204) : glisser un MealSlot sur un autre, a la souris (des quelques pixels) ou au doigt (appui long, la case se souleve, puis glisser) ; Echap ou relacher hors d'une case annule. F-REPAS "Echanger avec un autre repas" reste pour le clavier et les lecteurs d'ecran. Mobile : tirer vers le bas relit la semaine (D186).
  7. Verrouiller : ActionMenu "Verrouiller" (cadenas sur le MealSlot) ; la generation ne le touche pas.
  8. PullToRefresh sur E-PLANNING pour voir les modifications des autres membres.
  9. Barre du planning (D240) : "Idees" (E-IDEES) et "Courses" visibles ; menu "..." ("Menu du planning") : "Profils de generation" (E-PROFILS-GENERATION), "Reglages du planning" (F-REGLAGES-PLANNING). L'aide des gestes, sous les repas, se masque par sa croix.
  10. Button "Courses" de la barre (module Courses actif et droit de modifier la liste) : F-DEPUIS-PLANNING sur la semaine affichee (P18, D228).
  11. Idees de repas (D237) : E-PROFILS-GENERATION, "Ajouter une regle" -> "Les idees" (proposee si le profil propose les idees) : reglages d'une regle de tag sans delai de recette, "Jours entre deux idees" ; ligne "Idees de repas" (pastille "Idees"), endormie "Idees desactivees : regle ignoree" quand l'interrupteur est eteint. Une idee placee ("Garder ce planning", "Garder" d'un seul repas) sort de la liste d'E-IDEES vers la section repliee "Deja planifiees (N)" ("Prevue le ..."). Repas vide, remplace ou change de texte : l'idee revient seule. "Remettre dans les idees" la fait revenir, son repas reste au planning en texte.
- **Droits** : modification selon le role minimal regle par l'espace (F-MPL-3, matrice B2) ; sinon lecture seule avec mention.
- **Notifications** : activite "X a genere le planning" et notification "X a genere le planning de Famille" (ouvre la semaine generee) ; repas modifie par un autre membre : une seule notification regroupee par espace sur 24 h ("X et 2 autres ont modifie le planning"), categorie Planning.
- **Decisions** : D11, F-MPL-1 a F-MPL-5, D69, D180, D181, D186, D204, D237.

## P11 - Mode cuisine

- **Declencheur** : Button "Mode cuisine" sur E-RECETTE ; MealSlot du jour -> "Cuisiner".
- **Ecrans** : E-MODE-CUISINE.
- **Etapes** (D67) :
  1. Plein ecran, ecran maintenu allume (D35 ; si refuse par le navigateur, petit texte "L'ecran peut s'eteindre").
  2. Haut : Stepper portions. Button "Ingredients" -> F-INGREDIENTS (IngredientRow a cocher, par bloc, sous-recettes depliees).
  3. Etape courante en `body-lg`, "Etape 3 sur 7", bloc courant en titre. Buttons "Precedente" / "Suivante" en bas (cibles larges) ; pas de glisser lateral obligatoire.
  4. Fin : "Bon appetit", Button "Quitter".
- **Hors ligne** : fonctionne pour une recette deja ouverte (D35).
- **Decisions** : D24, D35, D38, D67.

## P12 - Exporter ses recettes ou un espace

- **Declencheur** : E-PROFIL > "Exporter mes recettes" ; OWNER : E-REGLAGES-ESPACE > "Exporter l'espace" ; propositions "Exporter d'abord" de F-SUPPRIMER-ESPACE (P14) et "Exporter mes recettes" de F-SUPPRIMER-COMPTE (P15).
- **Ecrans** : F-EXPORT.
- **Etapes** :
  1. F-EXPORT : portee "Recettes a exporter" (Mes recettes / l'espace) seulement pour l'OWNER d'un espace groupe ; format (JSON "Se reimportera dans Forest Manager" / Markdown "Se lit partout, un fichier par recette") ; Switch "Inclure les photos". Toujours une archive zip. Button "Preparer l'export".
  2. Preparation en tache de fond (statut relu chaque seconde) puis Button "Telecharger" ; l'archive est gardee 24 h. Export d'espace : rappel "Un export d'espace par jour. Les membres verront dans l'activite que tu as exporte l'espace." ; limite atteinte : "Prochain export de l'espace possible demain a 14:02."
- **Notifications** : activite de l'espace "X a exporte l'espace" (D37), pas de notification.
- **Reimport** : F-IMPORT-EXPORT (P04, D225) ; le format JSON est versionne (`forest-manager/recipes` v1) ; un export Markdown ne se reimporte pas.
- **Decisions** : D37, D192, D225.

## P13 - Changer d'ambiance

- **Declencheur** : E-PROFIL > "Apparence" -> E-APPARENCE.
- **Etapes** : SegmentedControl ambiance (Braise, Sous-bois, Potager) avec apercu miniature ; SegmentedControl mode (Systeme, Clair, Sombre) ; densite et taille du texte. Application immediate, pas de bouton Enregistrer. Les espaces gardent leur numero de teinte.
- **Decisions** : D32.

## P14 - Supprimer un espace, puis le restaurer

- **Declencheur** : OWNER, E-REGLAGES-ESPACE > "Supprimer l'espace".
- **Ecrans** : F-SUPPRIMER-ESPACE ; E-ESPACE-EN-SUPPRESSION.
- **Etapes** :
  1. F-SUPPRIMER-ESPACE : consequences ("Les 6 membres perdront l'acces. Tu pourras restaurer l'espace pendant 30 jours."), proposition d'export avant (P12), Field "Tape Famille pour confirmer", Button danger "Supprimer".
  2. Pour les membres : l'espace disparait du rail ; notification "Famille a ete supprime par X".
  3. Pour l'OWNER (D66) : l'icone reste dans son rail, grisee, Badge "J-30". L'ouvrir montre E-ESPACE-EN-SUPPRESSION : "Famille sera definitivement supprime le 3 decembre", Button primary "Restaurer l'espace".
  4. Restauration : tout revient, membres notifies "Famille a ete restaure".
  5. Apres 30 jours : purge, l'icone disparait.
- **Decisions** : D22, D66.

## P15 - Supprimer son compte

- **Declencheur** : E-PROFIL > "Supprimer mon compte".
- **Ecrans** : F-SUPPRIMER-COMPTE.
- **Etapes** :
  1. Si l'utilisateur est OWNER d'espaces groupe : liste de ces espaces avec leur futur OWNER, designe automatiquement (MODERATOR le plus ancien, sinon MEMBER le plus ancien ; seul membre : espace supprime avec le delai de 30 jours) (D51). Les membres sont prevenus.
  2. Consequences : "Ton espace perso et ses recettes seront supprimes. Tes recettes dans les groupes resteront, signees ancien membre." Proposition d'export (P12).
  3. Mot de passe pour confirmer, Button danger "Supprimer mon compte". Deconnexion, E-ACCUEIL-PUBLIC avec message "Ton compte a ete supprime".
- **Decisions** : D20, D06, D51.

## P16 - Recherche globale

- **Declencheur** : Ctrl K / Cmd K (bureau) ou loupe de la TopBar (mobile, plein ecran), dans un espace (absente des ecrans hors espace : profil, notifications).
- **Ecrans** : F-RECHERCHE (CommandPalette).
- **Etapes** :
  1. Champ vide : actions (nouvelle recette, generer le planning, inviter, creer un espace, profil, apparence, notifications, selon les droits) puis "Recemment ouvertes".
  2. Des 2 caracteres : resultats groupes (Recettes, Ingredients, Planning, Membres, Espaces, Actions), 5 par groupe, groupes vides omis ; fleches a travers les groupes + Entree, Echap. Les recettes d'autres espaces affichent le nom de l'espace.
  3. Choisir un ingredient ouvre E-RECETTES de l'espace filtre sur cet ingredient (puce "Avec X" retirable) ; un repas ouvre la semaine du planning.
- **Decisions** : CDC S5.1, D119, D191.

## P17 - Notifications

- **Declencheur** : IconButton cloche (compteur) dans la TopBar.
- **Ecrans** : E-NOTIFICATIONS ; E-NOTIF-PREFERENCES.
- **Etapes** : liste groupee par jour, non lues en premier ; toucher = ouvrir la cible et marquer lu ; "Tout marquer comme lu" ; PullToRefresh. Preferences par categorie et par espace (Switch).
- **Decisions** : F-NOT-1, F-NOT-2.

## P18 - Liste de courses : remplir depuis le planning, faire les courses, ranger

- **Declencheur** : TabBar / ModuleNav "Courses" (module accorde et actif, perso compris) ; Button "Courses" de la barre du planning (D209).
- **Ecrans** : E-COURSES -> F-ARTICLE ; F-DEPUIS-PLANNING ; F-SECTIONS ; F-REGLAGES-COURSES.
- **Etapes** :
  1. Premiere ouverture : la liste de l'espace, une seule et toujours a jour (F-SHP-0) ; sections de depart creees depuis les rayons de la plateforme, dans l'ordre du parcours (F-REF-5, D231). Vide : "La liste est vide", "Tape un article en bas de l'ecran".
  2. E-COURSES : compteur "N a acheter" en tete ; articles par section, dans l'ordre de l'espace, "Autres" en fin ; section vide masquee, section toute cochee repliee ; les achetes barres en fin de section. Bureau : meme page, plus large.
  3. Ajouter a la main : champ "Ajouter un article" toujours en bas (zone du pouce), le clavier reste ouvert apres chaque ajout ; suggestions du catalogue d'ingredients (meme nom ou pluriel en premier), sinon le texte tel quel ; la quantite se tape dans le champ ("2 citrons", "500 g farine"). L'article va dans la section favorite du produit, sinon celle de son rayon, sinon "Autres" ; meme produit non coche dans la meme section : la quantite s'ajoute a sa ligne (D231).
  4. Depuis le planning : Button "Planning" de l'en-tete (ou "Courses" du planning) -> F-DEPUIS-PLANNING : periode "Du" / "Au" (depuis la liste : de demain a la fin de la semaine du planning ; depuis le planning : la semaine affichee, a partir de demain si elle est en cours ; 31 jours au plus) ; lignes additionnees par section, toutes cochees sauf le facultatif ; "deja X dans la liste" et "+ X" ; note en tete : repas sans recette, repas deja ajoutes, sous-recettes manquantes. Decocher ce qu'on a, Button "Ajouter N articles" ; Toast "N articles ajoutes et M completes" (F-SHP-1).
  5. Faire les courses : la case coche (barre, en fin de section, sans confirmation) ; toucher le produit ouvre F-ARTICLE : "Pour les repas" (recette, date, part apportee), quantite ("500 g + 3"), section en pastilles, "Toujours ranger dans X", Monter / Descendre, Retirer avec Annuler.
  6. Ranger : appui long puis glisser (souris : des que le pointeur bouge) dans la section, sur un article ou sur le titre d'une autre section ; pendant le glisser, les sections vides se montrent comme cibles. Premier deplacement d'un produit sans favorite : la section devient sa favorite ; ensuite seule la ligne bouge, "Toujours ranger dans X" change la favorite (D231). Un article achete ne se prend pas.
  7. Menu "..." ("Menu de la liste") : "Retirer les achetes (N)" (Toast avec Annuler, pas d'historique), "Gerer les sections" -> F-SECTIONS (Renommer, Monter, Descendre, Supprimer avec confirmation dans la feuille "Ses N articles passent dans Autres" ; "Nouvelle section" en bas ; "Autres" fixe en fin), "Reglages" (OWNER, pas dans l'espace perso) -> F-REGLAGES-COURSES : "Qui peut modifier la liste".
  8. Deux membres en magasin : les changements de l'un arrivent chez l'autre en temps reel, sans recharger.
- **Hors ligne** (exception a D68, D228) : la liste reste lisible et on coche ; bandeau "Tu peux cocher la liste ; le reste attend le retour du reseau", ligne "N coches en attente d'envoi." ; les coches partent au retour du reseau (la derniere gagne ; article retire entre-temps : coche oubliee). Ajouter, glisser, menu attendent le reseau.
- **Droits** : lire, tout membre ; modifier (ajouter, cocher, retirer, sections, ordre) selon le role minimal regle par l'OWNER, MEMBER par defaut (F-SHP-4, D141) ; sinon lecture seule : cases desactivees, menu et champ masques, mention "Seuls les moderateurs et le proprietaire modifient la liste." (selon le role).
- **Notifications** : activite "X a ajoute N articles a la liste depuis le planning" (une ligne par ajout, pas par coche) ; pas de notification.
- **Decisions** : F-SHP-0 a F-SHP-5, D125, D126, D141, D209, D228, D231.

## P19 - Laisser un membre modifier ses recettes

- **Declencheur** : E-MEMBRES d'un espace de groupe (module Recettes actif), ActionMenu "..." d'un autre membre, quel que soit son role et le mien ; ou, cote auteur, la case d'E-SUGGESTION (P07).
- **Ecrans** : E-MEMBRES -> F-LAISSER-MODIFIER ; cote personne : notification -> liste des recettes -> E-RECETTE-EDITION.
- **Etapes (auteur)** :
  1. ActionMenu "Laisser modifier mes recettes" -> F-LAISSER-MODIFIER "Laisser Camille modifier tes recettes" : toutes mes recettes visibles dans cet espace, presentes et a venir (contenu, tags et photo) ; partout ou elles sont partagees ; l'historique garde chaque version, une photo remplacee est perdue ; supprimer, partager et trancher les suggestions me restent. Button primary "Laisser modifier" ; Toast "Camille peut modifier tes recettes dans Le Nid".
  2. Sous le nom de Camille : "Peut modifier tes recettes". Cote Camille, sous mon nom : "Tu peux modifier ses recettes". Le droit n'est pas reciproque ; les autres membres ne le voient pas.
  3. Retirer : meme menu, "Ne plus laisser modifier mes recettes", immediat ; Toast "Camille ne peut plus modifier tes recettes" avec "Annuler".
  4. En acceptant une suggestion de Camille (E-SUGGESTION, espace de groupe, Camille encore membre et sans le droit) : case non cochee "Laisser Camille modifier mes recettes dans Le Nid sans demander" au-dessus des boutons ; sans effet sur un refus.
- **Etapes (personne)** : sur une recette de l'auteur ouverte depuis cet espace, "Modifier" apparait ; E-RECETTE-EDITION rappelle en tete "Tu modifies la recette de Matthias : tes changements valent partout ou elle est partagee" quand la recette est visible ailleurs (aussi pour un moderateur). Supprimer, partager, retirer et trancher restent absents. Droit retire pendant la modification : "Enregistrer" est refuse, le brouillon reste (D68).
- **Hors ligne** : donner et retirer desactives avec la raison (D106).
- **Notifications** (categorie "Suggestions et partages") : a la personne, "Matthias te laisse modifier ses recettes dans Le Nid" (ouvre la liste des recettes ; rien au retrait) ; a l'auteur, "Camille a modifie ta recette Curry" (une par recette tant qu'elle est non lue, ouvre l'historique) ou "a change la photo de ta recette" (ouvre la recette).
- **Fin** : depart ou exclusion de l'un des deux, suppression de l'espace ou du compte ; revenir ne rend pas le droit.
- **Decisions** : D18, D57, D106, D216, D235.

## P20 - Accueil d'un groupe

- **Declencheur** : choisir un espace de groupe (SpaceRail, F-ESPACES) ; onglet "Accueil" de ModuleNav / TabBar, le premier par defaut. Ouvrir l'app reprend toujours le dernier ecran (D60).
- **Ecrans** : E-ACCUEIL-ESPACE -> F-PERSONNALISER-ACCUEIL (vue "Raccourcis" dans la meme feuille) -> F-CONFIRMER ("Proposer a tout l'espace").
- **Etapes** :
  1. E-ACCUEIL-ESPACE : "En attente pour moi" en tete quand il y a quelque chose (suggestions a examiner -> E-SUGGESTION ; demandes de partage -> F-DEMANDE-PARTAGE), absent sinon. Puis, par defaut : Raccourcis, Prochains repas, Liste de courses ("N a acheter", sections en pastilles), Recemment ajoutees. Un widget dont le module est inactif n'est pas propose.
  2. Raccourcis : tuiles 4 par ligne (moins de 4 se partagent la largeur), pastilles en bureau ; par defaut "Nouvelle recette" (F-AJOUT-RECETTE), "Remplir la liste" (F-DEPUIS-PLANNING), "Generer le planning" (F-GENERER), plus "Inviter" (F-INVITER) tant qu'on est seul.
  3. Widgets : l'en-tete entier ouvre le module (titre, compteur, chevron). En option : Les plus cuisinees, Idees de repas (les 3 dernieres, "Proposer une idee" ouvre le formulaire d'E-IDEES), Que cuisiner ? (une recette au hasard, hors bases ; "Une autre" ; rien n'est ecrit au planning), Activite (5 derniers evenements).
  4. "Personnaliser l'accueil" -> F-PERSONNALISER-ACCUEIL : Switch par widget, Monter / Descendre, chaque changement enregistre (D115). Ligne "Raccourcis" ("N sur 8") : le crayon ouvre la vue "Raccourcis" de la meme feuille, avec "Retour" : choisis (Monter, Descendre, Retirer), "Ajouter une action", "Ajouter une page" (Membres, Activite, Idees de repas, Profils, Reglages), "Ajouter un tag" (liste par famille ; le tag ouvre E-RECETTES filtre). "Retablir par defaut" revient au depart de l'espace, sinon au defaut de l'application.
  5. OWNER : "Proposer a tout l'espace" (si son accueil differe du depart, ou qu'un depart existe) -> confirmation "Les membres qui n'ont rien change le verront tout de suite ; les autres gardent le leur" ; Toast "Accueil propose a tout l'espace". Quand un depart existe, la meme feuille propose "Retirer l'accueil propose".
  6. Accueil descendu ou eteint dans E-MODULES : le premier module actif s'ouvre en entrant ; l'Accueil compte parmi les 5 onglets (D240). L'espace perso garde E-ACCUEIL, "Mon accueil" dans F-ESPACES.
- **Temps reel** : un changement d'un module de l'espace (suggestion, article, repas) met l'accueil a jour sans recharger ; "Que cuisiner ?" ne change pas sous les yeux.
- **Hors ligne** : la derniere version se lit ; "Personnaliser l'accueil" et "Une autre" desactives avec la raison (D106).
- **Droits** : regler son accueil = tout membre ; proposer = OWNER ; raccourcis et widgets selon les droits de ce qu'ils ouvrent (Permissions, "Accueil d'un espace"). Quitter l'espace ou supprimer son compte efface le reglage.
- **Decisions** : D60, D106, D115, D193, D236, D240.

---

## Decisions

| #   | Decision                                                                                                                                                                                                                      | Statut  |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| D60 | A l'ouverture, l'app reprend le dernier espace et module visites. L'accueil a widgets (E-ACCUEIL) est l'ecran d'entree de l'espace perso.                                                                                     | VALIDEE |
| D61 | Apres l'inscription, un ecran de bienvenue a 3 choix passables (creer un espace, rejoindre par lien, ajouter une recette). Pas de visite guidee en plusieurs ecrans.                                                          | VALIDEE |
| D62 | Un lien d'invitation montre l'espace (nom, avatar, membres) avant de rejoindre ; il survit a l'inscription ou la connexion ; rejoindre demande un clic de confirmation. Un lien invalide ne montre rien de l'espace.          | VALIDEE |
| D63 | Une seule porte d'entree pour creer une recette (Saisir, Importer un lien, Coller un texte) ; tout import aboutit au meme editeur pre-rempli, champs douteux marques "A verifier".                                            | VALIDEE |
| D64 | Une suggestion se redige dans l'editeur de recette en "mode suggestion" ; l'auteur l'accepte ou la refuse en entier en V2.0 (pas d'acceptation partielle).                                                                    | VALIDEE |
| D65 | Le partage se regle dans une seule feuille a cases (espaces ou la recette est visible) : cocher partage, decocher retire.                                                                                                     | VALIDEE |
| D66 | Un espace en suppression reste visible, grise, dans le rail de son OWNER seulement, avec le compte a rebours et "Restaurer".                                                                                                  | VALIDEE |
| D67 | Mode cuisine : une etape a la fois en grand, boutons Precedente / Suivante, ingredients dans une feuille, ecran maintenu allume.                                                                                              | VALIDEE |
| D68 | Hors ligne : bandeau permanent "Hors ligne", actions d'ecriture desactivees avec la raison, pas de file d'attente de modifications (sauf les coches de la liste de courses, D228) ; brouillon de recette conserve localement. | VALIDEE |
| D69 | Echanger deux repas : glisser-deposer en desktop ; sur mobile, "Echanger avec un autre repas" (F-REPAS, D186) puis toucher le repas cible (pas de glisser-deposer tactile, conflit avec le defilement).                       | VALIDEE |

## Questions pour le proprietaire (tranchees)

Toutes tranchees : QP1 par D60, QP2 par D61, QP3 par D64, QP4 par D69, QP5 par D84 (l'ecran "Quitter" demande pour chaque recette).

- **QP1 - Ecran d'ouverture** : (a) dernier espace et module visites (recommande, D60) ; (b) toujours l'accueil a widgets ; (c) toujours l'espace perso.
- **QP2 - Accueil des nouveaux** : (a) ecran de bienvenue a 3 choix passables (recommande, D61) ; (b) visite guidee en plusieurs etapes ; (c) rien, arrivee directe dans l'espace perso vide.
- **QP3 - Acceptation d'une suggestion** : (a) en entier seulement en V2.0 (recommande, D64) ; (b) bloc par bloc des la V2.0 ; (c) ligne par ligne.
- **QP4 - Echange de repas sur mobile** : (a) menu "Echanger avec..." puis toucher la cible (recommande, D69) ; (b) glisser-deposer apres un appui long ; (c) les deux.
- **QP5 - Recette partagee depuis l'espace perso quand on quitte un groupe** : (a) le partage est retire, la recette reste dans l'espace perso (recommande : c'est le contenu de l'auteur, D18 vise les recettes creees dans le groupe) ; (b) le partage reste, la recette devient modifiable par les moderateurs ; (c) demander a l'auteur au moment du depart.

---

## Inventaire des ecrans (entree des maquettes B5)

| Id                      | Type    | Titre                                   | Parcours           |
| ----------------------- | ------- | --------------------------------------- | ------------------ |
| E-ACCUEIL-PUBLIC        | Ecran   | Presentation, non connecte              | P01, P15           |
| E-INSCRIPTION           | Ecran   | Creer un compte                         | P01, P03           |
| E-CONNEXION             | Ecran   | Se connecter                            | P01, P03           |
| E-VERIF-EMAIL           | Ecran   | Confirme ton adresse (SMTP)             | P01                |
| E-MDP-OUBLIE            | Ecran   | Mot de passe oublie (SMTP)              | P01                |
| E-MDP-NOUVEAU           | Ecran   | Nouveau mot de passe (SMTP)             | P01                |
| E-BIENVENUE             | Ecran   | Bienvenue, 3 choix                      | P01                |
| E-ACCUEIL               | Ecran   | Accueil a widgets (espace perso)        | D60                |
| E-ACCUEIL-ESPACE        | Ecran   | Accueil d'un groupe (D236)              | P02, P03, P20      |
| F-PERSONNALISER-ACCUEIL | Feuille | Personnaliser l'accueil, raccourcis     | P20                |
| E-REJOINDRE             | Ecran   | Rejoindre un espace par lien            | P03                |
| F-INVITATION            | Feuille | Accepter une invitation par nom         | P03                |
| F-CREER-ESPACE          | Feuille | Creer un espace                         | P01, P02           |
| F-INVITER               | Feuille | Inviter (lien / nom)                    | P02                |
| F-ESPACES               | Feuille | Pages de l'espace, espaces (D130, D240) | Tous               |
| E-MEMBRES               | Ecran   | Membres et roles                        | P02, P08, P19      |
| F-LAISSER-MODIFIER      | Feuille | Laisser un membre modifier ses recettes | P19                |
| E-REGLAGES-ESPACE       | Ecran   | Reglages de l'espace                    | P08, P09, P12, P14 |
| F-QUITTER               | Feuille | Quitter l'espace                        | P08                |
| F-TRANSFERER            | Feuille | Transferer la propriete                 | P08, P15           |
| E-MODULES               | Ecran   | Modules de l'espace                     | P09                |
| F-DEMANDE-MODULE        | Feuille | Demander l'acces a un module            | P09                |
| E-ADMIN-DEMANDES        | Ecran   | Admin : demandes d'acces                | P09                |
| E-RECETTES              | Ecran   | Liste des recettes de l'espace          | P01, P02, P04, P16 |
| E-RECETTE               | Ecran   | Detail d'une recette                    | P04 a P07, P11     |
| E-RECETTE-EDITION       | Ecran   | Creer / modifier une recette            | P04, P05, P06, P19 |
| F-AJOUT-RECETTE         | Feuille | Nouvelle recette : 4 choix              | P01, P04, P20      |
| F-IMPORT-EXPORT         | Feuille | Reimport d'un export, a cocher          | P04, P12           |
| F-IMPORT-URL            | Feuille | Importer depuis un lien                 | P04                |
| F-IMPORT-TEXTE          | Feuille | Coller un texte                         | P04                |
| F-AJOUT-BLOC            | Feuille | Ajouter un bloc                         | P05                |
| F-LIER-RECETTE          | Feuille | Lier une recette                        | P05                |
| F-PARTAGER              | Feuille | Partager dans des espaces               | P06                |
| F-DEMANDE-PARTAGE       | Feuille | Demande de partage recue (D101)         | P06, P17, P20      |
| F-ADAPTER               | Feuille | Adapter pour un espace                  | P06                |
| E-COMPARER-ORIGINAL     | Ecran   | Comparer avec l'original                | P06                |
| E-SUGGESTION-EDITION    | Ecran   | Rediger une suggestion                  | P07                |
| E-SUGGESTION            | Ecran   | Examiner une suggestion                 | P07, P08, P19, P20 |
| E-HISTORIQUE            | Ecran   | Historique des revisions                | P07                |
| F-ACTIONS               | Feuille | Menu d'actions (ActionMenu)             | P06, P07           |
| F-CONFIRMER             | Feuille | Confirmation generique                  | P04, P07, P10      |
| E-MODE-CUISINE          | Ecran   | Mode cuisine                            | P11                |
| F-INGREDIENTS           | Feuille | Ingredients a cocher                    | P11                |
| E-PLANNING              | Ecran   | Planning (jour / semaine)               | P10                |
| F-REGLAGES-PLANNING     | Feuille | Reglages du planning (D180)             | P10                |
| F-REPAS                 | Feuille | Modifier un repas                       | P10                |
| F-GENERER               | Feuille | Generer le planning + rapport           | P10                |
| E-PROFILS-GENERATION    | Ecran   | Profils de generation et regles         | P10                |
| E-IDEES                 | Ecran   | Idees de repas                          | P10, P20           |
| F-EXPORT                | Feuille | Exporter                                | P12, P14, P15      |
| E-PROFIL                | Ecran   | Profil                                  | P12, P13, P15      |
| E-APPARENCE             | Ecran   | Apparence (ambiance, mode)              | P13                |
| F-SUPPRIMER-ESPACE      | Feuille | Supprimer l'espace                      | P14                |
| E-ESPACE-EN-SUPPRESSION | Ecran   | Espace en suppression, restaurer        | P14                |
| F-SUPPRIMER-COMPTE      | Feuille | Supprimer mon compte                    | P15                |
| F-RECHERCHE             | Feuille | Recherche globale (Ctrl K)              | P16                |
| E-NOTIFICATIONS         | Ecran   | Notifications                           | P17                |
| E-NOTIF-PREFERENCES     | Ecran   | Preferences de notifications            | P17                |
| E-COURSES               | Ecran   | Liste de courses de l'espace            | P18                |
| F-ARTICLE               | Feuille | Detail d'un article                     | P18                |
| F-DEPUIS-PLANNING       | Feuille | Ajouter depuis le planning              | P10, P18           |
| F-SECTIONS              | Feuille | Gerer les sections                      | P18                |
| F-REGLAGES-COURSES      | Feuille | Reglages des courses                    | P18                |

Hors parcours mais a maquetter (administration plateforme, reprise V1) : tableau de bord admin, referentiels (ingredients, unites, rayons, tags globaux), catalogue des modules, espaces, moderation des recettes, changelog, journal d'audit, connexion admin 2FA.
