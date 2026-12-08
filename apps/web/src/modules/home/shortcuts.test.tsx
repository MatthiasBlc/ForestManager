// Raccourcis de l'accueil d'un groupe [D236] : bloc sans en-tete (liens de 44 px vers
// l'action ou la page), choisis dans "Personnaliser l'accueil" par le crayon de la
// ligne "Raccourcis", dans la meme feuille avec retour : monter, descendre, retirer,
// ajouter une action, une page ou un tag. Les raccourcis caches sont gardes.
import type { HomeShortcut, SpaceDetail, SpaceHomeLayout, SpaceHomeResponse } from "@fm/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { App } from "../../app/App.tsx";
import { axeViolations } from "../../test/axe.ts";
import { buildMe, buildPersonalSpace, buildSpaceDetail } from "../../test/fixtures.ts";
import { renderWithProviders } from "../../test/render.tsx";
import { server } from "../../test/server.ts";
import { mockSession } from "../../test/session.ts";

const QUICK = "00000000-0000-4000-8000-00000000a001";
const WINTER = "00000000-0000-4000-8000-00000000a002";
const MOMENT = "00000000-0000-4000-8000-00000000f001";
const TAG_NAMES: Record<string, string> = { [QUICK]: "Rapide", [WINTER]: "Hiver" };

const CHOICES: SpaceHomeResponse["shortcutChoices"] = [
  { kind: "action", id: "core.invite" },
  { kind: "action", id: "recipes.add" },
  { kind: "action", id: "recipes.add-mine" },
  { kind: "action", id: "meal-plan.generate" },
  { kind: "action", id: "shopping.from-plan" },
  { kind: "page", id: "core.members" },
  { kind: "page", id: "core.activity" },
  { kind: "page", id: "meal-plan.ideas" },
  { kind: "page", id: "meal-plan.profiles" },
  { kind: "page", id: "core.settings" },
];

const DEFAULT: HomeShortcut[] = [
  { kind: "action", id: "recipes.add" },
  { kind: "action", id: "shopping.from-plan" },
  { kind: "action", id: "meal-plan.generate" },
];

function famille(): SpaceDetail {
  return buildSpaceDetail({
    name: "Famille",
    modules: [
      { code: "home", sortOrder: 0 },
      { code: "meal-plan", sortOrder: 1 },
      { code: "recipes", sortOrder: 2 },
      { code: "shopping", sortOrder: 3 },
    ],
  });
}

/**
 * Faux GET/PUT /spaces/:id/home : les raccourcis affiches sont ceux du reglage permis
 * par `choices` (les autres sont caches), et les tags connus.
 */
function shortcutsServer(
  space: SpaceDetail,
  {
    shortcuts = DEFAULT,
    choices = CHOICES,
  }: { shortcuts?: HomeShortcut[]; choices?: typeof CHOICES } = {}
) {
  let layout: SpaceHomeLayout = { widgets: ["home.shortcuts", "recipes.recent"], shortcuts };
  const puts: (SpaceHomeLayout | null)[] = [];
  const allowed = new Set(choices.map((c) => `${c.kind}:${c.id}`));
  const body = (): SpaceHomeResponse => ({
    widgets: layout.widgets.map((key) => ({
      key,
      data: key === "home.shortcuts" ? { shortcuts: visible() } : { recipes: [] },
    })),
    available: [
      { key: "home.shortcuts", default: true },
      { key: "recipes.recent", default: true },
    ],
    custom: puts.length > 0,
    layout,
    proposed: false,
    matchesStart: true,
    shortcuts: visible(),
    shortcutChoices: choices,
  });
  const visible = (): SpaceHomeResponse["shortcuts"] =>
    layout.shortcuts.flatMap((s): SpaceHomeResponse["shortcuts"] => {
      if (s.kind === "tag") {
        const name = TAG_NAMES[s.tagId];
        return name ? [{ ...s, name }] : [];
      }
      return allowed.has(`${s.kind}:${s.id}`) ? [s] : [];
    });
  server.use(
    http.get(`/api/v1/spaces/${space.id}/home`, () => HttpResponse.json(body())),
    http.put(`/api/v1/spaces/${space.id}/home`, async ({ request }) => {
      const { layout: next } = (await request.json()) as { layout: SpaceHomeLayout | null };
      puts.push(next);
      if (next) layout = next;
      return HttpResponse.json(body());
    }),
    http.get(`/api/v1/spaces/${space.id}/recipes/tag-catalog`, () =>
      HttpResponse.json({
        families: [{ id: MOMENT, scope: "GLOBAL", name: "Moment" }],
        tags: [
          { id: QUICK, scope: "SPACE", name: "Rapide", familyId: null, recipeCount: 4 },
          { id: WINTER, scope: "GLOBAL", name: "Hiver", familyId: MOMENT, recipeCount: 2 },
        ],
      })
    )
  );
  return { puts };
}

function renderHome(options: Parameters<typeof shortcutsServer>[1] = {}) {
  const space = famille();
  const me = buildMe();
  mockSession({ me, spaces: [buildPersonalSpace(me), space] });
  const { puts } = shortcutsServer(space, options);
  return { space, puts, ...renderWithProviders(<App />, { route: `/s/${space.id}/home` }) };
}

async function openChooser(user: ReturnType<typeof renderHome>["user"]) {
  await user.click(await screen.findByRole("button", { name: "Personnaliser l'accueil" }));
  const sheet = await screen.findByRole("dialog", { name: "Personnaliser l'accueil" });
  await user.click(within(sheet).getByRole("button", { name: "Choisir les raccourcis" }));
  return screen.findByRole("dialog", { name: "Raccourcis" });
}

describe("raccourcis de l'accueil d'un groupe (D236)", () => {
  it("bloc sans titre : un lien par raccourci, vers l'action ou la page", async () => {
    const { space, container } = renderHome({
      shortcuts: [
        { kind: "action", id: "core.invite" },
        ...DEFAULT,
        { kind: "tag", tagId: QUICK },
        { kind: "page", id: "meal-plan.ideas" },
      ],
    });
    const nav = await screen.findByRole("navigation", { name: "Raccourcis" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Inviter", `/s/${space.id}/members?invite=1`],
      ["Nouvelle recette", `/s/${space.id}/recipes?add=1`],
      ["Remplir la liste", `/s/${space.id}/shopping?fromPlan=1`],
      ["Générer le planning", `/s/${space.id}/meal-plan?generate=1`],
      ["Rapide", `/s/${space.id}/recipes?tag=${QUICK}`],
      ["Idées de repas", `/s/${space.id}/meal-plan/ideas`],
    ]);
    // Pas un widget a titre : les titres de la page sont ceux des autres widgets.
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Récemment ajoutées",
    ]);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("aucun raccourci affiche : pas de bloc", async () => {
    renderHome({ shortcuts: [] });
    await screen.findByRole("region", { name: "Récemment ajoutées" });
    expect(screen.queryByRole("navigation", { name: "Raccourcis" })).toBeNull();
  });

  it("la ligne Raccourcis compte les choisis ; le crayon ouvre le choix dans la meme feuille, avec retour", async () => {
    const { user } = renderHome();
    await user.click(await screen.findByRole("button", { name: "Personnaliser l'accueil" }));
    const sheet = await screen.findByRole("dialog", { name: "Personnaliser l'accueil" });
    expect(within(sheet).getByRole("switch", { name: "Raccourcis" })).toBeChecked();
    expect(within(sheet).getByText("3 sur 8")).toBeInTheDocument();

    await user.click(within(sheet).getByRole("button", { name: "Choisir les raccourcis" }));
    const chooser = await screen.findByRole("dialog", { name: "Raccourcis" });
    expect(within(chooser).getByText("3 choisis sur 8.")).toBeInTheDocument();
    const chosen = within(chooser).getByRole("list", { name: "Raccourcis choisis" });
    expect(
      within(chosen)
        .getAllByRole("listitem")
        .map((item) => item.textContent)
    ).toEqual(["Nouvelle recette", "Remplir la liste", "Générer le planning"]);
    // Choisis : ni en action ni en page a ajouter.
    const actions = within(chooser).getByRole("group", { name: "Ajouter une action" });
    expect(
      within(actions)
        .getAllByRole("button")
        .map((b) => b.textContent)
    ).toEqual(["Inviter", "Ajouter mes recettes"]);
    const pages = within(chooser).getByRole("group", { name: "Ajouter une page" });
    expect(
      within(pages)
        .getAllByRole("button")
        .map((b) => b.textContent)
    ).toEqual(["Membres", "Activité", "Idées de repas", "Profils", "Réglages"]);

    await user.click(within(chooser).getByRole("button", { name: "Retour" }));
    expect(
      await screen.findByRole("dialog", { name: "Personnaliser l'accueil" })
    ).toBeInTheDocument();
  });

  it("monter, retirer, ajouter une page : chaque geste enregistre le reglage", async () => {
    const { user, puts } = renderHome();
    const chooser = await openChooser(user);

    await user.click(within(chooser).getByRole("button", { name: "Monter Remplir la liste" }));
    await waitFor(() => {
      expect(puts.at(-1)?.shortcuts).toEqual([DEFAULT[1], DEFAULT[0], DEFAULT[2]]);
    });
    expect(puts.at(-1)?.widgets).toEqual(["home.shortcuts", "recipes.recent"]);

    await user.click(within(chooser).getByRole("button", { name: "Retirer Nouvelle recette" }));
    await waitFor(() => {
      expect(puts.at(-1)?.shortcuts).toEqual([DEFAULT[1], DEFAULT[2]]);
    });

    const pages = within(chooser).getByRole("group", { name: "Ajouter une page" });
    await user.click(within(pages).getByRole("button", { name: "Membres" }));
    await waitFor(() => {
      expect(puts.at(-1)?.shortcuts).toEqual([
        DEFAULT[1],
        DEFAULT[2],
        { kind: "page", id: "core.members" },
      ]);
    });
    // La page derriere la feuille suit.
    const nav = await screen.findByRole("navigation", { name: "Raccourcis", hidden: true });
    await waitFor(() => {
      expect(within(nav).getAllByRole("link", { hidden: true }).at(-1)).toHaveTextContent(
        "Membres"
      );
    });
  });

  it("ajouter un tag : catalogue de l'espace par famille, sans ceux deja choisis", async () => {
    const { user, puts } = renderHome({ shortcuts: [{ kind: "tag", tagId: QUICK }] });
    const chooser = await openChooser(user);
    const select = within(chooser).getByRole("combobox", { name: "Ajouter un tag" });
    await waitFor(() => {
      expect(within(select).getByRole("option", { name: "Hiver" })).toBeInTheDocument();
    });
    expect(within(select).queryByRole("option", { name: "Rapide" })).toBeNull();
    expect(within(select).getByRole("group", { name: "Moment" })).toBeInTheDocument();

    await user.selectOptions(select, WINTER);
    await waitFor(() => {
      expect(puts.at(-1)?.shortcuts).toEqual([
        { kind: "tag", tagId: QUICK },
        { kind: "tag", tagId: WINTER },
      ]);
    });
  });

  it("un raccourci cache (sans droit) est garde ; il cede sa place quand la liste est pleine", async () => {
    const hidden: HomeShortcut = { kind: "action", id: "meal-plan.generate" };
    const choices = CHOICES.filter((c) => c.id !== "meal-plan.generate");
    const shown: HomeShortcut[] = [
      { kind: "action", id: "recipes.add" },
      { kind: "action", id: "recipes.add-mine" },
      { kind: "action", id: "shopping.from-plan" },
      { kind: "page", id: "core.members" },
      { kind: "page", id: "core.activity" },
      { kind: "page", id: "meal-plan.ideas" },
    ];
    const { user, puts } = renderHome({
      shortcuts: [shown[0]!, hidden, ...shown.slice(1)],
      choices,
    });
    const chooser = await openChooser(user);
    expect(within(chooser).getByText("6 choisis sur 8.")).toBeInTheDocument();

    const pages = within(chooser).getByRole("group", { name: "Ajouter une page" });
    await user.click(within(pages).getByRole("button", { name: "Profils" }));
    await waitFor(() => {
      expect(puts.at(-1)?.shortcuts).toEqual([
        shown[0],
        hidden,
        ...shown.slice(1),
        { kind: "page", id: "meal-plan.profiles" },
      ]);
    });
    // 8 au plus : le cache laisse sa place au nouveau.
    await user.click(within(pages).getByRole("button", { name: "Réglages" }));
    await waitFor(() => {
      expect(puts.at(-1)?.shortcuts).toEqual([
        ...shown,
        { kind: "page", id: "meal-plan.profiles" },
        { kind: "page", id: "core.settings" },
      ]);
    });
    // Plein : on retire avant d'ajouter.
    expect(await within(chooser).findByText("8 choisis sur 8.")).toBeInTheDocument();
    expect(within(chooser).getByRole("button", { name: "Inviter" })).toBeDisabled();
    expect(within(chooser).getByRole("combobox", { name: "Ajouter un tag" })).toBeDisabled();
  });
});
