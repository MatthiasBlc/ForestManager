// Widget d'accueil d'un groupe [D236] : le reste a acheter, par section dans l'ordre
// de la liste ("Autres" en fin). On coche dans la liste, pas ici.
import type { ApiWidget } from "../../core/home/types.ts";

export const SHOPPING_WIDGETS: Readonly<Record<string, ApiWidget>> = {
  "shopping.list": {
    scopes: { space: true },
    // Apres les prochains repas, avant les recettes recemment ajoutees.
    order: 15,
    async load(ctx, input) {
      const spaceId = input.spaces[0]?.id ?? "";
      const [counts, sections] = await Promise.all([
        ctx.db.shoppingItem.groupBy({
          by: ["sectionId"],
          where: { spaceId, checkedAt: null },
          _count: { _all: true },
        }),
        ctx.db.shoppingSection.findMany({
          where: { spaceId },
          orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
          select: { id: true, name: true },
        }),
      ]);
      const count = new Map(counts.map((row) => [row.sectionId, row._count._all]));
      const rows = [
        ...sections.map((section) => ({ ...section, count: count.get(section.id) ?? 0 })),
        { id: null, name: null, count: count.get(null) ?? 0 },
      ].filter((row) => row.count > 0);
      return { toBuy: rows.reduce((sum, row) => sum + row.count, 0), sections: rows };
    },
  },
};
