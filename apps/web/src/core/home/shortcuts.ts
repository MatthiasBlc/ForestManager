// Raccourcis d'un accueil de groupe : registre web (socle + modules) [D236]. L'API dit
// lesquels s'affichent et lesquels on peut ajouter ; ici, libelle, icone et lien.
import type { HomeShortcut, HomeShortcutView } from "@fm/shared";

import type { WebShortcut } from "../../app/registry.ts";
import { WEB_MODULES } from "../../modules/index.ts";

const CORE_SHORTCUTS: Readonly<Record<string, WebShortcut>> = {
  "core.invite": { label: "Inviter", icon: "user-plus", path: "members?invite=1" },
  "core.members": { label: "Membres", icon: "users", path: "members" },
  "core.activity": { label: "Activité", icon: "history", path: "activity" },
  "core.settings": { label: "Réglages", icon: "settings", path: "settings" },
};

// Lu a l'appel : les manifestes importent ce registre par leurs widgets (cycle d'imports).
let registry: Readonly<Record<string, WebShortcut>> | null = null;
function shortcutRegistry(): Readonly<Record<string, WebShortcut>> {
  registry ??= Object.assign(
    {},
    CORE_SHORTCUTS,
    ...WEB_MODULES.map((module) => module.shortcuts ?? {})
  ) as Record<string, WebShortcut>;
  return registry;
}

/** Libelle, icone et lien d'un raccourci affiche ; null pour une cle inconnue du web. */
export function shortcutView(shortcut: HomeShortcutView): WebShortcut | null {
  if (shortcut.kind === "tag") {
    return { label: shortcut.name, icon: "tag", path: `recipes?tag=${shortcut.tagId}` };
  }
  return shortcutRegistry()[shortcut.id] ?? null;
}

/** Identite d'un raccourci dans un reglage (un tag par son id). */
export function shortcutKey(shortcut: HomeShortcut): string {
  return shortcut.kind === "tag" ? `tag:${shortcut.tagId}` : `${shortcut.kind}:${shortcut.id}`;
}
