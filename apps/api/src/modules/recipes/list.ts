// Liste des recettes d'un espace : recherche, filtres, tri et pagination par
// curseur [F-REC-11, D72]. Le curseur porte la cle de tri et l'id de la
// derniere recette renvoyee (pagination par cle, stable quand on ajoute).
import {
  normalizeName,
  tagFilterGroups,
  type RecipeListQuery,
  type RecipePage,
  type RecipeSort,
  type RecipeSummary,
  type WhatToCook,
} from "@fm/shared";

import type { Context } from "../../core/context.ts";
import { Prisma } from "../../core/db/client.ts";
import { AppError } from "../../core/http/errors.ts";
import { loadLinks } from "./composition.ts";
import { summaryInclude, toSummary, withLinkedMinutes } from "./content.ts";

/** Temps total, NULL pour une recette sans temps. */
const TOTAL = Prisma.sql`(CASE WHEN num_nonnulls(r."prepMinutes", r."cookMinutes", r."restMinutes") = 0 THEN NULL
  ELSE COALESCE(r."prepMinutes", 0) + COALESCE(r."cookMinutes", 0) + COALESCE(r."restMinutes", 0) END)`;
const NO_TIME = 2_147_483_647;
const NO_TIME_DESC = -1;

interface SortSpec {
  key: Prisma.Sql;
  descending: boolean;
  /** Valeur de la cle telle que stockee dans le curseur. */
  parse: (value: unknown) => unknown;
  /** Valeur du curseur en parametre SQL. */
  bind: (value: unknown) => Prisma.Sql;
}

const bindValue = (value: unknown) => Prisma.sql`${value}`;

function dateSort(descending: boolean): SortSpec {
  return {
    key: Prisma.sql`r."createdAt"`,
    descending,
    parse: (value) => {
      const date = typeof value === "string" ? new Date(value) : null;
      return date && !Number.isNaN(date.getTime()) ? date.toISOString() : undefined;
    },
    // Dates stockees en UTC sans fuseau (timestamp(3)).
    bind: (value) => Prisma.sql`CAST(${String(value).replace("Z", "")} AS timestamp(3))`,
  };
}

function titleSort(descending: boolean): SortSpec {
  return {
    key: Prisma.sql`(lower(unaccent(r.title)) COLLATE "C")`,
    descending,
    parse: (value) => (typeof value === "string" ? value : undefined),
    bind: bindValue,
  };
}

/** Une recette sans temps passe apres les autres, dans les deux sens. */
function timeSort(descending: boolean): SortSpec {
  return {
    key: Prisma.sql`COALESCE(${TOTAL}, ${descending ? NO_TIME_DESC : NO_TIME})`,
    descending,
    parse: (value) => (Number.isInteger(value) ? value : undefined),
    bind: bindValue,
  };
}

const SORTS: Record<RecipeSort, SortSpec> = {
  title: titleSort(false),
  "title-desc": titleSort(true),
  recent: dateSort(true),
  oldest: dateSort(false),
  time: timeSort(false),
  "time-desc": timeSort(true),
};

interface Cursor {
  key: unknown;
  id: string;
}

function encodeCursor(key: unknown, id: string): string {
  const value = key instanceof Date ? key.toISOString() : key;
  return Buffer.from(JSON.stringify([value, id])).toString("base64url");
}

function decodeCursor(raw: string, sort: SortSpec): Cursor {
  try {
    const parsed: unknown = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    if (Array.isArray(parsed) && parsed.length === 2 && typeof parsed[1] === "string") {
      const key = sort.parse(parsed[0]);
      if (key !== undefined) return { key, id: parsed[1] };
    }
  } catch {
    // curseur illisible : refuse ci-dessous
  }
  throw new AppError("VALIDATION_001", [
    { location: "query", path: "cursor", code: "custom", message: "Curseur invalide" },
  ]);
}

/** Recettes visibles dans un espace : origine ou partage actif [D03]. */
export function visibleInSql(spaceId: string): Prisma.Sql {
  return Prisma.sql`(r."homeSpaceId" = ${spaceId} OR EXISTS (SELECT 1 FROM "RecipeShare" sh
    WHERE sh."recipeId" = r.id AND sh."spaceId" = ${spaceId} AND sh."removedAt" IS NULL))`;
}

/** "Mes recettes" [D82] : recettes de l'auteur dans les espaces dont il est membre actif. */
export function authoredBySql(userId: string, homeSpaceId?: string): Prisma.Sql {
  const home = homeSpaceId ? Prisma.sql` AND r."homeSpaceId" = ${homeSpaceId}` : Prisma.empty;
  return Prisma.sql`(r."authorId" = ${userId}${home} AND r."homeSpaceId" IN (SELECT m."spaceId"
    FROM "Membership" m JOIN "Space" s ON s.id = m."spaceId"
    WHERE m."userId" = ${userId} AND m."leftAt" IS NULL AND s."deletedAt" IS NULL))`;
}

/**
 * "Depuis mes recettes" [D203] : recettes de l'auteur pas encore visibles dans
 * `spaceId`, ni masquees par la moderation.
 */
export function addableSql(userId: string, spaceId: string): Prisma.Sql {
  return Prisma.sql`(${authoredBySql(userId)} AND r."hiddenAt" IS NULL AND NOT ${visibleInSql(spaceId)})`;
}

function filters(
  scope: Prisma.Sql,
  spaceId: string,
  viewerId: string,
  query: RecipeListQuery,
  tagGroups: string[][]
): Prisma.Sql[] {
  // Masquee par la moderation [D178] : seul son auteur la voit encore.
  const where = [
    scope,
    Prisma.sql`r."deletedAt" IS NULL`,
    Prisma.sql`(r."hiddenAt" IS NULL OR r."authorId" = ${viewerId})`,
  ];
  const text = query.q ? normalizeName(query.q) : "";
  if (text) {
    const like = `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    where.push(Prisma.sql`lower(unaccent(r.title)) LIKE ${like}`);
  }
  // OU dans une famille, ET entre familles [D216].
  for (const group of tagGroups) {
    const ids = Prisma.join(group);
    where.push(Prisma.sql`(
      EXISTS (SELECT 1 FROM "RecipeGlobalTag" g WHERE g."recipeId" = r.id AND g."tagId" IN (${ids}))
      OR EXISTS (SELECT 1 FROM "RecipeSpaceTag" s
        WHERE s."recipeId" = r.id AND s."spaceId" = ${spaceId} AND s."tagId" IN (${ids})))`);
  }
  for (const ingredientId of query.ingredientIds ?? []) {
    where.push(Prisma.sql`EXISTS (SELECT 1 FROM "RecipeIngredient" ri
      JOIN "RecipeBlock" b ON b.id = ri."blockId"
      WHERE b."recipeId" = r.id AND ri."ingredientId" = ${ingredientId})`);
  }
  if (query.maxMinutes !== undefined) where.push(Prisma.sql`${TOTAL} <= ${query.maxMinutes}`);
  if (query.authorId) where.push(Prisma.sql`r."authorId" = ${query.authorId}`);
  if (query.base !== undefined) where.push(Prisma.sql`r."isBase" = ${query.base}`);
  return where;
}

/** Tags choisis groupes par famille ; un tag inconnu reste seul (aucun resultat). */
async function tagGroupsOf(ctx: Context, tagIds: string[] | undefined): Promise<string[][]> {
  if (!tagIds?.length) return [];
  const rows = await ctx.db.tag.findMany({
    where: { id: { in: tagIds } },
    select: { id: true, familyId: true },
  });
  const family = new Map(rows.map((row) => [row.id, row.familyId]));
  return tagFilterGroups(tagIds, (id) => family.get(id) ?? null);
}

/**
 * `viewerId` : lecteur (les recettes masquees ne restent visibles que de leur auteur).
 * `scope` : recettes candidates (par defaut celles visibles dans l'espace) ;
 * les tags d'espace lus et filtres sont ceux de `spaceId` [D19].
 */
export async function listRecipes(
  ctx: Context,
  spaceId: string,
  viewerId: string,
  query: RecipeListQuery,
  scope: Prisma.Sql = visibleInSql(spaceId)
): Promise<RecipePage> {
  const sort = SORTS[query.sort];
  const where = filters(scope, spaceId, viewerId, query, await tagGroupsOf(ctx, query.tagIds));
  // Premiere page seulement : nombre de recettes filtrees, avant le curseur.
  const total = query.cursor
    ? undefined
    : (
        await ctx.db.$queryRaw<{ count: number }[]>`
          SELECT count(*)::int AS count FROM "Recipe" r WHERE ${Prisma.join(where, " AND ")}`
      )[0]?.count;
  if (query.cursor) {
    const cursor = decodeCursor(query.cursor, sort);
    where.push(
      sort.descending
        ? Prisma.sql`(${sort.key}, r.id) < (${sort.bind(cursor.key)}, ${cursor.id})`
        : Prisma.sql`(${sort.key}, r.id) > (${sort.bind(cursor.key)}, ${cursor.id})`
    );
  }
  const direction = sort.descending ? Prisma.sql`DESC` : Prisma.sql`ASC`;
  const rows = await ctx.db.$queryRaw<{ id: string; sort_key: unknown }[]>`
    SELECT r.id, ${sort.key} AS sort_key
    FROM "Recipe" r
    WHERE ${Prisma.join(where, " AND ")}
    ORDER BY sort_key ${direction}, r.id ${direction}
    LIMIT ${query.limit + 1}`;

  const page = rows.slice(0, query.limit);
  const last = page.at(-1);
  const nextCursor =
    rows.length > query.limit && last ? encodeCursor(last.sort_key, last.id) : null;

  const data = await summariesOf(
    ctx,
    spaceId,
    page.map((row) => row.id)
  );
  return total === undefined ? { data, nextCursor } : { data, nextCursor, total };
}

/** Resumes de recettes vues dans `spaceId`, dans l'ordre des ids. */
async function summariesOf(
  ctx: Context,
  spaceId: string,
  ids: readonly string[]
): Promise<RecipeSummary[]> {
  const recipes = await ctx.db.recipe.findMany({
    where: { id: { in: [...ids] } },
    include: summaryInclude(spaceId),
  });
  const byId = new Map(recipes.map((recipe) => [recipe.id, recipe]));
  // Recettes composees : leur temps compte celui des sous-recettes visibles ici.
  const linkBlocks = await ctx.db.recipeBlock.findMany({
    where: { recipeId: { in: recipes.filter((r) => r.blocks.length > 0).map((r) => r.id) } },
    select: { recipeId: true, subRecipeId: true },
  });
  const links = await loadLinks(ctx.db, linkBlocks, spaceId);
  return ids.flatMap((id) => {
    const recipe = byId.get(id);
    if (!recipe) return [];
    const blocks = linkBlocks.filter((block) => block.recipeId === recipe.id);
    const summary = toSummary(ctx, recipe);
    return [{ ...summary, totalMinutes: withLinkedMinutes(summary.totalMinutes, blocks, links) }];
  });
}

/**
 * "Que cuisiner ?" [D236] : une recette de l'espace au hasard, hors bases, sans
 * celles deja vues ; toutes vues, on recommence (`restarted`). Rien n'est ecrit.
 */
export async function whatToCook(
  ctx: Context,
  spaceId: string,
  viewerId: string,
  exclude: readonly string[]
): Promise<WhatToCook> {
  const where = Prisma.join(
    [
      visibleInSql(spaceId),
      Prisma.sql`r."deletedAt" IS NULL`,
      Prisma.sql`(r."hiddenAt" IS NULL OR r."authorId" = ${viewerId})`,
      Prisma.sql`r."isBase" = false`,
    ],
    " AND "
  );
  const pick = async (without: readonly string[]) => {
    const skip = without.length
      ? Prisma.sql`AND r.id NOT IN (${Prisma.join(without)})`
      : Prisma.empty;
    const rows = await ctx.db.$queryRaw<{ id: string }[]>`
      SELECT r.id FROM "Recipe" r WHERE ${where} ${skip} ORDER BY random() LIMIT 1`;
    return rows[0]?.id;
  };
  let id = await pick(exclude);
  const restarted = id === undefined && exclude.length > 0;
  if (restarted) id = await pick([]);
  if (id === undefined) return { recipe: null, restarted: false };
  const [recipe] = await summariesOf(ctx, spaceId, [id]);
  return { recipe: recipe ?? null, restarted };
}
