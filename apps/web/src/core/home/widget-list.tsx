// Widgets d'un accueil, dans l'ordre choisi [D193]. Dans un groupe, l'en-tete entier
// (titre et chevron) ouvre la page du module, le meme pour tous les widgets [D236].
// Un bloc sans en-tete (raccourcis) prend toute la largeur.
import type { HomeWidget } from "@fm/shared";
import { Link } from "react-router";

import type { HomeScope, WebWidget } from "../../app/registry.ts";
import { cx } from "../../ui/cx.ts";
import { Icon } from "../../ui/icon.tsx";
import { HOME_WIDGETS, widgetTitle } from "./widgets.ts";

/**
 * Widgets a elargir en bureau (deux colonnes) : le dernier d'une suite impaire, pour
 * ne pas laisser de colonne vide avant un bloc pleine largeur ou en fin de page [R15].
 */
function wideKeys(views: readonly { key: string; view: WebWidget }[]): Set<string> {
  const wide = new Set<string>();
  let run: string[] = [];
  const close = () => {
    if (run.length % 2 === 1) wide.add(run.at(-1) ?? "");
    run = [];
  };
  for (const { key, view } of views) {
    if (view.bare) close();
    else run.push(key);
  }
  close();
  return wide;
}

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
  const shown = widgets.flatMap((widget) => {
    const view = HOME_WIDGETS[widget.key];
    return view ? [{ ...widget, view }] : [];
  });
  const wide = wideKeys(shown);
  return (
    <div className="fm-home-widgets">
      {shown.map(({ key, data, view }) => {
        if (view.bare) {
          return (
            <div key={key} className="fm-home-wide">
              <view.Component data={data} scope={scope} />
            </div>
          );
        }
        const id = `widget-${key.replace(".", "-")}`;
        const title = widgetTitle(view, scope);
        // La region porte le titre seul ; le lien d'en-tete dit aussi le compteur.
        const label = <span id={id}>{title}</span>;
        const count = spaceId ? view.count?.(data) : null;
        return (
          <section
            key={key}
            aria-labelledby={id}
            className={cx(
              "fm-stack rounded-lg border border-line bg-surface-raised p-4",
              wide.has(key) && "fm-home-wide"
            )}
          >
            <h2 className="m-0 font-display text-base font-semibold">
              {spaceId && view.path ? (
                <Link
                  to={`/s/${spaceId}/${view.path}`}
                  className="fm-widget-head text-ink no-underline"
                >
                  {label}
                  {count ? (
                    <>
                      {" "}
                      <span className="fm-widget-count">{count}</span>
                    </>
                  ) : null}
                  <Icon name="chevron-right" className="text-ink-muted" />
                </Link>
              ) : (
                label
              )}
            </h2>
            <view.Component data={data} scope={scope} />
          </section>
        );
      })}
    </div>
  );
}
