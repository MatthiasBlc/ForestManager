// Accueil d'un groupe [D236] : widgets limites a l'espace (titres courts, en-tete
// lien vers le module, sans nom d'espace), "Personnaliser l'accueil" enregistre son
// reglage, l'OWNER propose ou retire l'accueil de depart, lecture hors ligne.
import type { SpaceDetail, SpaceHomeLayout, SpaceHomeResponse } from "@fm/shared";
import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it } from "vitest";

import { App } from "../../app/App.tsx";
import { buildMe, buildPersonalSpace, buildSpaceDetail } from "../../test/fixtures.ts";
import { renderWithProviders } from "../../test/render.tsx";
import { server } from "../../test/server.ts";
import { mockSession } from "../../test/session.ts";

const RECIPE_ID = "6a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

function isoDay(offset: number): string {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${String(date.getFullYear())}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function setOnline(online: boolean) {
  Object.defineProperty(navigator, "onLine", { configurable: true, get: () => online });
  window.dispatchEvent(new Event(online ? "online" : "offline"));
}

afterEach(() => {
  act(() => {
    setOnline(true);
  });
});

function famille(over: Partial<SpaceDetail> = {}): SpaceDetail {
  return buildSpaceDetail({
    name: "Famille",
    modules: [
      { code: "home", sortOrder: 0 },
      { code: "meal-plan", sortOrder: 1 },
      { code: "recipes", sortOrder: 2 },
    ],
    ...over,
  });
}

function dataOf(space: SpaceDetail, key: string): Record<string, unknown> {
  const ref = { spaceId: space.id, spaceName: space.name };
  switch (key) {
    case "meal-plan.upcoming":
      return {
        spaces: [
          {
            ...ref,
            meals: [
              {
                date: isoDay(1),
                mealTime: "LUNCH",
                title: "Gratin",
                recipeId: RECIPE_ID,
                servings: 6,
              },
            ],
          },
        ],
      };
    case "meal-plan.most-cooked":
      return { recipes: [{ ...ref, id: RECIPE_ID, title: "Dahl corail", count: 9 }] };
    case "recipes.recent":
      return {
        recipes: [
          {
            ...ref,
            id: RECIPE_ID,
            title: "Tarte aux pommes",
            imageUrl: null,
            author: "sam",
            isBase: false,
            adapted: false,
          },
        ],
      };
    default:
      return { events: [] };
  }
}

const AVAILABLE = [
  { key: "meal-plan.upcoming", default: true },
  { key: "recipes.recent", default: true },
  { key: "meal-plan.most-cooked", default: false },
  { key: "core.activity", default: false },
];
const START: SpaceHomeLayout = {
  widgets: ["meal-plan.upcoming", "recipes.recent"],
  shortcuts: [],
};

interface State {
  own: SpaceHomeLayout | null;
  proposed: SpaceHomeLayout | null;
}

/** Faux GET/PUT /spaces/:id/home et PUT /spaces/:id/home/default, avec la regle du depart. */
function spaceHomeServer(space: SpaceDetail, initial: Partial<State> = {}) {
  const state: State = { own: null, proposed: null, ...initial };
  const puts: unknown[] = [];
  const proposals: unknown[] = [];
  const body = (): SpaceHomeResponse => {
    const start = state.proposed ?? START;
    const layout = state.own ?? start;
    return {
      widgets: layout.widgets.map((key) => ({ key, data: dataOf(space, key) })),
      available: AVAILABLE,
      custom: state.own !== null,
      layout,
      proposed: state.proposed !== null,
      matchesStart: JSON.stringify(layout) === JSON.stringify(start),
      shortcuts: [],
      shortcutChoices: [],
    };
  };
  server.use(
    http.get(`/api/v1/spaces/${space.id}/home`, () => HttpResponse.json(body())),
    http.put(`/api/v1/spaces/${space.id}/home`, async ({ request }) => {
      const { layout } = (await request.json()) as { layout: SpaceHomeLayout | null };
      puts.push(layout);
      state.own = layout;
      return HttpResponse.json(body());
    }),
    http.put(`/api/v1/spaces/${space.id}/home/default`, async ({ request }) => {
      const { layout } = (await request.json()) as { layout: SpaceHomeLayout | null };
      proposals.push(layout);
      state.proposed = layout;
      return new HttpResponse(null, { status: 204 });
    })
  );
  return { puts, proposals };
}

function renderSpaceHome(space: SpaceDetail, initial: Partial<State> = {}) {
  const me = buildMe({ username: "matthias" });
  mockSession({ me, spaces: [buildPersonalSpace(me), space] });
  const calls = spaceHomeServer(space, initial);
  return { ...renderWithProviders(<App />, { route: `/s/${space.id}/home` }), ...calls };
}

describe("accueil d'un groupe (D236)", () => {
  it("affiche ses widgets : titres courts, en-tete lien vers le module, sans nom d'espace", async () => {
    const space = famille();
    renderSpaceHome(space, {
      own: { widgets: ["meal-plan.upcoming", "recipes.recent", "core.activity"], shortcuts: [] },
    });
    const meals = await screen.findByRole("region", { name: "Prochains repas" });
    expect(
      screen.getByRole("heading", { level: 1, name: "Accueil de Famille" })
    ).toBeInTheDocument();
    const titles = screen.getAllByRole("heading", { level: 2 });
    expect(titles.map((h) => h.textContent)).toEqual([
      "Prochains repas",
      "Récemment ajoutées",
      "Activité",
    ]);
    expect(within(meals).getByRole("link", { name: "Prochains repas" })).toHaveAttribute(
      "href",
      `/s/${space.id}/meal-plan`
    );
    expect(within(meals).getByRole("link", { name: "Gratin, Demain, midi" })).toBeInTheDocument();
    // L'espace est seul : ni son nom, ni le lien "Planning" par espace de l'accueil perso.
    expect(within(meals).queryByText("Famille")).toBeNull();
    expect(within(meals).queryByRole("link", { name: "Planning de Famille" })).toBeNull();

    const recent = screen.getByRole("region", { name: "Récemment ajoutées" });
    expect(within(recent).getByRole("link", { name: "Récemment ajoutées" })).toHaveAttribute(
      "href",
      `/s/${space.id}/recipes`
    );
    expect(within(recent).getByText("par sam")).toBeInTheDocument();
    const activity = screen.getByRole("region", { name: "Activité" });
    expect(within(activity).getByRole("link", { name: "Activité" })).toHaveAttribute(
      "href",
      `/s/${space.id}/activity`
    );
    expect(within(activity).getByText("Rien de neuf dans l'espace.")).toBeInTheDocument();
  });

  it("espace sans recette : invite a ajouter la premiere", async () => {
    const space = famille();
    const me = buildMe();
    mockSession({ me, spaces: [buildPersonalSpace(me), space] });
    server.use(
      http.get(`/api/v1/spaces/${space.id}/home`, () =>
        HttpResponse.json({
          widgets: [{ key: "recipes.recent", data: { recipes: [] } }],
          available: [{ key: "recipes.recent", default: true }],
          custom: false,
          layout: { widgets: ["recipes.recent"], shortcuts: [] },
          proposed: false,
          matchesStart: true,
          shortcuts: [],
          shortcutChoices: [],
        })
      )
    );
    renderWithProviders(<App />, { route: `/s/${space.id}/home` });
    expect(
      await screen.findByText(
        "Aucune recette pour le moment. Ajoute la première, tout l'espace la verra."
      )
    ).toBeInTheDocument();
  });

  it("personnaliser enregistre son reglage, raccourcis gardes ; retablir suit le depart", async () => {
    const space = famille({ myRole: "MEMBER" });
    const { user, puts } = renderSpaceHome(space);
    await user.click(await screen.findByRole("button", { name: "Personnaliser l'accueil" }));
    const sheet = await screen.findByRole("dialog", { name: "Personnaliser l'accueil" });
    expect(within(sheet).getByRole("button", { name: "Rétablir par défaut" })).toBeDisabled();
    // Un membre ne propose pas son accueil a tout l'espace.
    expect(within(sheet).queryByRole("button", { name: "Proposer à tout l'espace" })).toBeNull();

    await user.click(within(sheet).getByRole("switch", { name: "Activité" }));
    await waitFor(() => {
      expect(puts.at(-1)).toEqual({
        widgets: ["meal-plan.upcoming", "recipes.recent", "core.activity"],
        shortcuts: [],
      });
    });
    // La page, derriere la feuille modale, suit le reglage enregistre.
    expect(
      await screen.findByRole("region", { name: "Activité", hidden: true })
    ).toBeInTheDocument();

    await user.click(within(sheet).getByRole("button", { name: "Monter Récemment ajoutées" }));
    await waitFor(() => {
      expect(puts.at(-1)).toEqual({
        widgets: ["recipes.recent", "meal-plan.upcoming", "core.activity"],
        shortcuts: [],
      });
    });

    await user.click(within(sheet).getByRole("button", { name: "Rétablir par défaut" }));
    await waitFor(() => {
      expect(puts.at(-1)).toBeNull();
    });
    await waitFor(() => {
      expect(screen.queryByRole("region", { name: "Activité", hidden: true })).toBeNull();
    });
  });

  it("l'OWNER propose son accueil a tout l'espace, apres confirmation", async () => {
    const space = famille({ myRole: "OWNER" });
    const own = { widgets: ["recipes.recent"], shortcuts: [] };
    const { user, proposals } = renderSpaceHome(space, { own });
    await user.click(await screen.findByRole("button", { name: "Personnaliser l'accueil" }));
    const sheet = await screen.findByRole("dialog", { name: "Personnaliser l'accueil" });
    await user.click(within(sheet).getByRole("button", { name: "Proposer à tout l'espace" }));

    const confirm = await screen.findByRole("dialog", { name: "Proposer à tout l'espace" });
    expect(
      within(confirm).getByText(
        "Ton accueil devient celui de départ de Famille. Les membres qui n'ont rien changé le verront tout de suite ; les autres gardent le leur."
      )
    ).toBeInTheDocument();
    // Aucun depart propose : rien a retirer.
    expect(within(confirm).queryByRole("button", { name: "Retirer l'accueil proposé" })).toBeNull();
    await user.click(within(confirm).getByRole("button", { name: "Proposer" }));
    await waitFor(() => {
      expect(proposals).toEqual([own]);
    });
    expect(await screen.findByText("Accueil proposé à tout l'espace")).toBeInTheDocument();
  });

  it("un depart existe : l'OWNER peut le retirer, meme si son accueil est celui-la", async () => {
    const space = famille({ myRole: "OWNER" });
    const proposed = { widgets: ["recipes.recent"], shortcuts: [] };
    const { user, proposals } = renderSpaceHome(space, { proposed });
    await user.click(await screen.findByRole("button", { name: "Personnaliser l'accueil" }));
    const sheet = await screen.findByRole("dialog", { name: "Personnaliser l'accueil" });
    await user.click(within(sheet).getByRole("button", { name: "Proposer à tout l'espace" }));
    const confirm = await screen.findByRole("dialog", { name: "Proposer à tout l'espace" });
    // Son accueil est deja celui de depart : rien de neuf a proposer.
    expect(within(confirm).queryByRole("button", { name: "Proposer" })).toBeNull();
    await user.click(within(confirm).getByRole("button", { name: "Retirer l'accueil proposé" }));
    await waitFor(() => {
      expect(proposals).toEqual([null]);
    });
    expect(await screen.findByText("Accueil proposé retiré")).toBeInTheDocument();
  });

  it("l'OWNER sur l'accueil de l'application : pas de proposition", async () => {
    const space = famille({ myRole: "OWNER" });
    const { user } = renderSpaceHome(space);
    await user.click(await screen.findByRole("button", { name: "Personnaliser l'accueil" }));
    const sheet = await screen.findByRole("dialog", { name: "Personnaliser l'accueil" });
    expect(within(sheet).queryByRole("button", { name: "Proposer à tout l'espace" })).toBeNull();
  });

  it("hors ligne : l'accueil reste lisible, personnaliser est desactive avec la raison", async () => {
    const space = famille();
    renderSpaceHome(space);
    await screen.findByRole("region", { name: "Prochains repas" });
    act(() => {
      setOnline(false);
    });
    const customize = screen.getByRole("button", { name: "Personnaliser l'accueil" });
    expect(customize).toBeDisabled();
    expect(customize).toHaveAttribute("aria-describedby", "fm-offline-reason");
    expect(screen.getByRole("region", { name: "Prochains repas" })).toBeInTheDocument();
  });
});
