// Accueil d'un espace groupe [D236] : reglage par personne (`Membership.homeLayout`),
// accueil de depart propose par l'OWNER (`Space.homeLayout`), sinon defaut de
// l'application. Qui n'a rien change suit le depart, meme quand il change.
import { spaceHomeLayoutSchema, type SpaceHomeLayout, type SpaceHomeResponse } from "@fm/shared";

import type { Context } from "../../core/context.ts";
import { Prisma } from "../../core/db/client.ts";
import { assertKnownWidgets, defaultWidgets, loadWidgets } from "../../core/home/service.ts";
import { activeSpaces } from "../../core/spaces/active-spaces.ts";
import {
  assertKnownShortcuts,
  defaultShortcuts,
  followMerges,
  followTags,
  resolveShortcuts,
} from "./shortcuts.ts";

/** Reglage stocke, ou null s'il est absent ou illisible (on retombe sur le depart). */
function readLayout(value: unknown): SpaceHomeLayout | null {
  const parsed = spaceHomeLayoutSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/** Defaut de l'application ; Inviter en tete tant qu'on est seul dans l'espace. */
function appDefault(ctx: Context, alone: boolean): SpaceHomeLayout {
  return { widgets: defaultWidgets(ctx, "space"), shortcuts: defaultShortcuts(alone) };
}

function sameLayout(a: SpaceHomeLayout, b: SpaceHomeLayout): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Cles de widget inconnues, doublons et raccourcis inconnus refuses. */
async function assertValidLayout(
  ctx: Context,
  spaceId: string,
  layout: SpaceHomeLayout
): Promise<void> {
  assertKnownWidgets(ctx, layout.widgets, "space", "layout.widgets");
  await assertKnownShortcuts(ctx, spaceId, layout.shortcuts);
}

export async function getSpaceHome(
  ctx: Context,
  spaceId: string,
  userId: string
): Promise<SpaceHomeResponse> {
  const [space, membership, members, spaces] = await Promise.all([
    ctx.db.space.findUniqueOrThrow({
      where: { id: spaceId },
      select: { homeLayout: true, kind: true },
    }),
    ctx.db.membership.findUniqueOrThrow({
      where: { spaceId_userId: { spaceId, userId } },
      select: { homeLayout: true, role: true },
    }),
    ctx.db.membership.count({ where: { spaceId, leftAt: null } }),
    activeSpaces(ctx, userId, spaceId),
  ]);
  const proposed = readLayout(space.homeLayout);
  const own = readLayout(membership.homeLayout);
  const rawStart = proposed ?? appDefault(ctx, members <= 1);
  const tags = await followTags(ctx, spaceId, [own ?? rawStart, rawStart]);
  const start = followMerges(rawStart, tags);
  const layout = own ? followMerges(own, tags) : start;
  const [loaded, shortcuts] = await Promise.all([
    loadWidgets(ctx, { userId, scope: "space", spaces }, layout.widgets),
    resolveShortcuts(
      ctx,
      {
        spaceId,
        kind: space.kind,
        role: membership.role,
        modules: spaces[0]?.modules ?? new Set(),
      },
      layout.shortcuts,
      tags
    ),
  ]);
  // Le widget "Raccourcis" porte ceux qui s'affichent, comme les autres leurs donnees.
  const widgets = loaded.widgets.map((widget) =>
    widget.key === "home.shortcuts"
      ? { ...widget, data: { shortcuts: shortcuts.shortcuts } }
      : widget
  );
  return {
    ...loaded,
    widgets,
    custom: own !== null,
    layout,
    proposed: proposed !== null,
    matchesStart: sameLayout(layout, start),
    ...shortcuts,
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
  if (layout) await assertValidLayout(ctx, spaceId, layout);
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
  if (layout) await assertValidLayout(ctx, spaceId, layout);
  await ctx.db.space.update({ where: { id: spaceId }, data: { homeLayout: toJson(layout) } });
}
