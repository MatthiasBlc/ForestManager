// Suggestions (C3.6) : E-SUGGESTION-EDITION, E-SUGGESTION, E-SUGGESTION-Refus,
// E-SUGGESTION-Refusee, bandeaux [D04, D140, D166].
import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { App } from "../../app/App.tsx";
import { axeViolations } from "../../test/axe.ts";
import { buildSpaceDetail, buildSuggestion, contentView, uuid } from "../../test/fixtures.ts";
import { recipeServer } from "../../test/recipe-server.ts";
import { renderWithProviders } from "../../test/render.tsx";

beforeEach(() => {
  localStorage.clear();
});

const lea = { id: uuid(), username: "lea", avatarUrl: null };

describe("rediger une suggestion (E-SUGGESTION-EDITION)", () => {
  it("un membre propose ses changements avec un mot", async () => {
    const s = recipeServer();
    const recipe = s.add({
      title: "Gratin de pâtes",
      author: lea,
      can: { edit: false, delete: false, share: false },
    });
    const { user } = renderWithProviders(<App />, {
      route: `/s/${s.space.id}/recipes/${recipe.id}`,
    });
    await user.click(await screen.findByRole("button", { name: "Plus d'actions" }));
    await user.click(await screen.findByRole("menuitem", { name: "Suggérer une modification" }));
    expect(
      await screen.findByText("Mode suggestion : lea verra tes changements et décidera.")
    ).toBeInTheDocument();
    await user.type(screen.getByLabelText("Titre"), " maison");
    await user.type(screen.getByLabelText("Un mot pour lea (facultatif)"), "Pour Noël");
    await user.click(screen.getByRole("button", { name: "Envoyer la suggestion" }));
    await waitFor(() => {
      expect(s.recipes.bodies.suggest).toMatchObject({
        title: "Gratin de pâtes maison",
        revision: 1,
        message: "Pour Noël",
        addTagIds: [],
        removeTagIds: [],
      });
    });
    expect(await screen.findByText("Suggestion envoyée à lea")).toBeInTheDocument();
    expect(
      await screen.findByRole("link", { name: /Ta suggestion est en attente/ })
    ).toBeInTheDocument();
  });

  it("propose aussi des tags, globaux et de l'espace : seules les differences partent [D233]", async () => {
    const s = recipeServer();
    const quick = { id: uuid(), scope: "GLOBAL" as const, name: "Rapide" };
    const winter = { id: uuid(), scope: "GLOBAL" as const, name: "Hiver" };
    const sunday = { id: uuid(), scope: "SPACE" as const, name: "Dimanche" };
    s.recipes.globalTags = [quick, winter];
    s.recipes.spaceTags = [sunday];
    const recipe = s.add({
      title: "Gratin de pâtes",
      author: lea,
      tags: [quick],
      can: { edit: false, delete: false, share: false },
    });
    const { user } = renderWithProviders(<App />, {
      route: `/s/${s.space.id}/recipes/${recipe.id}/suggest`,
    });
    const tags = await screen.findByRole("group", { name: "Tags" });
    await user.click(await within(tags).findByRole("button", { name: "Rapide, retirer le tag" }));
    await user.click(within(tags).getByRole("button", { name: "Ajouter des tags" }));
    const sheet = await screen.findByRole("dialog", { name: "Tags de la recette" });
    await user.click(within(sheet).getByRole("button", { name: "Hiver" }));
    await user.click(within(sheet).getByRole("button", { name: "Dimanche" }));
    await user.click(within(sheet).getByRole("button", { name: "OK" }));
    await user.click(screen.getByRole("button", { name: "Envoyer la suggestion" }));
    await waitFor(() => {
      expect(s.recipes.bodies.suggest).toMatchObject({
        addTagIds: [winter.id, sunday.id],
        removeTagIds: [quick.id],
      });
    });
    expect(s.recipes.bodies.suggest).not.toHaveProperty("globalTagIds");
    expect(s.recipes.bodies.suggest).not.toHaveProperty("spaceTagIds");
  });

  it("marque les lignes modifiees et ajoutees par rapport a la recette", async () => {
    const s = recipeServer();
    const recipe = s.add({
      title: "Gratin de pâtes",
      author: lea,
      can: { edit: false, delete: false, share: false },
    });
    const { user, container } = renderWithProviders(<App />, {
      route: `/s/${s.space.id}/recipes/${recipe.id}/suggest`,
    });
    const first = await screen.findByRole("group", { name: "Ingrédient 1" });
    expect(screen.queryByText("Modifié")).not.toBeInTheDocument();

    const quantity = within(first).getByLabelText("Quantité");
    await user.clear(quantity);
    await user.type(quantity, "400");
    expect(within(first).getByText("Modifié")).toBeInTheDocument();
    expect(within(first).getByText("Avant : 500 g")).toBeInTheDocument();
    expect(
      within(screen.getByRole("group", { name: "Ingrédient 2" })).queryByText(/Modifié|Ajouté/)
    ).not.toBeInTheDocument();

    const third = screen.getByRole("group", { name: "Ingrédient 3" });
    await user.type(within(third).getByLabelText("Quantité"), "1");
    await user.type(within(third).getByLabelText("Ingrédient"), "Muscade");
    expect(within(third).getByText("Ajouté")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Étape 2"), " au four");
    expect(screen.getByLabelText("Étape 2")).toHaveAccessibleDescription("Modifié");
    await user.type(screen.getByLabelText("Étape 3"), "Servir.");
    expect(screen.getByLabelText("Étape 3")).toHaveAccessibleDescription("Ajouté");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("hors mode suggestion, aucune marque", async () => {
    const s = recipeServer();
    const recipe = s.add();
    const { user } = renderWithProviders(<App />, {
      route: `/s/${s.space.id}/recipes/${recipe.id}/edit`,
    });
    const first = await screen.findByRole("group", { name: "Ingrédient 1" });
    await user.type(within(first).getByLabelText("Quantité"), "0");
    expect(screen.queryByText("Modifié")).not.toBeInTheDocument();
  });

  it("l'auteur ne suggere pas : il modifie", async () => {
    const s = recipeServer();
    const recipe = s.add();
    const { user } = renderWithProviders(<App />, {
      route: `/s/${s.space.id}/recipes/${recipe.id}`,
    });
    await user.click(await screen.findByRole("button", { name: "Plus d'actions" }));
    await screen.findByRole("menuitem", { name: "Voir l'historique" });
    expect(
      screen.queryByRole("menuitem", { name: "Suggérer une modification" })
    ).not.toBeInTheDocument();
  });
});

describe("examiner une suggestion (E-SUGGESTION)", () => {
  it("bandeau sur la recette, effet sur la version actuelle, accepter", async () => {
    const s = recipeServer();
    const recipe = s.add({ title: "Saumon teriyaki", cookMinutes: 30 });
    const suggestion = buildSuggestion(recipe);
    s.recipes.suggestions.push(suggestion);
    const { user, container } = renderWithProviders(<App />, {
      route: `/s/${s.space.id}/recipes/${recipe.id}`,
    });
    await user.click(await screen.findByRole("link", { name: /Suggestion de sam/ }));
    expect(
      await screen.findByText(/Basée sur la révision 1, la version actuelle/)
    ).toBeInTheDocument();
    expect(screen.getByText("« Le saumon reste cru à cœur en 30 minutes. »")).toBeInTheDocument();
    const row = screen.getByRole("row", { name: /Cuisson/ });
    expect(within(row).getByText("30 min")).toBeInTheDocument();
    expect(within(row).getByText("40 min")).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
    await user.click(screen.getByRole("button", { name: "Accepter la suggestion" }));
    await waitFor(() => {
      expect(s.recipes.bodies.accept).toEqual({ revision: 1 });
    });
    expect(await screen.findByText("Suggestion acceptée : révision 2")).toBeInTheDocument();
    // Le detail se rend deux fois (cache puis rechargement) : attendre le dernier.
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Saumon teriyaki", level: 1 })).toBeVisible();
    });
  });

  it("case non cochee pour laisser le suggereur modifier mes recettes [D235]", async () => {
    const s = recipeServer();
    const recipe = s.add({ title: "Saumon teriyaki", cookMinutes: 30 });
    const suggestion = buildSuggestion(recipe, {
      trustSpace: { id: s.space.id, name: "Le Nid" },
    });
    s.recipes.suggestions.push(suggestion);
    const { user, container } = renderWithProviders(<App />, {
      route: `/s/${s.space.id}/recipes/${recipe.id}/suggestions/${suggestion.id}`,
    });
    const box = await screen.findByRole("checkbox", {
      name: "Laisser sam modifier mes recettes dans Le Nid sans demander",
    });
    expect(box).not.toBeChecked();
    expect(await axeViolations(container)).toEqual([]);
    await user.click(box);
    await user.click(screen.getByRole("button", { name: "Accepter la suggestion" }));
    await waitFor(() => {
      expect(s.recipes.bodies.accept).toEqual({ revision: 1, trustProposer: true });
    });
  });

  it("sans espace ou donner le droit, pas de case [D235]", async () => {
    const s = recipeServer();
    const recipe = s.add({ title: "Saumon teriyaki", cookMinutes: 30 });
    const suggestion = buildSuggestion(recipe);
    s.recipes.suggestions.push(suggestion);
    renderWithProviders(<App />, {
      route: `/s/${s.space.id}/recipes/${recipe.id}/suggestions/${suggestion.id}`,
    });
    expect(await screen.findByRole("button", { name: "Accepter la suggestion" })).toBeVisible();
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("tags proposes : ajoutes et retires, meme sans autre changement [D233]", async () => {
    const s = recipeServer();
    const recipe = s.add({ title: "Saumon teriyaki" });
    const suggestion = buildSuggestion(recipe, {
      result: contentView(recipe),
      tags: {
        added: [
          { id: uuid(), scope: "GLOBAL", name: "Hiver" },
          { id: uuid(), scope: "SPACE", name: "Dimanche" },
        ],
        removed: [{ id: uuid(), scope: "GLOBAL", name: "Rapide" }],
      },
    });
    s.recipes.suggestions.push(suggestion);
    const { container } = renderWithProviders(<App />, {
      route: `/s/${s.space.id}/recipes/${recipe.id}/suggestions/${suggestion.id}`,
    });
    const tags = await screen.findByRole("region", { name: "Tags proposés" });
    expect(within(tags).getByText("Ajoutés : Hiver, Dimanche")).toBeInTheDocument();
    expect(within(tags).getByText("Retirés : Rapide")).toBeInTheDocument();
    expect(screen.queryByText(/Rien ne changerait/)).not.toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("ordre des ingredients change : montre comme un changement [D233]", async () => {
    const s = recipeServer();
    const recipe = s.add({ title: "Saumon teriyaki" });
    const [block] = contentView(recipe).blocks;
    if (block?.kind !== "LOCAL") throw new Error("block");
    const suggestion = buildSuggestion(recipe, {
      result: contentView(recipe, {
        blocks: [{ ...block, ingredients: [...block.ingredients].reverse() }],
      }),
    });
    s.recipes.suggestions.push(suggestion);
    renderWithProviders(<App />, {
      route: `/s/${s.space.id}/recipes/${recipe.id}/suggestions/${suggestion.id}`,
    });
    const row = await screen.findByRole("row", { name: /Ordre des ingrédients/ });
    const names = block.ingredients.map((line) => line.name);
    expect(within(row).getByText(names.join(", "))).toBeInTheDocument();
    expect(within(row).getByText([...names].reverse().join(", "))).toBeInTheDocument();
  });

  it("recette changee depuis : revision de base et conflit signales", async () => {
    const s = recipeServer();
    const recipe = s.add({ currentRevision: 3, cookMinutes: 50 });
    s.recipes.suggestions.push(
      buildSuggestion(recipe, {
        baseRevision: 1,
        result: contentView(recipe, { cookMinutes: 40 }),
        conflicts: ["cook"],
      })
    );
    const { user } = renderWithProviders(<App />, {
      route: `/s/${s.space.id}/recipes/${recipe.id}`,
    });
    await user.click(await screen.findByRole("link", { name: /Suggestion de sam/ }));
    expect(await screen.findByText(/Basée sur la révision 1 \(actuelle : 3\)/)).toBeInTheDocument();
    const row = screen.getByRole("row", { name: /Cuisson/ });
    expect(within(row).getByText("Changé des deux côtés")).toBeInTheDocument();
  });

  it("refuser avec un mot (E-SUGGESTION-Refus)", async () => {
    const s = recipeServer();
    const recipe = s.add();
    const suggestion = buildSuggestion(recipe);
    s.recipes.suggestions.push(suggestion);
    const { user } = renderWithProviders(<App />, {
      route: `/s/${s.space.id}/recipes/${recipe.id}/suggestions/${suggestion.id}`,
    });
    await user.click(await screen.findByRole("button", { name: "Refuser" }));
    const sheet = screen.getByRole("dialog", { name: "Refuser la suggestion" });
    expect(within(sheet).getByText(/Ta recette ne change pas/)).toBeInTheDocument();
    await user.type(within(sheet).getByLabelText("Un mot pour sam (facultatif)"), "Trop cuit");
    await user.click(within(sheet).getByRole("button", { name: "Refuser" }));
    await waitFor(() => {
      expect(s.recipes.bodies.reject).toEqual({ message: "Trop cuit" });
    });
    expect(await screen.findByText("Suggestion refusée")).toBeInTheDocument();
  });

  it("bandeau des suggestions a examiner sur la liste", async () => {
    const s = recipeServer();
    const recipe = s.add({ title: "Saumon teriyaki" });
    s.recipes.suggestions.push(buildSuggestion(recipe));
    const { user } = renderWithProviders(<App />, { route: `/s/${s.space.id}/recipes` });
    await user.click(await screen.findByRole("link", { name: /1 suggestion à examiner/ }));
    expect(
      await screen.findByRole("button", { name: "Accepter la suggestion" })
    ).toBeInTheDocument();
  });
});

describe("cote suggereur", () => {
  it("retirer sa suggestion en attente", async () => {
    const s = recipeServer();
    const recipe = s.add({ author: lea, can: { edit: false, delete: false, share: false } });
    const suggestion = buildSuggestion(recipe, {
      proposer: { id: s.me.id, username: "matthias", avatarUrl: null },
      can: { decide: false, withdraw: true, convert: false },
    });
    s.recipes.suggestions.push(suggestion);
    const { user } = renderWithProviders(<App />, {
      route: `/s/${s.space.id}/recipes/${recipe.id}/suggestions/${suggestion.id}`,
    });
    expect(await screen.findByText(/En attente de la décision de lea/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Accepter la suggestion" })
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Retirer ma suggestion" }));
    await waitFor(() => {
      expect(s.state.calls).toContain("withdraw");
    });
    expect(await screen.findByText("Suggestion retirée")).toBeInTheDocument();
  });

  it("suggestion refusee : le mot du decideur, puis en faire son adaptation", async () => {
    const amis = buildSpaceDetail({ name: "Amis", tintIndex: 4, myRole: "MEMBER" });
    const s = recipeServer({ extraSpaces: [amis] });
    const recipe = s.add({
      title: "Saumon teriyaki",
      author: lea,
      can: { edit: false, delete: false, share: false },
    });
    const suggestion = buildSuggestion(recipe, {
      proposer: { id: s.me.id, username: "matthias", avatarUrl: null },
      status: "REJECTED",
      decidedBy: lea,
      decidedAt: new Date().toISOString(),
      decisionMessage: "30 minutes suffisent avec des pavés fins.",
      can: { decide: false, withdraw: false, convert: true },
    });
    s.recipes.suggestions.push(suggestion);
    const { user } = renderWithProviders(<App />, {
      route: `/s/${s.space.id}/recipes/${recipe.id}`,
    });
    await user.click(await screen.findByRole("link", { name: /Ta suggestion a été refusée/ }));
    expect(
      await screen.findByText(/lea a refusé ta suggestion sur Saumon teriyaki/)
    ).toBeInTheDocument();
    expect(screen.getByText("« 30 minutes suffisent avec des pavés fins. »")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "En faire mon adaptation" }));
    const sheet = screen.getByRole("dialog", { name: "En faire mon adaptation" });
    await user.click(
      within(within(sheet).getByRole("group", { name: "Espace de l'adaptation" })).getByRole(
        "button",
        { name: "Amis" }
      )
    );
    await user.click(within(sheet).getByRole("button", { name: "Créer l'adaptation" }));
    await waitFor(() => {
      expect(s.recipes.bodies.convert).toEqual({ targetSpaceId: amis.id });
    });
    expect(await screen.findByText("Adaptation créée dans Amis")).toBeInTheDocument();
  });
});
