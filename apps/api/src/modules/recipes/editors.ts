// Droit d'edition donne a une personne [D235] : dans un espace commun, un auteur
// laisse un membre modifier celles de ses recettes qui y sont visibles.
import type { RecipeEditors } from "@fm/shared";

import type { Context } from "../../core/context.ts";
import type { Prisma } from "../../core/db/client.ts";
import { AppError } from "../../core/http/errors.ts";
import { editorGranted } from "./events.ts";

type Db = Context["db"] | Prisma.TransactionClient;

interface EditGrant {
  spaceId: string;
  authorId: string;
  editorId: string;
}

/** L'auteur et la personne sont membres de l'espace. */
function bothMembers({ authorId, editorId }: EditGrant): Prisma.SpaceWhereInput {
  return {
    AND: [authorId, editorId].map((userId) => ({
      memberships: { some: { userId, leftAt: null } },
    })),
  };
}

/** Le droit existe et l'un comme l'autre sont encore membres de l'espace. */
export async function hasEditGrant(db: Db, grant: EditGrant): Promise<boolean> {
  const row = await db.recipeEditGrant.findUnique({
    where: { spaceId_authorId_editorId: grant, space: bothMembers(grant) },
    select: { id: true },
  });
  return row !== null;
}

/** Donne le droit ; faux s'il existait deja. */
export async function giveEditGrant(db: Db, grant: EditGrant): Promise<boolean> {
  const created = await db.recipeEditGrant.createMany({ data: [grant], skipDuplicates: true });
  return created.count > 0;
}

/**
 * Espace de groupe ou l'auteur peut encore donner le droit a cette personne :
 * les deux en sont membres et elle ne l'a pas. Sinon null.
 */
export async function grantableSpace(
  db: Db,
  grant: EditGrant
): Promise<{ id: string; name: string } | null> {
  const { spaceId, authorId, editorId } = grant;
  return db.space.findFirst({
    where: {
      id: spaceId,
      kind: "GROUP",
      deletedAt: null,
      editGrants: { none: { authorId, editorId } },
      ...bothMembers(grant),
    },
    select: { id: true, name: true },
  });
}

/** Droits que je donne et que je recois dans cet espace. */
export async function listEditors(
  ctx: Context,
  spaceId: string,
  userId: string
): Promise<RecipeEditors> {
  const rows = await ctx.db.recipeEditGrant.findMany({
    where: { spaceId, OR: [{ authorId: userId }, { editorId: userId }] },
    orderBy: { createdAt: "asc" },
    select: { authorId: true, editorId: true },
  });
  return {
    granted: rows.filter((row) => row.authorId === userId).map((row) => row.editorId),
    grantedBy: rows.filter((row) => row.editorId === userId).map((row) => row.authorId),
  };
}

/** La personne visee : un autre membre de l'espace. */
async function assertOtherMember(ctx: Context, grant: EditGrant): Promise<void> {
  if (grant.authorId === grant.editorId) throw new AppError("SPACE_019");
  const member = await ctx.db.membership.findFirst({
    where: { spaceId: grant.spaceId, userId: grant.editorId, leftAt: null },
    select: { id: true },
  });
  if (!member) throw new AppError("SPACE_007");
}

export async function addEditor(ctx: Context, grant: EditGrant): Promise<void> {
  await assertOtherMember(ctx, grant);
  if (await giveEditGrant(ctx.db, grant)) await editorGranted(ctx, grant);
}

export async function removeEditor(ctx: Context, grant: EditGrant): Promise<void> {
  await assertOtherMember(ctx, grant);
  await ctx.db.recipeEditGrant.deleteMany({ where: grant });
}

/** Depart ou exclusion : les droits donnes et recus dans l'espace tombent. */
export async function clearEditGrants(db: Db, spaceId: string, userId: string): Promise<void> {
  await db.recipeEditGrant.deleteMany({
    where: { spaceId, OR: [{ authorId: userId }, { editorId: userId }] },
  });
}
