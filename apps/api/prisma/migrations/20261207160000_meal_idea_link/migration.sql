-- Idees de repas dans la generation [D237] : lien d'un repas vers l'idee dont il
-- vient, et regle "Idees de repas". Rien a reprendre : les repas deja ecrits
-- n'ont pas de lien, les idees restent dans la liste.

-- AlterTable
ALTER TABLE "MealSlot" ADD COLUMN "ideaId" TEXT;

-- AlterTable
ALTER TABLE "MealGenerationRule" ADD COLUMN "ideas" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "MealSlot_ideaId_idx" ON "MealSlot"("ideaId");

-- AddForeignKey
ALTER TABLE "MealSlot" ADD CONSTRAINT "MealSlot_ideaId_fkey" FOREIGN KEY ("ideaId") REFERENCES "MealIdea"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Contraintes metier (hors Prisma)

-- Le lien vers une idee : repas en texte seulement.
ALTER TABLE "MealSlot" ADD CONSTRAINT "MealSlot_idea_check"
  CHECK ("ideaId" IS NULL OR "kind" = 'TEXT');

-- Regle : exactement une cible, tag, recette ou idees de repas.
ALTER TABLE "MealGenerationRule" DROP CONSTRAINT "MealGenerationRule_target_check";
ALTER TABLE "MealGenerationRule" ADD CONSTRAINT "MealGenerationRule_target_check" CHECK (
  ("tagId" IS NOT NULL)::int + ("recipeId" IS NOT NULL)::int + "ideas"::int = 1
);
