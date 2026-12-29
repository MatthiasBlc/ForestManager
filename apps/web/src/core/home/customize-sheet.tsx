// Feuille "Personnaliser l'accueil" [D193] : un interrupteur par widget, monter /
// descendre, "Retablir par defaut". Chaque changement est enregistre (D115). Sert
// l'accueil perso et celui d'un groupe [D236], qui y ajoute "Proposer a tout l'espace"
// et le choix des raccourcis : un crayon sur leur ligne, une vue de la meme feuille.
import type { HomeResponse } from "@fm/shared";
import { useMutation } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

import type { HomeScope } from "../../app/registry.ts";
import { errorMessage } from "../../i18n/index.ts";
import { useWriteGuard } from "../../pwa/use-write-guard.ts";
import { Button, IconButton } from "../../ui/button.tsx";
import { Switch } from "../../ui/controls.tsx";
import { Sheet, SheetFooter } from "../../ui/sheet.tsx";
import { useToast } from "../../ui/use-toast.ts";
import { HOME_WIDGETS, widgetTitle } from "./widgets.ts";

/** Reglage d'un widget dans une vue de la feuille, ouverte par un crayon sur sa ligne. */
export interface RowEditor {
  /** Sous le nom de la ligne ("3 sur 8"). */
  hint: string;
  /** Nom du crayon ("Choisir les raccourcis"). */
  editLabel: string;
  /** Titre de la vue. */
  title: string;
  content: ReactNode;
}

export function CustomizeSheet({
  open,
  onClose,
  home,
  chosen,
  scope,
  onSave,
  actions,
  editors = {},
}: {
  open: boolean;
  onClose: () => void;
  home: HomeResponse;
  /** Reglage suivi, dans l'ordre ; peut contenir des widgets indisponibles, gardes tels quels. */
  chosen: readonly string[];
  scope: HomeScope;
  /** Enregistre la liste choisie (null = defaut) et met l'accueil a jour. */
  onSave: (widgets: string[] | null) => Promise<unknown>;
  /** Boutons de pied en plus, avant "Retablir par defaut". */
  actions?: ReactNode;
  /** Widgets reglables dans une vue de la feuille, par cle. */
  editors?: Readonly<Record<string, RowEditor>>;
}) {
  const guard = useWriteGuard();
  const [view, setView] = useState<string | null>(null);
  const editor = view ? editors[view] : undefined;
  const close = () => {
    setView(null);
    onClose();
  };
  const toast = useToast();
  const save = useMutation({
    mutationFn: onSave,
    onError: (error) => toast(errorMessage(error), { tone: "danger" }),
  });

  const known = home.available.map((widget) => widget.key).filter((key) => HOME_WIDGETS[key]);
  // Visibles ici : choisis et utilisables, dans leur ordre ; puis les autres, ordre du registre.
  const shown = chosen.filter((key) => known.includes(key));
  const rows = [...shown, ...known.filter((key) => !shown.includes(key))];

  const toggle = (key: string, on: boolean) => {
    save.mutate(on ? [...chosen, key] : chosen.filter((k) => k !== key));
  };
  // Echange avec le voisin visible : un widget cache entre les deux ne bloque pas le geste.
  const move = (key: string, step: -1 | 1) => {
    const other = shown[shown.indexOf(key) + step];
    if (other === undefined) return;
    const next = [...chosen];
    next[chosen.indexOf(key)] = other;
    next[chosen.indexOf(other)] = key;
    save.mutate(next);
  };

  if (editor) {
    return (
      <Sheet
        open={open}
        onClose={close}
        title={editor.title}
        onBack={() => {
          setView(null);
        }}
      >
        {editor.content}
      </Sheet>
    );
  }

  return (
    <Sheet open={open} onClose={close} title="Personnaliser l'accueil">
      <ul className="fm-stack" aria-label="Widgets">
        {rows.map((key) => {
          const widget = HOME_WIDGETS[key];
          const title = widget ? widgetTitle(widget, scope) : key;
          const at = shown.indexOf(key);
          const rowEditor = editors[key];
          return (
            <li key={key} className="flex items-center gap-2">
              <div className="grow">
                <Switch
                  label={title}
                  checked={at >= 0}
                  disabled={save.isPending || guard.disabled}
                  onChange={(on) => toggle(key, on)}
                />
                {rowEditor ? <small className="fm-switch-hint">{rowEditor.hint}</small> : null}
              </div>
              {rowEditor ? (
                <IconButton
                  icon="pencil"
                  label={rowEditor.editLabel}
                  onClick={() => {
                    setView(key);
                  }}
                />
              ) : null}
              <IconButton
                icon="arrow-up"
                label={`Monter ${title}`}
                {...guard}
                disabled={at <= 0 || save.isPending || guard.disabled}
                onClick={() => move(key, -1)}
              />
              <IconButton
                icon="arrow-down"
                label={`Descendre ${title}`}
                {...guard}
                disabled={at < 0 || at >= shown.length - 1 || save.isPending || guard.disabled}
                onClick={() => move(key, 1)}
              />
            </li>
          );
        })}
      </ul>
      <SheetFooter>
        {/* En colonne : "Proposer a tout l'espace" au-dessus de "Retablir par defaut". */}
        <div className="fm-stack w-full gap-2">
          {actions}
          <Button
            block
            {...guard}
            disabled={!home.custom || save.isPending || guard.disabled}
            onClick={() => save.mutate(null)}
          >
            Rétablir par défaut
          </Button>
        </div>
      </SheetFooter>
    </Sheet>
  );
}
