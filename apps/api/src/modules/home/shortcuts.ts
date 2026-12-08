// Raccourcis de l'accueil d'un espace [D236] : validation d'un reglage, raccourcis
// affiches et choix possibles pour un membre. Actions et pages viennent du registre
// (`core/home/shortcuts.ts`), les tags du module Recettes (service `recipes.tags`).
import type {
  HomeShortcut,
  HomeShortcutView,
  SpaceHomeLayout,
  SpaceHomeResponse,
} from "@fm/shared";

import type { Context } from "../../core/context.ts";
import {
  allowedShortcuts,
  shortcutRegistry,
  type ShortcutViewer,
} from "../../core/home/shortcuts.ts";
import { AppError } from "../../core/http/errors.ts";
import { optionalService, type TagRef } from "../services.ts";

/** Par defaut ; Inviter s'y ajoute en tete tant qu'on est seul dans l'espace. */
const DEFAULT_SHORTCUTS: readonly HomeShortcut[] = [
  { kind: "action", id: "recipes.add" },
  { kind: "action", id: "shopping.from-plan" },
  { kind: "action", id: "meal-plan.generate" },
];

export function defaultShortcuts(alone: boolean): HomeShortcut[] {
  return [...(alone ? [{ kind: "action", id: "core.invite" } as const] : []), ...DEFAULT_SHORTCUTS];
}

const identity = (shortcut: HomeShortcut) =>
  shortcut.kind === "tag" ? `tag:${shortcut.tagId}` : `${shortcut.kind}:${shortcut.id}`;

function invalid(): AppError {
  return new AppError("VALIDATION_001", [
    { location: "body", path: "layout.shortcuts", code: "custom", message: "unknown shortcut" },
  ]);
}

const tagIdsOf = (shortcuts: readonly HomeShortcut[]) =>
  shortcuts.flatMap((s) => (s.kind === "tag" ? [s.tagId] : []));

/** Actions et pages inconnues (ou d'un autre genre), doublons et tags d'ailleurs refuses. */
export async function assertKnownShortcuts(
  ctx: Context,
  spaceId: string,
  shortcuts: readonly HomeShortcut[]
): Promise<void> {
  const kinds = new Map(shortcutRegistry(ctx).map((entry) => [entry.id, entry.shortcut.kind]));
  if (new Set(shortcuts.map(identity)).size !== shortcuts.length) throw invalid();
  for (const shortcut of shortcuts) {
    if (shortcut.kind !== "tag" && kinds.get(shortcut.id) !== shortcut.kind) throw invalid();
  }
  const tagIds = tagIdsOf(shortcuts);
  if (tagIds.length === 0) return;
  const known = (await optionalService(ctx, "recipes.tags")?.known(spaceId, tagIds)) ?? new Set();
  if (tagIds.some((id) => !known.has(id))) throw invalid();
}

/** Tags designes par ces reglages, fusions suivies [D233]. */
export async function followTags(
  ctx: Context,
  spaceId: string,
  layouts: readonly SpaceHomeLayout[]
): Promise<Map<string, TagRef>> {
  const ids = [...new Set(layouts.flatMap((layout) => tagIdsOf(layout.shortcuts)))];
  if (ids.length === 0) return new Map();
  return (await optionalService(ctx, "recipes.tags")?.follow(spaceId, ids)) ?? new Map();
}

/** Un tag fusionne devient sa cible (une seule fois) : le reglage rendu est celui qu'on voit. */
export function followMerges(layout: SpaceHomeLayout, tags: Map<string, TagRef>): SpaceHomeLayout {
  const seen = new Set<string>();
  const shortcuts = layout.shortcuts.flatMap((shortcut): HomeShortcut[] => {
    if (shortcut.kind !== "tag") return [shortcut];
    const tagId = tags.get(shortcut.tagId)?.id ?? shortcut.tagId;
    if (seen.has(tagId)) return [];
    seen.add(tagId);
    return [{ kind: "tag", tagId }];
  });
  return { ...layout, shortcuts };
}

/** Raccourcis affiches (reglage aux fusions suivies) et choix possibles de ce membre. */
export async function resolveShortcuts(
  ctx: Context,
  viewer: ShortcutViewer,
  chosen: readonly HomeShortcut[],
  tags: Map<string, TagRef>
): Promise<Pick<SpaceHomeResponse, "shortcuts" | "shortcutChoices">> {
  const allowed = await allowedShortcuts(ctx, viewer);
  const visible = new Set(allowed.map((entry) => `${entry.shortcut.kind}:${entry.id}`));
  const shortcuts = chosen.flatMap((shortcut): HomeShortcutView[] => {
    if (shortcut.kind !== "tag") return visible.has(identity(shortcut)) ? [shortcut] : [];
    const tag = tags.get(shortcut.tagId);
    if (!tag?.live || !viewer.modules.has("recipes")) return [];
    return [{ kind: "tag", tagId: tag.id, name: tag.name }];
  });
  return {
    shortcuts,
    shortcutChoices: allowed.map((entry) => ({ kind: entry.shortcut.kind, id: entry.id })),
  };
}
