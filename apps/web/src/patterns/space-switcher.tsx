// SpaceSwitcher (mobile, D130, D240) : la feuille ouverte par le nom de l'espace. Ses
// pages d'abord (Membres, Activite, Reglages), puis "Mon accueil" (D206, D236) et la
// liste des espaces. Aucun sous-menu.
import { Link } from "react-router";

import { cx } from "../ui/cx.ts";
import { Badge } from "../ui/display.tsx";
import { Icon } from "../ui/icon.tsx";
import { Sheet } from "../ui/sheet.tsx";
import type { NavItem } from "./nav-item.ts";
import { SpaceIcon } from "./space-icon.tsx";
import type { SpaceVisual } from "./space-label.ts";
import { useSpaceReorder } from "./space-reorder.ts";

export interface SpaceSwitcherProps {
  open: boolean;
  onClose: () => void;
  personal?: SpaceVisual;
  spaces: readonly SpaceVisual[];
  activeId?: string;
  /** Espace courant : donne son nom a la feuille et ses pages en tete. */
  current?: { name: string; pages: readonly NavItem[]; activePageId?: string | undefined };
  onSelect: (id: string) => void;
  /** Accueil de l'espace perso, en tete de liste. */
  onHome?: () => void;
  onAdd: () => void;
  /** Nouvel ordre des groupes [D218] : appui long puis glisser, ou Alt+fleches. */
  onReorder?: (ids: string[]) => void;
}

export function SpaceSwitcher({
  open,
  onClose,
  personal,
  spaces,
  activeId,
  current,
  onSelect,
  onHome,
  onAdd,
  onReorder,
}: SpaceSwitcherProps) {
  const reorder = useSpaceReorder(spaces, onReorder);
  const row = (space: SpaceVisual, movable = false) => {
    const on = space.id === activeId;
    return (
      <button
        type="button"
        className={cx("fm-option", on && "fm-option-on")}
        aria-current={on ? "true" : undefined}
        onClick={() => onSelect(space.id)}
        {...(movable ? reorder.item(space.id) : {})}
      >
        {/* Pas d'aria-label : le nom accessible est le texte affiche (axe
            label-content-name-mismatch), les espaces separent ses morceaux. */}
        <SpaceIcon space={space} />
        <span className="fm-option-text">
          <b>{space.name}</b>{" "}
          {space.deleting ? (
            <small className="fm-danger-text">
              Suppression dans {space.deleting.daysLeft} <span aria-hidden="true">j</span>
              <span className="sr-only">jours</span>
            </small>
          ) : space.hint ? (
            <small>{space.hint}</small>
          ) : null}
        </span>{" "}
        {space.unread && !space.deleting ? <Badge tone="accent">Nouveau</Badge> : null}
        {on ? <Icon name="check" className="fm-option-go" /> : null}
      </button>
    );
  };
  return (
    <Sheet open={open} onClose={onClose} title={current?.name ?? "Espaces"}>
      <div className="fm-options">
        {current ? (
          <>
            <ul className="fm-options" aria-label="Pages de l'espace">
              {current.pages.map((page) => {
                const on = page.id === current.activePageId;
                return (
                  <li key={page.id}>
                    <Link
                      to={page.to}
                      className={cx("fm-option", on && "fm-option-on")}
                      aria-current={on ? "page" : undefined}
                      onClick={onClose}
                    >
                      <span className="fm-option-icon">
                        <Icon name={page.icon} />
                      </span>
                      <span className="fm-option-text">
                        <b>{page.label}</b>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <h3 className="fm-options-title">Espaces</h3>
          </>
        ) : null}
        {onHome ? (
          <>
            <button type="button" className="fm-option" onClick={onHome}>
              <span className="fm-space fm-space-static fm-space-add">
                <Icon name="home" />
              </span>
              <span className="fm-option-text">
                <b>Mon accueil</b>
              </span>
            </button>
            <hr className="fm-options-sep" />
          </>
        ) : null}
        {personal ? row(personal) : null}
        {personal ? <hr className="fm-options-sep" /> : null}
        {spaces.length > 0 ? (
          <ul className="fm-options" aria-label="Groupes">
            {spaces.map((space) => (
              <li key={space.id}>{row(space, true)}</li>
            ))}
          </ul>
        ) : null}
        <button type="button" className="fm-option fm-option-add" onClick={onAdd}>
          <span className="fm-space fm-space-static fm-space-add">
            <Icon name="plus" />
          </span>
          <span className="fm-option-text">
            <b>Créer ou rejoindre un espace</b>
          </span>
        </button>
        <span className="sr-only" aria-live="polite">
          {reorder.message}
        </span>
      </div>
    </Sheet>
  );
}
