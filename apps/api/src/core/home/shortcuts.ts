// Raccourcis d'un accueil d'espace [D236] : registre des actions et pages du socle et
// des modules, et ce qu'un membre peut en voir dans un espace (droits, roles regles
// par l'espace, modules actifs). Les tags de recettes sont resolus par leur module.
import {
  CORE_PERMISSIONS,
  can,
  isAllowed,
  modulePermissionDefinition,
  type SpaceKind,
  type SpaceRole,
} from "@fm/shared";

import type { Context } from "../context.ts";
import type { ApiShortcut } from "./types.ts";

/** Actions et pages du socle (groupes seulement : l'accueil d'un espace n'existe que la). */
const CORE_SHORTCUTS: Readonly<Record<string, ApiShortcut>> = {
  "core.invite": { kind: "action", order: 10, permission: "space.invites.manage" },
  "core.members": { kind: "page", order: 10, permission: "space.members.view" },
  "core.activity": { kind: "page", order: 20, permission: "space.activity.view" },
  "core.settings": { kind: "page", order: 90, permission: "space.view" },
};

export interface RegisteredShortcut {
  id: string;
  shortcut: ApiShortcut;
  /** Module qui le declare, null pour le socle. */
  module: string | null;
}

/** Tous les raccourcis connus : actions puis pages, chacune dans son ordre. */
export function shortcutRegistry(ctx: Context): RegisteredShortcut[] {
  const all = [
    ...Object.entries(CORE_SHORTCUTS).map(([id, shortcut]) => ({ id, shortcut, module: null })),
    ...ctx.modules.flatMap((module) =>
      Object.entries(module.shortcuts ?? {}).map(([id, shortcut]) => ({
        id,
        shortcut,
        module: module.code,
      }))
    ),
  ];
  const rank = (entry: RegisteredShortcut) => (entry.shortcut.kind === "action" ? 0 : 1);
  return all.sort((a, b) => rank(a) - rank(b) || a.shortcut.order - b.shortcut.order);
}

export interface ShortcutViewer {
  spaceId: string;
  kind: SpaceKind;
  role: SpaceRole;
  /** Modules actifs dans l'espace. */
  modules: ReadonlySet<string>;
}

function isCoreKey(key: string): key is keyof typeof CORE_PERMISSIONS {
  return Object.hasOwn(CORE_PERMISSIONS, key);
}

/** Actions et pages que ce membre voit dans l'espace, dans l'ordre du registre. */
export async function allowedShortcuts(
  ctx: Context,
  viewer: ShortcutViewer
): Promise<RegisteredShortcut[]> {
  const subject = { authenticated: true, space: { kind: viewer.kind, role: viewer.role } };
  const overrides = new Map<string, Readonly<Record<string, SpaceRole>>>();
  for (const module of ctx.modules) {
    if (module.roleOverrides && viewer.modules.has(module.code) && module.shortcuts) {
      overrides.set(module.code, await module.roleOverrides(ctx.db, viewer.spaceId));
    }
  }
  return shortcutRegistry(ctx).filter(({ shortcut, module }) => {
    const modules = [...(module ? [module] : []), ...(shortcut.requires ?? [])];
    if (!modules.every((code) => viewer.modules.has(code))) return false;
    if (!module) return isCoreKey(shortcut.permission) && can(subject, shortcut.permission);
    const declared = ctx.modules.find((m) => m.code === module);
    const permission = declared?.permissions[shortcut.permission];
    if (!permission) return false;
    const role = overrides.get(module)?.[shortcut.permission];
    return isAllowed(modulePermissionDefinition(permission, role), subject);
  });
}
