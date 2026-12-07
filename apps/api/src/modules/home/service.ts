// Accueil d'un espace groupe [D236] : reglage par personne (`Membership.homeLayout`),
// accueil de depart propose par l'OWNER (`Space.homeLayout`), sinon defaut de
// l'application. Qui n'a rien change suit le depart, meme quand il change.
import { spaceHomeLayoutSchema, type SpaceHomeLayout, type SpaceHomeResponse } from "@fm/shared";

import type { Context } from "../../core/context.ts";
import { Prisma } from "../../core/db/client.ts";
import { assertKnownWidgets, defaultWidgets, loadWidgets } from "../../core/home/service.ts";
import { AppError } from "../../core/http/errors.ts";
import { activeSpaces } from "../../core/spaces/active-spaces.ts";

/** Reglage stocke, ou null s'il est absent ou illisible (on retombe sur le depart). */
function readLayout(value: unknown): SpaceHomeLayout | null {
  const parsed = spaceHomeLayoutSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

function appDefault(ctx: Context): SpaceHomeLayout {
  return { widgets: defaultWidgets(ctx, "space"), shortcuts: [] };
}

function sameLayout(a: SpaceHomeLayout, b: SpaceHomeLayout): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Cles de widget inconnues, doublons et raccourcis non declares refuses. */
function assertValidLayout(ctx: Context, layout: SpaceHomeLayout): void {
  assertKnownWidgets(ctx, layout.widgets, "space", "layout.widgets");
  // Aucun raccourci n'est encore declare (etape 4 de l'etude D236).
  if (layout.shortcuts.length > 0) {
    throw new AppError("VALIDATION_001", [
      { location: "body", path: "layout.shortcuts", code: "custom", message: "unknown shortcut" },
    ]);
  }
}

export async function getSpaceHome(
  ctx: Context,
  spaceId: string,
  userId: string
): Promise<SpaceHomeResponse> {
  const [space, membership, spaces] = await Promise.all([
    ctx.db.space.findUniqueOrThrow({ where: { id: spaceId }, select: { homeLayout: true } }),
    ctx.db.membership.findUniqueOrThrow({
      where: { spaceId_userId: { spaceId, userId } },
      select: { homeLayout: true },
    }),
    activeSpaces(ctx, userId, spaceId),
  ]);
  const proposed = readLayout(space.homeLayout);
  const own = readLayout(membership.homeLayout);
  const start = proposed ?? appDefault(ctx);
  const layout = own ?? start;
  const loaded = await loadWidgets(ctx, { userId, scope: "space", spaces }, layout.widgets);
  return {
    ...loaded,
    custom: own !== null,
    layout,
    proposed: proposed !== null,
    matchesStart: sameLayout(layout, start),
  };
}

const toJson = (layout: SpaceHomeLayout | null) => layout ?? Prisma.DbNull;

/** Son accueil de l'espace ; null = suivre le depart ("Retablir par defaut"). */
export async function saveSpaceHome(
  ctx: Context,
  spaceId: string,
  userId: string,
  layout: SpaceHomeLayout | null
): Promise<void> {
  if (layout) assertValidLayout(ctx, layout);
  await ctx.db.membership.update({
    where: { spaceId_userId: { spaceId, userId } },
    data: { homeLayout: toJson(layout) },
  });
}

/** Accueil de depart de l'espace ; null = retour au defaut de l'application. */
export async function saveSpaceHomeDefault(
  ctx: Context,
  spaceId: string,
  layout: SpaceHomeLayout | null
): Promise<void> {
  if (layout) assertValidLayout(ctx, layout);
  await ctx.db.space.update({ where: { id: spaceId }, data: { homeLayout: toJson(layout) } });
}
