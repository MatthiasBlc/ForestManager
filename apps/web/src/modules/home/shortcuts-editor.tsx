// Choix des raccourcis [D236], vue de "Personnaliser l'accueil" : les choisis (monter,
// descendre, retirer), puis les actions, pages et tags a ajouter. 8 au plus. Les
// raccourcis caches (sans droit, module eteint, tag supprime) restent dans le reglage ;
// quand il est plein, le premier cache cede sa place au nouveau.
import {
  MAX_HOME_SHORTCUTS,
  tagCatalogSchema,
  type HomeShortcut,
  type HomeShortcutView,
  type SpaceHomeResponse,
  type TagCatalog,
} from "@fm/shared";
import { queryOptions, useMutation, useQuery } from "@tanstack/react-query";
import { useId, type ReactNode } from "react";

import { shortcutKey, shortcutView } from "../../core/home/shortcuts.ts";
import { errorMessage } from "../../i18n/index.ts";
import { api } from "../../lib/api.ts";
import { useWriteGuard } from "../../pwa/use-write-guard.ts";
import { IconButton } from "../../ui/button.tsx";
import { Icon } from "../../ui/icon.tsx";
import { useToast } from "../../ui/use-toast.ts";

/** Catalogue des tags de l'espace (meme cle que le module Recettes, sans l'importer). */
function tagCatalogQuery(spaceId: string) {
  return queryOptions({
    queryKey: ["spaces", spaceId, "recipes", "tag-catalog"],
    queryFn: () => api.get(`/spaces/${spaceId}/recipes/tag-catalog`, tagCatalogSchema),
  });
}

/** Tags pas encore choisis, par famille dans l'ordre du catalogue ; "Autres" en dernier. */
function tagGroups(catalog: TagCatalog, taken: ReadonlySet<string>) {
  const free = catalog.tags.filter((tag) => !taken.has(`tag:${tag.id}`));
  const groups = [
    ...catalog.families.map((family) => ({
      label: family.name,
      tags: free.filter((tag) => tag.familyId === family.id),
    })),
    {
      label: "Autres",
      tags: free.filter((tag) => !catalog.families.some((f) => f.id === tag.familyId)),
    },
  ];
  return groups.filter((group) => group.tags.length > 0);
}

function AddGroup({ label, children }: { label: string; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="fm-stack gap-2">
      <h3 id={id} className="fm-shortcut-group">
        {label}
      </h3>
      {children}
    </div>
  );
}

export function ShortcutsEditor({
  spaceId,
  layout,
  shown,
  choices,
  onSave,
}: {
  spaceId: string;
  /** Reglage suivi, raccourcis caches compris. */
  layout: SpaceHomeResponse["layout"];
  /** Raccourcis qui s'affichent, dans l'ordre (tags avec leur nom). */
  shown: readonly HomeShortcutView[];
  /** Actions et pages permises ici. */
  choices: SpaceHomeResponse["shortcutChoices"];
  onSave: (shortcuts: HomeShortcut[]) => Promise<unknown>;
}) {
  const toast = useToast();
  const tagSelect = useId();
  const catalog = useQuery(tagCatalogQuery(spaceId));
  const save = useMutation({
    mutationFn: onSave,
    onError: (error) => toast(errorMessage(error), { tone: "danger" }),
  });

  const chosen = layout.shortcuts;
  const taken = new Set(chosen.map(shortcutKey));
  const visible = new Set(shown.map(shortcutKey));
  const full = shown.length >= MAX_HOME_SHORTCUTS;
  const guard = useWriteGuard();
  const busy = save.isPending || guard.disabled === true;

  const rows = shown.flatMap((shortcut) => {
    const view = shortcutView(shortcut);
    return view ? [{ key: shortcutKey(shortcut), view }] : [];
  });
  const free = (kind: "action" | "page") =>
    choices.flatMap((choice) => {
      const view = choice.kind === kind ? shortcutView(choice) : null;
      return view && !taken.has(shortcutKey(choice)) ? [{ choice, view }] : [];
    });

  // Echange avec le voisin visible : un raccourci cache entre les deux ne bloque pas le geste.
  const move = (key: string, step: -1 | 1) => {
    const keys = rows.map((row) => row.key);
    const other = keys[keys.indexOf(key) + step];
    if (other === undefined) return;
    const next = chosen.map((s) => {
      const k = shortcutKey(s);
      if (k === key) return chosen.find((c) => shortcutKey(c) === other) ?? s;
      if (k === other) return chosen.find((c) => shortcutKey(c) === key) ?? s;
      return s;
    });
    save.mutate(next);
  };
  const remove = (key: string) => {
    save.mutate(chosen.filter((s) => shortcutKey(s) !== key));
  };
  const add = (shortcut: HomeShortcut) => {
    const next = [...chosen, shortcut];
    while (next.length > MAX_HOME_SHORTCUTS) {
      const hidden = next.findIndex((s) => !visible.has(shortcutKey(s)) && s !== shortcut);
      if (hidden < 0) return;
      next.splice(hidden, 1);
    }
    save.mutate(next);
  };

  const actions = free("action");
  const pages = free("page");
  const groups = catalog.data ? tagGroups(catalog.data, taken) : [];

  return (
    <div className="fm-stack">
      <p className="m-0 text-sm text-ink-muted">
        {`${String(shown.length)} ${shown.length > 1 ? "choisis" : "choisi"} sur ${String(MAX_HOME_SHORTCUTS)}.`}
      </p>
      {rows.length > 0 ? (
        <ul className="fm-stack gap-0" aria-label="Raccourcis choisis">
          {rows.map(({ key, view }, at) => (
            <li key={key} className="fm-shortcut-row">
              <Icon name={view.icon} className="text-accent-text" />
              <span className="grow">{view.label}</span>
              <IconButton
                icon="arrow-up"
                label={`Monter ${view.label}`}
                disabled={at === 0 || busy}
                onClick={() => {
                  move(key, -1);
                }}
              />
              <IconButton
                icon="arrow-down"
                label={`Descendre ${view.label}`}
                disabled={at === rows.length - 1 || busy}
                onClick={() => {
                  move(key, 1);
                }}
              />
              <IconButton
                icon="x"
                label={`Retirer ${view.label}`}
                disabled={busy}
                onClick={() => {
                  remove(key);
                }}
              />
            </li>
          ))}
        </ul>
      ) : null}
      {actions.length > 0 ? (
        <AddGroup label="Ajouter une action">
          <div className="flex flex-wrap gap-2">
            {actions.map(({ choice, view }) => (
              <button
                key={choice.id}
                type="button"
                className="fm-chip fm-chip-add"
                disabled={full || busy}
                onClick={() => {
                  add(choice);
                }}
              >
                <Icon name={view.icon} />
                {view.label}
              </button>
            ))}
          </div>
        </AddGroup>
      ) : null}
      {pages.length > 0 ? (
        <AddGroup label="Ajouter une page">
          <div className="flex flex-wrap gap-2">
            {pages.map(({ choice, view }) => (
              <button
                key={choice.id}
                type="button"
                className="fm-chip fm-chip-add"
                disabled={full || busy}
                onClick={() => {
                  add(choice);
                }}
              >
                <Icon name={view.icon} />
                {view.label}
              </button>
            ))}
          </div>
        </AddGroup>
      ) : null}
      {groups.length > 0 ? (
        <div className="fm-stack gap-2">
          <label htmlFor={tagSelect} className="fm-shortcut-group">
            Ajouter un tag
          </label>
          <select
            id={tagSelect}
            className="fm-input"
            value=""
            disabled={full || busy}
            onChange={(event) => {
              if (event.target.value) add({ kind: "tag", tagId: event.target.value });
            }}
          >
            <option value="">Choisir un tag</option>
            {groups.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.tags.map((tag) => (
                  <option key={tag.id} value={tag.id}>
                    {tag.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      ) : null}
    </div>
  );
}
