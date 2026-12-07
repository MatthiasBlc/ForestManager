-- Accueil par espace [D236] : module "home" des groupes, actif et en tete partout,
-- espaces en suppression compris ; reglage par personne et accueil de depart.
-- Rien a convertir : `User.homeWidgets` (accueil perso) ne bouge pas. Le retour
-- arriere de l'image passe "home" en RETIRED par le seed, sans perte.

-- AlterTable
ALTER TABLE "Space" ADD COLUMN "homeLayout" JSONB;

-- AlterTable
ALTER TABLE "Membership" ADD COLUMN "homeLayout" JSONB;

-- Ligne du catalogue (le seed la realigne ensuite sur le registre).
INSERT INTO "Module" ("code", "status", "isDefault", "sortOrder", "updatedAt")
VALUES ('home', 'AVAILABLE', true, 0, CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;

-- Les modules des groupes descendent d'un rang pour laisser la tete a l'accueil.
UPDATE "SpaceModule" AS sm
SET "sortOrder" = sm."sortOrder" + 1
FROM "Space" AS s
WHERE s."id" = sm."spaceId"
  AND s."kind" = 'GROUP'
  AND NOT EXISTS (
    SELECT 1 FROM "SpaceModule" AS h WHERE h."spaceId" = sm."spaceId" AND h."moduleCode" = 'home'
  );

INSERT INTO "SpaceModule" ("id", "spaceId", "moduleCode", "grantedAt", "enabled", "enabledChangedAt", "sortOrder")
SELECT gen_random_uuid()::text, s."id", 'home', CURRENT_TIMESTAMP, true, CURRENT_TIMESTAMP, 0
FROM "Space" AS s
WHERE s."kind" = 'GROUP'
ON CONFLICT ("spaceId", "moduleCode") DO NOTHING;
