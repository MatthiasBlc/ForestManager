// Bloc "Raccourcis" de l'accueil d'un groupe [D236] : sans en-tete, un lien de 44 px
// par raccourci affiche. Tuiles sur telephone (4 par ligne, moins de 4 se partagent la
// largeur), pastilles sur grand ecran. Rien quand aucun raccourci ne s'affiche.
import { shortcutsWidgetSchema } from "@fm/shared";
import { Link, useParams } from "react-router";

import { shortcutKey, shortcutView } from "../../core/home/shortcuts.ts";
import { cx } from "../../ui/cx.ts";
import { Icon } from "../../ui/icon.tsx";

export function Shortcuts({ data }: { data: Record<string, unknown> }) {
  const { spaceId = "" } = useParams();
  const parsed = shortcutsWidgetSchema.safeParse(data);
  if (!parsed.success) return null;
  const links = parsed.data.shortcuts.flatMap((shortcut) => {
    const view = shortcutView(shortcut);
    return view ? [{ key: shortcutKey(shortcut), ...view }] : [];
  });
  if (links.length === 0) return null;
  return (
    <nav aria-label="Raccourcis">
      <ul className={cx("fm-shortcuts", links.length < 4 && "fm-shortcuts-few")}>
        {links.map((link) => (
          <li key={link.key}>
            <Link to={`/s/${spaceId}/${link.path}`} className="fm-shortcut">
              <Icon name={link.icon} />
              <span>{link.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
