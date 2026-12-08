-- Droit d'edition donne a une personne, par espace [D235].
-- CreateTable
CREATE TABLE "RecipeEditGrant" (
    "id" TEXT NOT NULL,
    "spaceId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "editorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RecipeEditGrant_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RecipeEditGrant_spaceId_editorId_idx" ON "RecipeEditGrant"("spaceId", "editorId");

-- CreateIndex
CREATE UNIQUE INDEX "RecipeEditGrant_spaceId_authorId_editorId_key" ON "RecipeEditGrant"("spaceId", "authorId", "editorId");

-- AddForeignKey
ALTER TABLE "RecipeEditGrant" ADD CONSTRAINT "RecipeEditGrant_spaceId_fkey" FOREIGN KEY ("spaceId") REFERENCES "Space"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecipeEditGrant" ADD CONSTRAINT "RecipeEditGrant_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecipeEditGrant" ADD CONSTRAINT "RecipeEditGrant_editorId_fkey" FOREIGN KEY ("editorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
