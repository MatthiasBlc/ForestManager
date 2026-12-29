// F-MES-RECETTES (C7c.1) : depuis un espace de groupe, cocher ses recettes nees
// ailleurs et les y partager d'un coup, par reference ; les sous-recettes qui
// suivent sont annoncees avant d'ajouter ; tout ou rien [D203, D208, D26].
import {
  ADD_MINE_MAX,
  addMinePreviewSchema,
  addMineResultSchema,
  type AddMinePreview,
  type RecipeSummary,
} from "@fm/shared";
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useState } from "react";

import { FormAlert } from "../../core/access/auth-layout.tsx";
import { spacesQuery } from "../../core/session/queries.ts";
import { errorMessage } from "../../i18n/index.ts";
import { api, ApiRequestError } from "../../lib/api.ts";
import { useDebounced } from "../../lib/use-debounced.ts";
import { useWriteGuard } from "../../pwa/use-write-guard.ts";
import { Button, IconButton } from "../../ui/button.tsx";
import { Badge, EmptyState, Skeleton } from "../../ui/display.tsx";
import { Sheet, SheetFooter } from "../../ui/sheet.tsx";
import { useToast } from "../../ui/use-toast.ts";
import { CarriedTags } from "./components/carried-tags.tsx";
import { ActiveFilters, FiltersButton, FiltersSheet, type ActiveFilter } from "./filters-sheet.tsx";
import { recipeMeta } from "./format.ts";
import { recipesKey, recipesQuery, tagCatalogQuery, unitsQuery } from "./queries.ts";

const plural = (n: number, one: string, many: string) => (n > 1 ? many : one);

const STALE_SELECTION =
  "Une recette n'est plus disponible : la liste est à jour, vérifie ta sélection.";

export function AddMineSheet({
  open,
  onClose,
  onBack,
  onCreate,
  spaceId,
  spaceName,
}: {
  open: boolean;
  onClose: () => void;
  /** Retour a la feuille "Ajouter une recette". */
  onBack: () => void;
  /** Etat vide : "Creer" ouvre le sous-menu de creation. */
  onCreate: () => void;
  spaceId: string;
  spaceName: string;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [baseOnly, setBaseOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  // Selection dans l'ordre des clics : l'ajout et l'activite gardent cet ordre.
  const [selected, setSelected] = useState<RecipeSummary[]>([]);
  const [withIt, setWithIt] = useState<AddMinePreview["withIt"] | null>(null);
  // Tags d'origine des recettes choisies et ceux decoches [D216].
  const [carry, setCarry] = useState<AddMinePreview["tags"]>([]);
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [alert, setAlert] = useState<string>();
  const q = useDebounced(search.trim());
  const filtered = q !== "" || tagIds.length > 0 || baseOnly;

  const list = useInfiniteQuery({
    ...recipesQuery(spaceId, { mine: true, addable: true, q, tagIds, base: baseOnly }),
    enabled: open,
    placeholderData: keepPreviousData,
  });
  const recipes = list.data?.pages.flatMap((page) => page.data) ?? [];
  // Liste vide sans filtre : "deja toutes ici" ou "pas encore de recette".
  const anyMine = useInfiniteQuery({
    ...recipesQuery(spaceId, { mine: true }),
    enabled: open && list.isSuccess && recipes.length === 0 && !filtered,
  });
  const hasRecipes = (anyMine.data?.pages[0]?.data.length ?? 1) > 0;
  const units = useQuery(unitsQuery);
  const spaces = useQuery(spacesQuery);
  // Tags globaux seulement : mes recettes nees ailleurs n'ont pas les tags de cet espace [D216].
  const catalog = useQuery({ ...tagCatalogQuery(spaceId), enabled: open });
  const tagName = (id: string) => catalog.data?.tags.find((tag) => tag.id === id)?.name ?? "Tag";
  const active: ActiveFilter[] = [
    ...tagIds.map((id) => ({
      key: id,
      label: tagName(id),
      onRemove: () => {
        setTagIds((current) => current.filter((other) => other !== id));
      },
    })),
    ...(baseOnly ? [{ key: "base", label: "Bases", onRemove: () => setBaseOnly(false) }] : []),
  ];

  const reset = () => {
    setSearch("");
    setTagIds([]);
    setBaseOnly(false);
    setSelected([]);
    setWithIt(null);
    setAlert(undefined);
  };
  const close = () => {
    reset();
    onClose();
  };
  const ids = selected.map((recipe) => recipe.id);

  /** Refus tout ou rien : la liste est relue et la selection garde ce qui reste. */
  const onRefused = async (error: unknown) => {
    setWithIt(null);
    if (!(error instanceof ApiRequestError) || error.code !== "RECIPE_001") {
      setAlert(errorMessage(error));
      return;
    }
    setAlert(STALE_SELECTION);
    const fresh = await list.refetch();
    const still = new Set(fresh.data?.pages.flatMap((page) => page.data.map((r) => r.id)) ?? []);
    setSelected((current) => current.filter((recipe) => still.has(recipe.id)));
  };

  const add = useMutation({
    mutationFn: () =>
      api.post(
        `/spaces/${spaceId}/recipes/add-mine`,
        { recipeIds: ids, tagIds: carry.map((t) => t.id).filter((id) => !skipped.has(id)) },
        addMineResultSchema
      ),
    onSuccess: async ({ added }) => {
      const [first] = selected;
      await queryClient.invalidateQueries({ queryKey: recipesKey(spaceId) });
      // Les sous-recettes qui suivent arrivent aussi : le toast les compte [R9].
      const subs = added > 0 ? (withIt ?? []).filter((sub) => sub.included).length : 0;
      const along =
        subs > 0 ? `, avec ${String(subs)} ${plural(subs, "sous-recette", "sous-recettes")}` : "";
      toast(
        (added === 1 && selected.length === 1 && first
          ? `${first.title} ajoutée à ${spaceName}`
          : added === 0
            ? `Déjà dans ${spaceName}`
            : `${String(added)} ${plural(added, "recette ajoutée", "recettes ajoutées")} à ${spaceName}`) +
          along,
        { tone: "success" }
      );
      close();
    },
    onError: onRefused,
  });
  const preview = useMutation({
    mutationFn: () =>
      api.post(
        `/spaces/${spaceId}/recipes/add-mine/preview`,
        { recipeIds: ids },
        addMinePreviewSchema
      ),
    onSuccess: (result) => {
      setCarry(result.tags);
      setSkipped(new Set());
      if (result.withIt.length > 0 || result.tags.length > 0) setWithIt(result.withIt);
      else add.mutate();
    },
    onError: onRefused,
  });
  const guard = useWriteGuard();
  const busy = add.isPending || preview.isPending || guard.disabled === true;
  const n = selected.length;
  const count = `${String(n)} ${plural(n, "recette", "recettes")}`;

  if (withIt) {
    const arriving = withIt.filter((sub) => sub.included);
    const staying = withIt.filter((sub) => !sub.included);
    return (
      <Sheet open={open} onClose={close} title={`Ajouter ${count} à ${spaceName}`}>
        <div className="fm-stack">
          {arriving.length > 0 ? (
            <section className="fm-stack">
              <h3 className="m-0 text-sm font-semibold text-ink-muted">Arrivent avec</h3>
              <ul className="fm-stack m-0 list-none p-0" aria-label="Arrivent avec">
                {arriving.map((sub) => (
                  <li key={sub.id}>{sub.title}</li>
                ))}
              </ul>
            </section>
          ) : null}
          {staying.length > 0 ? (
            <section className="fm-stack">
              <h3 className="m-0 text-sm font-semibold text-ink-muted">Restent dans leur espace</h3>
              <ul className="fm-stack m-0 list-none p-0" aria-label="Restent dans leur espace">
                {staying.map((sub) => (
                  <li key={sub.id}>
                    {sub.title}
                    <small className="block text-ink-muted">
                      Recette d'un autre membre : « non disponible » dans {spaceName}.
                    </small>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <CarriedTags tags={carry} skipped={skipped} onSkipped={setSkipped} target={spaceName} />
          <small className="text-ink-muted">
            Ce sont les mêmes recettes, pas des copies : une modification se voit dans tous tes
            espaces.
          </small>
          <SheetFooter>
            <div className="grid grid-cols-[auto_1fr] gap-2">
              <Button
                onClick={() => {
                  setWithIt(null);
                }}
              >
                Retour
              </Button>
              <Button variant="primary" disabled={busy} onClick={() => add.mutate()}>
                Ajouter
              </Button>
            </div>
          </SheetFooter>
        </div>
      </Sheet>
    );
  }

  let content;
  if (list.isError && !list.data) {
    content = <FormAlert message={errorMessage(list.error)} />;
  } else if (!list.data || !units.data) {
    content = <Skeleton kind="row" count={4} label="Chargement de tes recettes…" />;
  } else if (recipes.length === 0) {
    content = filtered ? (
      <EmptyState icon="search" title="Aucune recette ne correspond" />
    ) : (
      <EmptyState
        title={
          hasRecipes
            ? `Toutes tes recettes sont déjà dans ${spaceName}`
            : "Tu n'as pas encore de recette"
        }
        action={
          <Button variant="primary" icon="plus" onClick={onCreate}>
            Créer
          </Button>
        }
      >
        Crée-en une nouvelle : elle sera visible ici tout de suite.
      </EmptyState>
    );
  } else {
    const full = n >= ADD_MINE_MAX;
    content = (
      <ul className="fm-pick-list">
        {recipes.map((recipe) => {
          const checked = ids.includes(recipe.id);
          const home = spaces.data?.find((space) => space.id === recipe.homeSpaceId);
          const origin = home?.kind === "PERSONAL" ? "Perso" : home?.name;
          return (
            <li key={recipe.id}>
              <label className="fm-pick">
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={!checked && full}
                  onChange={(event) => {
                    const on = event.target.checked;
                    setSelected((current) =>
                      on ? [...current, recipe] : current.filter((r) => r.id !== recipe.id)
                    );
                  }}
                />
                <span className="fm-pick-text">
                  <b>
                    {recipe.title}
                    {recipe.isBase ? (
                      <>
                        {" "}
                        <Badge tone="second">Base</Badge>
                      </>
                    ) : null}
                  </b>
                  <small>
                    {[origin, recipeMeta(recipe, units.data)].filter(Boolean).join(" · ")}
                  </small>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <Sheet open={open} onClose={close} title="Mes recettes à ajouter">
      <div className="fm-stack">
        <div className="flex items-center gap-2">
          <IconButton
            icon="arrow-left"
            label="Retour"
            onClick={() => {
              reset();
              onBack();
            }}
          />
          <input
            type="search"
            className="fm-input min-w-0 flex-1"
            aria-label="Rechercher"
            placeholder="Rechercher"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
            }}
          />
          <FiltersButton
            count={active.length}
            onClick={() => {
              setFiltersOpen(true);
            }}
          />
        </div>
        <ActiveFilters filters={active} />
        {content}
        {list.hasNextPage ? (
          <Button
            className="self-center"
            disabled={list.isFetchingNextPage}
            onClick={() => void list.fetchNextPage()}
          >
            Voir plus
          </Button>
        ) : null}
        <FormAlert message={alert} />
        <SheetFooter>
          <div className="fm-stack fm-pick-foot">
            <div className="fm-pick-count">
              <span>
                {n === 0 ? "Aucune choisie" : `${String(n)} ${plural(n, "choisie", "choisies")}`}
              </span>
              <span>{ADD_MINE_MAX} max</span>
            </div>
            <Button
              variant="primary"
              block
              disabled={n === 0 || busy}
              onClick={() => {
                setAlert(undefined);
                preview.mutate();
              }}
            >
              {n === 0 ? "Choisis au moins une recette" : `Ajouter ${count}`}
            </Button>
          </div>
        </SheetFooter>
      </div>
      <FiltersSheet
        open={filtersOpen}
        onClose={() => {
          setFiltersOpen(false);
        }}
        catalog={catalog.data}
        spaceName={spaceName}
        counts={false}
        include={(tag) => tag.scope === "GLOBAL"}
        tagIds={tagIds}
        onTagIds={setTagIds}
        baseOnly={baseOnly}
        onBaseOnly={setBaseOnly}
        total={list.data?.pages[0]?.total}
        onClear={() => {
          setTagIds([]);
          setBaseOnly(false);
        }}
      />
    </Sheet>
  );
}
