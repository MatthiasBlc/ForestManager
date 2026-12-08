// Widgets neufs de l'accueil d'un groupe [D236] : "En attente pour moi" fixe en tete
// (suggestion -> sa page, demande de partage -> sa feuille), liste de courses (compteur
// d'en-tete, sections en pastilles), idees de repas ("Proposer une idee"), "Que
// cuisiner ?" (requete a part, "Une autre" ecarte les recettes vues, desactive hors ligne).
import type { HomeWidget, RecipeSummary, SpaceDetail, SpaceHomeResponse } from "@fm/shared";
import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it } from "vitest";

import { App } from "../../app/App.tsx";
import { axeViolations } from "../../test/axe.ts";
import { buildMe, buildPersonalSpace, buildSpaceDetail } from "../../test/fixtures.ts";
import { renderWithProviders } from "../../test/render.tsx";
import { server } from "../../test/server.ts";
import { mockSession } from "../../test/session.ts";

const HOME_SPACE = "1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e";
const RECIPE_A = "2c3d4e5f-6a7b-4c8d-9e0f-1a2b3c4d5e6f";
const RECIPE_B = "3d4e5f6a-7b8c-4d9e-8f0a-2b3c4d5e6f7a";
const SUGGESTION = "4e5f6a7b-8c9d-4e0f-9a1b-3c4d5e6f7a8b";
const REQUEST = "5f6a7b8c-9d0e-4f1a-8b2c-4d5e6f7a8b9c";
const SAM = { id: "6a7b8c9d-0e1f-4a2b-9c3d-5e6f7a8b9c0d", username: "camille", avatarUrl: null };

function setOnline(online: boolean) {
  Object.defineProperty(navigator, "onLine", { configurable: true, get: () => online });
  window.dispatchEvent(new Event(online ? "online" : "offline"));
}

afterEach(() => {
  act(() => {
    setOnline(true);
  });
});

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

function summary(id: string, title: string, over: Partial<RecipeSummary> = {}): RecipeSummary {
  return {
    id,
    homeSpaceId: HOME_SPACE,
    title,
    imageUrl: null,
    yieldQuantity: 4,
    yieldUnitId: null,
    totalMinutes: 55,
    isBase: false,
    author: SAM,
    tags: [{ id: "7b8c9d0e-1f2a-4b3c-8d4e-6f7a8b9c0d1e", scope: "GLOBAL", name: "Hiver" }],
    updatedAt: new Date().toISOString(),
    isComposed: false,
    ...over,
  };
}

/** Faux GET /spaces/:id/home : les widgets donnes, dans l'ordre ; compte les lectures. */
function renderHome(space: SpaceDetail, widgets: () => HomeWidget[]) {
  const me = buildMe({ username: "matthias" });
  mockSession({ me, spaces: [buildPersonalSpace(me), space] });
  const reads = { home: 0 };
  server.use(
    http.get(`/api/v1/spaces/${space.id}/home`, () => {
      reads.home += 1;
      const body: SpaceHomeResponse = {
        widgets: widgets(),
        available: [],
        custom: false,
        layout: { widgets: [], shortcuts: [] },
        proposed: false,
        matchesStart: true,
        shortcuts: [],
        shortcutChoices: [],
      };
      return HttpResponse.json(body);
    })
  );
  return { reads, ...renderWithProviders(<App />, { route: `/s/${space.id}/home` }) };
}

describe("widgets neufs de l'accueil d'un groupe (D236)", () => {
  it("En attente pour moi : en tete, suggestion vers sa page, demande de partage tranchee dans sa feuille", async () => {
    const space = famille();
    let pending = true;
    const approved: string[] = [];
    server.use(
      http.post(
        `/api/v1/spaces/${space.id}/recipes/share-requests/:requestId/approve`,
        ({ params }) => {
          approved.push(String(params.requestId));
          pending = false;
          return new HttpResponse(null, { status: 204 });
        }
      )
    );
    const { user, reads } = renderHome(space, () => [
      ...(pending
        ? [
            {
              key: "recipes.pending",
              data: {
                suggestions: [
                  {
                    id: SUGGESTION,
                    recipe: { id: RECIPE_A, title: "One pot pasta", homeSpaceId: HOME_SPACE },
                    proposer: SAM,
                    message: null,
                    status: "PENDING",
                    baseRevision: 1,
                    createdAt: new Date().toISOString(),
                    decidedAt: null,
                    decidedBy: null,
                    decisionMessage: null,
                    convertedRecipeId: null,
                  },
                ],
                shareRequests: [
                  {
                    id: REQUEST,
                    recipe: { id: RECIPE_B, title: "Gratin" },
                    homeSpace: { id: HOME_SPACE, name: "Perso" },
                    sourceSpace: { id: space.id, name: "Famille" },
                    targetSpace: { id: HOME_SPACE, name: "Amis", memberCount: 3 },
                    requester: SAM,
                    message: null,
                    createdAt: new Date().toISOString(),
                    trust: null,
                  },
                ],
              },
            },
          ]
        : []),
      { key: "shopping.list", data: { toBuy: 0, sections: [] } },
    ]);

    const pendingBox = await screen.findByRole("region", { name: "En attente pour moi" });
    // Fixe en tete, avant les widgets ranges.
    expect(screen.getAllByRole("heading", { level: 2 })[0]).toHaveTextContent(
      "En attente pour moi"
    );
    const suggestion = within(pendingBox).getByRole("link", {
      name: /Suggestion sur One pot pasta/,
    });
    expect(suggestion).toHaveAttribute(
      "href",
      `/s/${HOME_SPACE}/recipes/${RECIPE_A}/suggestions/${SUGGESTION}`
    );
    expect(suggestion).toHaveTextContent("camille");

    const before = reads.home;
    await user.click(within(pendingBox).getByRole("button", { name: /Partager Gratin/ }));
    const sheet = await screen.findByRole("dialog", { name: "Demande de partage" });
    expect(within(sheet).getByText(/camille voudrait partager/)).toBeInTheDocument();
    await user.click(within(sheet).getByRole("button", { name: "Accepter" }));
    await waitFor(() => {
      expect(approved).toEqual([REQUEST]);
    });
    // L'accueil est relu : la carte disparait une fois tout tranche.
    await waitFor(() => {
      expect(reads.home).toBeGreaterThan(before);
    });
    await waitFor(() => {
      expect(screen.queryByRole("region", { name: "En attente pour moi" })).toBeNull();
    });
  });

  it("liste de courses : compteur dans l'en-tete, sections en pastilles", async () => {
    const space = famille();
    renderHome(space, () => [
      {
        key: "shopping.list",
        data: {
          toBuy: 14,
          sections: [
            { id: RECIPE_A, name: "Primeur", count: 13 },
            { id: null, name: null, count: 1 },
          ],
        },
      },
    ]);
    const box = await screen.findByRole("region", { name: "Liste de courses" });
    expect(
      within(box).getByRole("link", { name: "Liste de courses 14 à acheter" })
    ).toHaveAttribute("href", `/s/${space.id}/shopping`);
    const sections = within(box).getByRole("list", { name: "Reste à acheter par section" });
    expect(
      within(sections)
        .getAllByRole("listitem")
        .map((li) => li.textContent)
    ).toEqual(["Primeur 13", "Autres 1"]);
    // Pas des lignes a ouvrir : on coche dans la liste.
    expect(within(sections).queryByRole("link")).toBeNull();
  });

  it("liste de courses vide : 'Rien a acheter', pas de compteur", async () => {
    const space = famille();
    renderHome(space, () => [{ key: "shopping.list", data: { toBuy: 0, sections: [] } }]);
    const box = await screen.findByRole("region", { name: "Liste de courses" });
    expect(within(box).getByText("Rien à acheter.")).toBeInTheDocument();
    expect(within(box).getByRole("link", { name: "Liste de courses" })).toBeInTheDocument();
  });

  it("idees de repas : les dernieres avec leur auteur, 'Proposer une idee' ouvre le formulaire d'E-IDEES", async () => {
    const space = famille();
    renderHome(space, () => [
      {
        key: "meal-plan.ideas",
        data: {
          ideas: [
            { id: RECIPE_A, name: "Raclette entre amis", author: SAM },
            { id: RECIPE_B, name: "Tester un dahl", author: null },
          ],
        },
      },
    ]);
    const box = await screen.findByRole("region", { name: "Idées de repas" });
    expect(within(box).getByRole("link", { name: "Idées de repas" })).toHaveAttribute(
      "href",
      `/s/${space.id}/meal-plan/ideas`
    );
    expect(within(box).getByText("Raclette entre amis")).toBeInTheDocument();
    expect(within(box).getByText("Proposée par camille")).toBeInTheDocument();
    expect(within(box).getByText("Tester un dahl")).toBeInTheDocument();
    expect(within(box).getByRole("link", { name: "Proposer une idée" })).toHaveAttribute(
      "href",
      `/s/${space.id}/meal-plan/ideas?new=1`
    );
  });

  it("idees de repas : aucune, invite a en proposer une", async () => {
    const space = famille();
    renderHome(space, () => [{ key: "meal-plan.ideas", data: { ideas: [] } }]);
    const box = await screen.findByRole("region", { name: "Idées de repas" });
    expect(within(box).getByText("Aucune idée pour l'instant.")).toBeInTheDocument();
    expect(within(box).getByRole("link", { name: "Proposer une idée" })).toBeInTheDocument();
  });

  it("Que cuisiner ? : une recette au hasard, 'Une autre' ecarte celles vues puis recommence", async () => {
    const space = famille();
    const queries: string[] = [];
    const answers = [
      { recipe: summary(RECIPE_A, "Gratin de courge"), restarted: false },
      { recipe: summary(RECIPE_B, "Dahl corail", { tags: [] }), restarted: false },
      { recipe: summary(RECIPE_A, "Gratin de courge"), restarted: true },
      { recipe: summary(RECIPE_B, "Dahl corail", { tags: [] }), restarted: false },
    ];
    server.use(
      http.get(`/api/v1/spaces/${space.id}/recipes/what-to-cook`, ({ request }) => {
        queries.push(new URL(request.url).searchParams.get("exclude") ?? "");
        return HttpResponse.json(answers[queries.length - 1]);
      })
    );
    const { user } = renderHome(space, () => [{ key: "recipes.what-to-cook", data: {} }]);
    const box = await screen.findByRole("region", { name: "Que cuisiner ?" });
    const first = await within(box).findByRole("link", { name: /Gratin de courge/ });
    expect(first).toHaveAttribute("href", `/s/${space.id}/recipes/${RECIPE_A}`);
    expect(within(box).getByText("55 min · Hiver")).toBeInTheDocument();

    await user.click(within(box).getByRole("button", { name: "Une autre" }));
    expect(await within(box).findByRole("link", { name: /Dahl corail/ })).toBeInTheDocument();
    await user.click(within(box).getByRole("button", { name: "Une autre" }));
    expect(await within(box).findByRole("link", { name: /Gratin de courge/ })).toBeInTheDocument();
    // Toutes vues : l'API a recommence, seule la recette affichee est ecartee ensuite.
    await user.click(within(box).getByRole("button", { name: "Une autre" }));
    expect(await within(box).findByRole("link", { name: /Dahl corail/ })).toBeInTheDocument();
    expect(queries).toEqual(["", RECIPE_A, `${RECIPE_A},${RECIPE_B}`, RECIPE_A]);
  });

  it("Que cuisiner ? : aucune recette dans l'espace", async () => {
    const space = famille();
    server.use(
      http.get(`/api/v1/spaces/${space.id}/recipes/what-to-cook`, () =>
        HttpResponse.json({ recipe: null, restarted: false })
      )
    );
    renderHome(space, () => [{ key: "recipes.what-to-cook", data: {} }]);
    const box = await screen.findByRole("region", { name: "Que cuisiner ?" });
    expect(
      await within(box).findByText("Aucune recette à proposer pour le moment.")
    ).toBeInTheDocument();
    expect(within(box).queryByRole("button", { name: "Une autre" })).toBeNull();
  });

  it("Que cuisiner ? : hors ligne, 'Une autre' est desactive avec la raison", async () => {
    const space = famille();
    server.use(
      http.get(`/api/v1/spaces/${space.id}/recipes/what-to-cook`, () =>
        HttpResponse.json({ recipe: summary(RECIPE_A, "Gratin de courge"), restarted: false })
      )
    );
    renderHome(space, () => [{ key: "recipes.what-to-cook", data: {} }]);
    const box = await screen.findByRole("region", { name: "Que cuisiner ?" });
    await within(box).findByRole("link", { name: /Gratin de courge/ });
    act(() => {
      setOnline(false);
    });
    const another = within(box).getByRole("button", { name: "Une autre" });
    await waitFor(() => {
      expect(another).toBeDisabled();
    });
    expect(another).toHaveAttribute("aria-describedby", "fm-offline-reason");
  });

  it("les quatre widgets ensemble : aucun ecart d'accessibilite", async () => {
    const space = famille();
    server.use(
      http.get(`/api/v1/spaces/${space.id}/recipes/what-to-cook`, () =>
        HttpResponse.json({ recipe: summary(RECIPE_A, "Gratin de courge"), restarted: false })
      )
    );
    const { container } = renderHome(space, () => [
      {
        key: "recipes.pending",
        data: {
          suggestions: [],
          shareRequests: [
            {
              id: REQUEST,
              recipe: { id: RECIPE_B, title: "Gratin" },
              homeSpace: { id: HOME_SPACE, name: "Perso" },
              sourceSpace: { id: space.id, name: "Famille" },
              targetSpace: { id: HOME_SPACE, name: "Amis", memberCount: 3 },
              requester: SAM,
              message: null,
              createdAt: new Date().toISOString(),
              trust: null,
            },
          ],
        },
      },
      {
        key: "shopping.list",
        data: { toBuy: 2, sections: [{ id: null, name: null, count: 2 }] },
      },
      {
        key: "meal-plan.ideas",
        data: { ideas: [{ id: RECIPE_A, name: "Raclette", author: SAM }] },
      },
      { key: "recipes.what-to-cook", data: {} },
    ]);
    await screen.findByRole("link", { name: /Gratin de courge/ });
    expect(await axeViolations(container)).toEqual([]);
  });
});
