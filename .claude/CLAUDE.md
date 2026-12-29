# Forest Manager

Plateforme d'espaces prives (famille, amis, colocs) organisee en modules : recettes partagees (module principal), planning de repas, liste de courses, accueil.

## Etat actuel

**Chantier en cours : V2.2** (contenu et etat dans son README). Preprod et prod se deploient depuis ce poste, pas a pas avec le proprietaire (D201).
Point de reprise : `.claude/docs/V2.2/README.md`, puis la premiere case non cochee de `.claude/docs/V2.2/Roadmap.md`.

La V1 est obsolete et supprimee de l'arbre (reference : tag git `v1-final`).

## Contexte de session

A la fin de chaque etape du plan (etat ecrit dans le `README.md` du chantier, travail committe), **marquer une pause et proposer `/clear`** avant l'etape suivante : tout le contexte est relu a chaque appel, repartir de zero coute moins cher. Exception : enchainer si l'etape suivante est courte et touche les memes fichiers, ou si le proprietaire demande de continuer sans pause.

## Commandes

Tout tourne sous Docker (`docker/`). Ne jamais lancer les tests hors Docker (env vars absentes). Lint, typecheck et format tournent sur l'hote (Node de `.nvmrc`).

Scripts : voir `package.json`. A savoir :

- `npm run docker:up:build` est a relancer apres un changement de dependances (web :3000, API :3001).
- `npm run docker:clean` supprime aussi la base de dev.
- `npm run admin:create` : compte super admin dans la stack de dev (2FA a la premiere connexion).

## Conventions

- **TDD par defaut** (D151) : ecrire le test, le lancer et le voir echouer, puis le code minimal, puis nettoyer. Exceptions : outillage, configuration, Docker, CI.
- **Langue** : code 100% anglais. Commentaires et docs en francais.
- **Accents** : aucun dans le code et les docs (ASCII only).
- **IDs** : UUID v4. UUID "not found" en test : `00000000-0000-4000-8000-000000000000`.
- **Soft delete** (`deletedAt`) sur les entites principales ; hard delete en cascade sur les pivots.
- **Codes erreur** : constantes centralisees dans `packages/shared/src/errors/index.ts`, jamais de string literal.
- **Seed** : idempotent (upsert only, jamais de truncate). Preprod et prod sont persistantes et le seed tourne a chaque deploy.
- **Admin** : `AdminUser` isole des users, session dediee 30 min, 2FA TOTP obligatoire.

## Git

- Flux par lot [D229] : on developpe sur `lot/v<X.Y.0>`, jamais sur `Developement` ; lot termine -> PR vers `Developement` (preprod) -> PR `Developement` -> `master` (deploy preprod a chaque push sur la PR) -> fusion = prod (tag auto). Hotfix : `hotfix/<sujet>` depuis `master`, meme flux, puis `Developement` fusionne dans le lot. Commandes : `.claude/docs/Reference/Architecture.md` S13. Le proprietaire pousse et fusionne : lui donner les commandes a chaque etape.
- Commit a chaque etape terminee, sans attendre la demande (un commit par etape logique). **Jamais de Co-Authored-By pour Claude.**

## Documentation

Tout est dans `.claude/docs/` (index : `.claude/docs/README.md`). Regles :

- **Reference vivante** dans `.claude/docs/Reference/` (CDC, journal des decisions, permissions, parcours, architecture, plan de tests, design system) [D221] : tenue a jour a chaque decision, jamais recopiee dans un chantier.
- **Un chantier = un dossier** `.claude/docs/<Chantier>/` : `README.md` (etat, ordre de lecture, reprise, court), `Roadmap.md`, puis ses plans, etudes et artefacts numerotes (`1-Plan-...`, `2-Etude-...`).
- **Le CDC porte la conclusion, le journal porte le debat.** Une decision = un numero `D##` dans le journal (numerotation continue), reprise en une ligne dans le CDC.
- **Le code fait foi** pour le schema, les routes et le style (`apps/web/src/styles/`) : pas de copie dans les docs.
- **Roadmap** : cases `- [ ]` ; la premiere non cochee est le point de reprise. Cocher au fil de l'eau.
- **Artefacts** : toujours ecrire la copie locale dans le dossier du chantier AVANT de publier (lisible hors ligne), puis publier depuis ce fichier.
- **Un compteur ou un statut a un seul endroit** ; ailleurs on renvoie, on ne recopie pas.
- **Chantier termine** -> son dossier part dans `.claude/docs/Archive/` et n'est plus lu par defaut. Dans un chantier en cours, une etude terminee (conclusions reportees au CDC et au journal) va dans son sous-dossier `archive/`.
- **V1** : code et docs retires de l'arbre, lisibles dans le tag git `v1-final` (`git show v1-final:<chemin>`).
- Ne pas recopier ce que le code dit deja (arborescence, liste d'endpoints, schema) : lire le code (`apps/api/prisma/schema.prisma`, les `routes.ts` de `apps/api/src/`).
- Session interrompue : ecrire l'etat dans le `README.md` du chantier (section "Reprise").
