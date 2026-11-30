// Droit d'edition donne a une personne [D235] : dans un espace commun, un auteur
// laisse un membre modifier celles de ses recettes qui y sont visibles.
import type { Context } from "../../core/context.ts";
import type { Prisma } from "../../core/db/client.ts";

type Db = Context["db"] | Prisma.TransactionClient;

interface EditGrant {
  spaceId: string;
  authorId: string;
  editorId: string;
}

/** Le droit existe et l'un comme l'autre sont encore membres de l'espace. */
export async function hasEditGrant(db: Db, grant: EditGrant): Promise<boolean> {
  const row = await db.recipeEditGrant.findUnique({
    where: {
      spaceId_authorId_editorId: grant,
      AND: [grant.authorId, grant.editorId].map((userId) => ({
        space: { memberships: { some: { userId, leftAt: null } } },
      })),
    },
    select: { id: true },
  });
  return row !== null;
}
