// Widgets d'un accueil, dans l'ordre choisi [D193]. Dans un groupe, l'en-tete entier
// (titre et chevron) ouvre la page du module, le meme pour tous les widgets [D236].
import type { HomeWidget } from "@fm/shared";
import { Link } from "react-router";

import type { HomeScope } from "../../app/registry.ts";
import { Icon } from "../../ui/icon.tsx";
import { HOME_WIDGETS, widgetTitle } from "./widgets.ts";

export function WidgetList({
  widgets,
  scope,
  spaceId,
}: {
  widgets: readonly HomeWidget[];
  scope: HomeScope;
  /** Groupe affiche (accueil d'un groupe) : cible des liens d'en-tete. */
  spaceId?: string;
}) {
  return (
    <div className="fm-home-widgets">
      {widgets.map((widget) => {
        const view = HOME_WIDGETS[widget.key];
        if (!view) return null;
        const id = `widget-${widget.key.replace(".", "-")}`;
        const title = widgetTitle(view, scope);
        return (
          <section
            key={widget.key}
            aria-labelledby={id}
            className="fm-stack rounded-lg border border-line bg-surface-raised p-4"
          >
            <h2 id={id} className="m-0 font-display text-base font-semibold">
              {spaceId && view.path ? (
                <Link
                  to={`/s/${spaceId}/${view.path}`}
                  className="fm-widget-head text-ink no-underline"
                >
                  {title}
                  <Icon name="chevron-right" className="text-ink-muted" />
                </Link>
              ) : (
                title
              )}
            </h2>
            <view.Component data={widget.data} scope={scope} />
          </section>
        );
      })}
    </div>
  );
}
