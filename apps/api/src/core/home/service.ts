// Accueil a widgets (E-ACCUEIL, D60) [D193] : registre des widgets du socle et
// des modules, choix de l'utilisateur, donnees en un appel. Le meme chargement
// sert l'accueil d'un espace groupe [D236], limite a cet espace.
import type { HomeResponse } from "@fm/shared";

import { activityInclude, toActivityEvent } from "../activity/service.ts";
import type { Context } from "../context.ts";
import { AppError } from "../http/errors.ts";
import { activeSpaces, type ActiveSpace } from "../spaces/active-spaces.ts";
import type { ApiWidget, HomeScope } from "./types.ts";

/** Evenements du widget d'activite, selon l'accueil (maquette D-ACCUEIL, D236). */
const ACTIVITY_LIMIT: Record<HomeScope, number> = { all: 8, space: 5 };

/** Widgets du socle : `core.activity` (espaces groupe), coupe par defaut. */
const CORE_WIDGETS: Readonly<Record<string, ApiWidget>> = {
  "core.activity": {
    scopes: { all: false, space: false },
    order: 90,
    async load(ctx, input) {
      const names = new Map(input.spaces.map((space) => [space.id, space.name]));
      const rows = await ctx.db.activityEvent.findMany({
        where: { spaceId: { in: [...names.keys()] } },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: ACTIVITY_LIMIT[input.scope],
        include: activityInclude,
      });
      return {
        events: rows.map((row) => ({
          spaceId: row.spaceId,
          spaceName: names.get(row.spaceId) ?? "",
          event: toActivityEvent(ctx, row),
        })),
      };
    },
  },
};

interface Entry {
  key: string;
  widget: ApiWidget;
  /** Choisi tant que l'utilisateur garde le defaut de cet accueil. */
  default: boolean;
  /** Espaces ou le widget a du sens ; vide = widget indisponible. */
  spaces: ActiveSpace[];
}

interface Registered {
  key: string;
  widget: ApiWidget;
  module: string | null;
  default: boolean;
}

/** Widgets connus dans cet accueil, dans l'ordre par defaut. */
function registry(ctx: Context, scope: HomeScope): Registered[] {
  const all = [
    ...Object.entries(CORE_WIDGETS).map(([key, widget]) => ({ key, widget, module: null })),
    ...ctx.modules.flatMap((module) =>
      Object.entries(module.widgets ?? {}).map(([key, widget]) => ({
        key,
        widget,
        module: module.code,
      }))
    ),
  ];
  return all
    .flatMap((entry) => {
      const byDefault = entry.widget.scopes[scope];
      return byDefault === undefined ? [] : [{ ...entry, default: byDefault }];
    })
    .sort((a, b) => a.widget.order - b.widget.order);
}

/** Widgets de cet accueil ou leur module est actif dans au moins un espace. */
function usable(ctx: Context, spaces: readonly ActiveSpace[], scope: HomeScope): Entry[] {
  return registry(ctx, scope)
    .map((entry) => ({
      key: entry.key,
      widget: entry.widget,
      default: entry.default,
      spaces: spaces.filter((space) =>
        entry.module ? space.modules.has(entry.module) : space.kind === "GROUP"
      ),
    }))
    .filter((entry) => entry.spaces.length > 0);
}

/** Widgets choisis par defaut dans cet accueil, modules inactifs compris. */
export function defaultWidgets(ctx: Context, scope: HomeScope): string[] {
  return registry(ctx, scope)
    .filter((entry) => entry.default && !entry.widget.pinned)
    .map((entry) => entry.key);
}

/** Cles inconnues de cet accueil ou en double refusees a l'enregistrement. */
export function assertKnownWidgets(
  ctx: Context,
  keys: readonly string[],
  scope: HomeScope = "all",
  path = "homeWidgets"
): void {
  const known = new Set(
    registry(ctx, scope)
      .filter((entry) => !entry.widget.pinned)
      .map((entry) => entry.key)
  );
  const unknown = keys.filter((key) => !known.has(key));
  if (unknown.length > 0 || new Set(keys).size !== keys.length) {
    throw new AppError("VALIDATION_001", [
      { location: "body", path, code: "custom", message: "unknown widget" },
    ]);
  }
}

/**
 * Widgets d'un accueil avec leurs donnees : les fixes en tete (s'ils ont quelque
 * chose), puis `chosen` dans l'ordre (cles inconnues ou indisponibles ignorees),
 * null = defaut de cet accueil.
 */
export async function loadWidgets(
  ctx: Context,
  input: { userId: string; scope: HomeScope; spaces: readonly ActiveSpace[] },
  chosen: readonly string[] | null
): Promise<Omit<HomeResponse, "custom">> {
  const all = usable(ctx, input.spaces, input.scope);
  const entries = all.filter((entry) => !entry.widget.pinned);
  const byKey = new Map(entries.map((entry) => [entry.key, entry]));
  const shown = [
    ...all.filter((entry) => entry.widget.pinned),
    ...(chosen
      ? chosen.flatMap((key) => byKey.get(key) ?? [])
      : entries.filter((entry) => entry.default)),
  ];
  const loaded = await Promise.all(
    shown.map(async (entry) => ({
      key: entry.key,
      data: await entry.widget.load(ctx, {
        userId: input.userId,
        scope: input.scope,
        spaces: entry.spaces.map(({ id, name }) => ({ id, name })),
      }),
    }))
  );
  return {
    widgets: loaded.flatMap(({ key, data }) => (data ? [{ key, data }] : [])),
    available: entries.map((entry) => ({ key: entry.key, default: entry.default })),
  };
}

/** Accueil perso : la vue de tous ses espaces (`User.homeWidgets`). */
export async function getHome(ctx: Context, userId: string): Promise<HomeResponse> {
  const [user, spaces] = await Promise.all([
    ctx.db.user.findUniqueOrThrow({ where: { id: userId }, select: { homeWidgets: true } }),
    activeSpaces(ctx, userId),
  ]);
  const chosen = Array.isArray(user.homeWidgets)
    ? user.homeWidgets.filter((key): key is string => typeof key === "string")
    : null;
  return {
    ...(await loadWidgets(ctx, { userId, scope: "all", spaces }, chosen)),
    custom: chosen !== null,
  };
}
