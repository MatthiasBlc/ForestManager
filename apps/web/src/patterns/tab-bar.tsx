// TabBar (mobile, D131, D240) : les modules de l'espace en onglets, puis "Plus" qui
// ouvre les modules restants en feuille ; sans reste, pas de "Plus".
import { Link } from "react-router";

import { Icon } from "../ui/icon.tsx";
import type { NavItem } from "./nav-item.ts";

/** Places de la barre, "Plus" compris. */
export const TAB_MAX = 5;

export function TabBar({
  items,
  activeId,
  more = [],
  onMore,
}: {
  /** Onglets, deja limites par la navigation. */
  items: readonly NavItem[];
  activeId?: string;
  /** Modules ranges dans "Plus" ; vide : pas de bouton. */
  more?: readonly NavItem[];
  onMore?: () => void;
}) {
  const moreActive = more.some((item) => item.id === activeId);
  return (
    <nav className="fm-tabbar" aria-label="Navigation">
      {items.map((item) => (
        <Link key={item.id} to={item.to} aria-current={item.id === activeId ? "page" : undefined}>
          <Icon name={item.icon} />
          {item.label}
        </Link>
      ))}
      {more.length > 0 ? (
        <button
          type="button"
          aria-current={moreActive ? "page" : undefined}
          aria-haspopup="dialog"
          onClick={onMore}
        >
          <Icon name="more" />
          Plus
        </button>
      ) : null}
    </nav>
  );
}
