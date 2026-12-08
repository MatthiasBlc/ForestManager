// Tags designes par un raccourci d'accueil [D236] : globaux ou de l'espace, fusions
// suivies [D233], nom traduit pour les tags globaux.
import type { Context } from "../../core/context.ts";
import type { RecipeTagRefs, TagRef } from "../services.ts";

const LOCALE = "fr"; // francais seul en V2.0 [D34]

/** Une fusion vise un tag vivant ; quelques sauts suffisent (fusions en chaine). */
const MAX_HOPS = 5;

interface Row {
  id: string;
  scope: "GLOBAL" | "SPACE";
  spaceId: string | null;
  name: string;
  deletedAt: Date | null;
  mergedIntoId: string | null;
  translations: { name: string }[];
}

export function recipeTagRefs(ctx: Context): RecipeTagRefs {
  const select = {
    id: true,
    scope: true,
    spaceId: true,
    name: true,
    deletedAt: true,
    mergedIntoId: true,
    translations: { where: { locale: LOCALE }, select: { name: true } },
  } as const;
  const inSpace = (spaceId: string, row: Row) => row.scope === "GLOBAL" || row.spaceId === spaceId;

  return {
    async known(spaceId, ids) {
      if (ids.length === 0) return new Set();
      const rows = await ctx.db.tag.findMany({
        where: { id: { in: [...ids] }, OR: [{ scope: "GLOBAL" }, { spaceId }] },
        select: { id: true },
      });
      return new Set(rows.map((row) => row.id));
    },

    async follow(spaceId, ids) {
      const rows = new Map<string, Row>();
      let wanted = [...new Set(ids)];
      for (let hop = 0; hop <= MAX_HOPS && wanted.length > 0; hop++) {
        const found = await ctx.db.tag.findMany({ where: { id: { in: wanted } }, select });
        for (const row of found) rows.set(row.id, row);
        wanted = found.flatMap((row) =>
          row.mergedIntoId && !rows.has(row.mergedIntoId) ? [row.mergedIntoId] : []
        );
      }
      const result = new Map<string, TagRef>();
      for (const id of ids) {
        let row = rows.get(id);
        for (let hop = 0; row?.mergedIntoId && hop < MAX_HOPS; hop++) {
          row = rows.get(row.mergedIntoId);
        }
        if (!row || row.mergedIntoId || !inSpace(spaceId, row)) continue;
        result.set(id, {
          id: row.id,
          name: row.translations[0]?.name ?? row.name,
          live: row.deletedAt === null,
        });
      }
      return result;
    },
  };
}
