// Droit d'edition donne a une personne [D235] : E-MEMBRES, par le point
// d'extension `useMemberActions` du registre web.
import { act, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { App } from "../../app/App.tsx";
import { axeViolations } from "../../test/axe.ts";
import { uuid } from "../../test/fixtures.ts";
import { recipeServer } from "../../test/recipe-server.ts";
import { renderWithProviders } from "../../test/render.tsx";
import { spaceServer } from "../../test/space-server.ts";

function setOnline(online: boolean) {
  Object.defineProperty(navigator, "onLine", { configurable: true, get: () => online });
  window.dispatchEvent(new Event(online ? "online" : "offline"));
}

afterEach(() => {
  act(() => {
    setOnline(true);
  });
});

const row = async (name: string) => screen.findByRole("listitem", { name });

describe("droit d'edition dans E-MEMBRES [D235]", () => {
  it("quel que soit mon role, je le donne a un membre apres avoir lu ce qu'il couvre", async () => {
    const s = spaceServer({ myRole: "MEMBER" });
    const { user, container } = renderWithProviders(<App />, {
      route: `/s/${s.space.id}/members`,
    });
    const lea = await row("lea");
    await user.click(within(lea).getByRole("button", { name: "Actions pour lea" }));
    expect(screen.queryByRole("menuitem", { name: /Exclure/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("menuitem", { name: "Laisser modifier mes recettes" }));

    const sheet = screen.getByRole("dialog", { name: "Laisser lea modifier tes recettes" });
    expect(within(sheet).getByText(/toutes tes recettes visibles dans Famille/)).toBeVisible();
    expect(within(sheet).getByText(/partout où elles sont partagées/)).toBeVisible();
    expect(within(sheet).getByText(/une photo remplacée est perdue/)).toBeVisible();
    expect(await axeViolations(container)).toEqual([]);
    await user.click(within(sheet).getByRole("button", { name: "Laisser modifier" }));

    await waitFor(() => {
      expect(s.state.bodies.grantEditor).toBe(s.lea.user.id);
    });
    expect(await screen.findByText("lea peut modifier tes recettes dans Famille")).toBeVisible();
    expect(await within(lea).findByText("Peut modifier tes recettes")).toBeVisible();
  });

  it("montre sous le nom le droit donne et le droit recu, pas sur moi", async () => {
    const s = spaceServer({ myRole: "MEMBER" });
    s.state.editors = { granted: [s.lea.user.id], grantedBy: [s.sam.user.id] };
    renderWithProviders(<App />, { route: `/s/${s.space.id}/members` });
    const lea = await row("lea");
    expect(await within(lea).findByText("Peut modifier tes recettes")).toBeVisible();
    const sam = await row("sam");
    expect(within(sam).getByText("Tu peux modifier ses recettes")).toBeVisible();
    expect(within(sam).queryByText("Peut modifier tes recettes")).not.toBeInTheDocument();
    const me = await row("matthias");
    expect(within(me).queryByRole("button", { name: /Actions pour/ })).not.toBeInTheDocument();
  });

  it("le retirer est immediat, avec Annuler dans le toast", async () => {
    const s = spaceServer();
    s.state.editors = { granted: [s.sam.user.id], grantedBy: [] };
    const { user } = renderWithProviders(<App />, { route: `/s/${s.space.id}/members` });
    const sam = await row("sam");
    await within(sam).findByText("Peut modifier tes recettes");
    await user.click(within(sam).getByRole("button", { name: "Actions pour sam" }));
    // L'action dangereuse du socle reste en dernier, apres celles des modules.
    expect(screen.getAllByRole("menuitem").map((item) => item.textContent)).toEqual([
      "Promouvoir modérateur",
      "Ne plus laisser modifier mes recettes",
      "Exclure de l'espace",
    ]);
    expect(screen.getByRole("separator")).toBeInTheDocument();
    await user.click(
      screen.getByRole("menuitem", { name: "Ne plus laisser modifier mes recettes" })
    );

    await waitFor(() => {
      expect(s.state.bodies.revokeEditor).toBe(s.sam.user.id);
    });
    await waitFor(() => {
      expect(within(sam).queryByText("Peut modifier tes recettes")).not.toBeInTheDocument();
    });
    const toast = await screen.findByText("sam ne peut plus modifier tes recettes");
    await user.click(
      within(toast.closest("li") as HTMLElement).getByRole("button", { name: "Annuler" })
    );
    await waitFor(() => {
      expect(s.state.calls.filter((c) => c === "grantEditor")).toHaveLength(1);
    });
    expect(await within(sam).findByText("Peut modifier tes recettes")).toBeVisible();
  });

  it("hors ligne, donner et retirer sont desactives (D106)", async () => {
    const s = spaceServer({ myRole: "MEMBER" });
    const { user } = renderWithProviders(<App />, { route: `/s/${s.space.id}/members` });
    const lea = await row("lea");
    await within(lea).findByRole("button", { name: "Actions pour lea" });
    act(() => {
      setOnline(false);
    });
    await user.click(within(lea).getByRole("button", { name: "Actions pour lea" }));
    expect(screen.getByRole("menuitem", { name: "Laisser modifier mes recettes" })).toHaveAttribute(
      "aria-disabled",
      "true"
    );
  });

  it("module Recettes inactif : rien dans E-MEMBRES", async () => {
    const s = spaceServer({ myRole: "MEMBER" });
    s.space.modules = [];
    renderWithProviders(<App />, { route: `/s/${s.space.id}/members` });
    await row("lea");
    expect(screen.queryByRole("button", { name: /Actions pour/ })).not.toBeInTheDocument();
    expect(s.state.calls).not.toContain("grantEditor");
  });
});

describe("rappel en tete de l'editeur [D235]", () => {
  const camille = { id: uuid(), username: "camille", avatarUrl: null };
  const reminder = /Tu modifies la recette de camille : tes changements valent partout/;

  it("pas l'auteur, recette partagee ailleurs : le rappel, sans nommer les espaces", async () => {
    const s = recipeServer();
    const recipe = s.add({ author: camille, shareCount: 1, can: { edit: true } });
    const { container } = renderWithProviders(<App />, {
      route: `/s/${s.space.id}/recipes/${recipe.id}/edit`,
    });
    expect(await screen.findByText(reminder)).toBeVisible();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("recette nee dans un autre espace : le rappel aussi", async () => {
    const s = recipeServer();
    const recipe = s.add({ author: camille, homeSpaceId: uuid(), can: { edit: true } });
    renderWithProviders(<App />, { route: `/s/${s.space.id}/recipes/${recipe.id}/edit` });
    expect(await screen.findByText(reminder)).toBeVisible();
  });

  it("recette visible seulement ici, ou l'auteur qui modifie : pas de rappel", async () => {
    const s = recipeServer();
    const here = s.add({ author: camille, can: { edit: true } });
    const mine = s.add({ shareCount: 2 });
    const { unmount } = renderWithProviders(<App />, {
      route: `/s/${s.space.id}/recipes/${here.id}/edit`,
    });
    await screen.findByRole("group", { name: "Ingrédient 1" });
    expect(screen.queryByText(/Tu modifies la recette de/)).not.toBeInTheDocument();
    unmount();
    renderWithProviders(<App />, { route: `/s/${s.space.id}/recipes/${mine.id}/edit` });
    await screen.findByRole("group", { name: "Ingrédient 1" });
    expect(screen.queryByText(/Tu modifies la recette de/)).not.toBeInTheDocument();
  });
});
