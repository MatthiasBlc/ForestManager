// Navigation d'un espace : entrees du socle et des modules actifs, partagees
// entre la barre du module (bureau), les onglets du bas et la feuille de l'espace
// (mobile). Une regle : la barre du bas pour les modules, le nom de l'espace pour
// l'espace [D95, D240].
import type { SpaceDetail } from "@fm/shared";

import type { WebModule } from "../../app/registry.ts";
import type { NavItem } from "../../patterns/nav-item.ts";
import { TAB_MAX } from "../../patterns/tab-bar.tsx";

export interface SpaceNavigation {
  /** Toutes les entrees, dans l'ordre (barre du module). */
  items: NavItem[];
  /** Onglets du bas, des modules seulement : 5 au plus, ou 4 suivis de "Plus". */
  tabs: NavItem[];
  /** Modules ranges dans "Plus" (vide : pas de bouton "Plus"). */
  more: NavItem[];
  /** Pages de l'espace (Membres, Activite, Reglages), dans la feuille de l'espace. */
  pages: NavItem[];
}

export function buildNavigation(
  space: SpaceDetail,
  modules: readonly WebModule[]
): SpaceNavigation {
  const base = `/s/${space.id}`;
  const byCode = new Map(modules.map((m) => [m.code, m]));
  const moduleItems: NavItem[] = [...space.modules]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .flatMap((active) => byCode.get(active.code)?.nav(space.kind) ?? [])
    .map((entry) => ({
      id: entry.id,
      label: entry.label,
      icon: entry.icon,
      to: `${base}/${entry.path}`,
    }));

  const home: NavItem = { id: "home", label: "Accueil", icon: "home", to: `${base}/home` };
  const members: NavItem = {
    id: "members",
    label: "Membres",
    icon: "users",
    to: `${base}/members`,
  };
  const activity: NavItem = {
    id: "activity",
    label: "Activité",
    icon: "history",
    to: `${base}/activity`,
  };
  const settings: NavItem = {
    id: "settings",
    label: "Réglages",
    icon: "settings",
    to: `${base}/settings`,
  };

  const primary = space.kind === "PERSONAL" ? [home, ...moduleItems] : moduleItems;
  const pages = space.kind === "PERSONAL" ? [settings] : [members, activity, settings];
  // Six modules et plus : "Plus" prend la derniere place de la barre.
  const shown = primary.length > TAB_MAX ? TAB_MAX - 1 : TAB_MAX;
  return {
    items: [...primary, ...pages],
    tabs: primary.slice(0, shown),
    more: primary.slice(shown),
    pages,
  };
}
