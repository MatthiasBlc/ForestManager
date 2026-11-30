// Editeur de recette : deplacer les ingredients par leur poignee, au glisser ou au
// clavier, dans un bloc et d'un bloc a l'autre [D233].
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { App } from "../../app/App.tsx";
import { axeViolations } from "../../test/axe.ts";
import { recipeServer } from "../../test/recipe-server.ts";
import { renderWithProviders } from "../../test/render.tsx";

beforeEach(() => {
  localStorage.clear();
});

const line = (n: number, block?: number) =>
  screen.getByRole("group", {
    name: `Ingrédient ${String(n)}${block ? ` du bloc ${String(block)}` : ""}`,
  });
const nameOf = (group: HTMLElement) =>
  within(group).getByRole<HTMLInputElement>("combobox", { name: "Ingrédient" }).value;

describe("deplacer les ingredients", () => {
  it("au glisser : la ligne prend la place de l'autre, l'ordre est enregistre", async () => {
    const s = recipeServer();
    const recipe = s.add();
    const { user, container } = renderWithProviders(<App />, {
      route: `/s/${s.space.id}/recipes/${recipe.id}/edit`,
    });
    await screen.findByRole("group", { name: "Ingrédient 1" });
    const [first, second] = [nameOf(line(1)), nameOf(line(2))];
    expect(await axeViolations(container)).toEqual([]);

    const mouse = { pointerType: "mouse", button: 0 };
    const handle = within(line(1)).getByRole("button", { name: `Déplacer ${first}` });
    const target = line(2);
    fireEvent.pointerDown(handle, { ...mouse, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(target, { ...mouse, clientX: 10, clientY: 90 });
    expect(line(1)).toHaveAttribute("data-drag-source");
    fireEvent.pointerUp(target, { ...mouse, clientX: 10, clientY: 90 });
    expect([nameOf(line(1)), nameOf(line(2))]).toEqual([second, first]);

    await user.click(screen.getByRole("button", { name: /Enregistrer la révision/ }));
    await waitFor(() => {
      const body = s.recipes.bodies.update as {
        blocks: { ingredients: { ingredientId: string }[] }[];
      };
      const [block] = recipe.blocks;
      if (block?.kind !== "LOCAL") throw new Error("block");
      expect(body.blocks[0]?.ingredients.map((i) => i.ingredientId)).toEqual(
        block.ingredients.map((i) => i.ingredientId).reverse()
      );
    });
  });

  it("au clavier : Alt+Bas, annonce, puis dans le bloc suivant ; la poignee garde le focus", async () => {
    const s = recipeServer();
    const recipe = s.add();
    const { user } = renderWithProviders(<App />, {
      route: `/s/${s.space.id}/recipes/${recipe.id}/edit`,
    });
    await screen.findByRole("group", { name: "Ingrédient 1" });
    const [first, second] = [nameOf(line(1)), nameOf(line(2))];
    await user.click(screen.getByRole("button", { name: "Ajouter un bloc" }));
    await user.click(
      within(screen.getByRole("dialog", { name: "Ajouter un bloc" })).getByRole("button", {
        name: /Bloc local/,
      })
    );
    within(line(1, 1))
      .getByRole("button", { name: `Déplacer ${first}` })
      .focus();
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
    expect([nameOf(line(1, 1)), nameOf(line(2, 1))]).toEqual([second, first]);
    expect(screen.getByText(`${first} : bloc 1, position 2`)).toBeInTheDocument();
    expect(within(line(2, 1)).getByRole("button", { name: `Déplacer ${first}` })).toHaveFocus();
    await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
    expect(nameOf(line(1, 2))).toBe(first);
    expect(within(line(1, 2)).getByRole("button", { name: `Déplacer ${first}` })).toHaveFocus();
  });

  it("une ligne vide n'a pas de poignee", async () => {
    const s = recipeServer();
    const recipe = s.add();
    renderWithProviders(<App />, { route: `/s/${s.space.id}/recipes/${recipe.id}/edit` });
    const empty = await screen.findByRole("group", { name: "Ingrédient 3" });
    expect(within(empty).queryByRole("button", { name: /^Déplacer/ })).not.toBeInTheDocument();
  });
});
