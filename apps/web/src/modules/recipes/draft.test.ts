// Import dans une recette existante [D212] : le contenu vient de l'import,
// titre, tags, notes et recette de base restent ceux de la fiche.
import type { ImportedRecipe, Unit } from "@fm/shared";
import { describe, expect, it } from "vitest";

import {
  emptyDraft,
  mergeImport,
  moveLine,
  shiftLine,
  type Draft,
  type DraftLocalBlock,
} from "./draft.ts";

const units = [{ id: "u-g", code: "g" }] as unknown as Unit[];

function imported(over: Partial<ImportedRecipe> = {}): ImportedRecipe {
  return {
    title: "Titre de la page",
    yieldQuantity: 2,
    prepMinutes: 10,
    cookMinutes: 20,
    restMinutes: null,
    sourceUrl: "https://exemple.fr/recette",
    imageUrl: null,
    ingredients: [
      {
        raw: "200 g de riz",
        quantity: 200,
        unitCode: "g",
        name: "riz",
        note: null,
        optional: false,
        check: false,
      },
    ],
    steps: ["Cuire le riz."],
    ...over,
  };
}

function current(): Draft {
  return {
    ...emptyDraft(),
    title: "Mon idée",
    notes: "Note perso",
    sourceUrl: "https://ancien.fr",
    yieldQuantity: 4,
    prepMinutes: "5",
    isBase: true,
    globalTagIds: ["g1"],
    spaceTagIds: ["s1"],
  };
}

describe("mergeImport", () => {
  it("remplace le contenu et garde titre, notes, tags et recette de base", () => {
    const merged = mergeImport(current(), imported(), units);
    expect(merged).toMatchObject({
      title: "Mon idée",
      notes: "Note perso",
      isBase: true,
      globalTagIds: ["g1"],
      spaceTagIds: ["s1"],
      yieldQuantity: 2,
      prepMinutes: "10",
      cookMinutes: "20",
      restMinutes: "",
      sourceUrl: "https://exemple.fr/recette",
    });
    expect(merged.blocks).toHaveLength(1);
    const block = merged.blocks[0] as DraftLocalBlock;
    expect(block.lines[0]).toMatchObject({ name: "riz", quantity: "200", unitId: "u-g" });
    expect(block.steps[0]?.text).toBe("Cuire le riz.");
  });

  it("un texte colle sans lien ni portions garde ceux de la fiche", () => {
    const merged = mergeImport(
      current(),
      imported({ sourceUrl: null, yieldQuantity: null }),
      units
    );
    expect(merged.sourceUrl).toBe("https://ancien.fr");
    expect(merged.yieldQuantity).toBe(4);
  });

  it("garde le facultatif d'une ligne importee (D232)", () => {
    const line = imported().ingredients[0];
    const merged = mergeImport(
      current(),
      imported({ ingredients: line ? [{ ...line, optional: true }] : [] }),
      units
    );
    const block = merged.blocks[0] as DraftLocalBlock;
    expect(block.lines[0]).toMatchObject({ name: "riz", optional: true });
  });
});

describe("deplacer un ingredient [D233]", () => {
  const local = (key: string, names: string[]): DraftLocalBlock => ({
    kind: "LOCAL",
    key,
    title: key,
    lines: names.map((name) => ({
      key: name || `${key}-vide`,
      quantity: "",
      unitId: "",
      name,
      ingredientId: null,
    })),
    steps: [],
  });
  const linked = {
    kind: "RECIPE" as const,
    key: "lien",
    recipeId: "r",
    title: "Pâte",
    quantity: "1",
    unitId: null,
    yieldQuantity: null,
  };
  const blocks = () => [local("A", ["a1", "a2", "a3", ""]), linked, local("B", ["b1", ""])];
  const names = (result: ReturnType<typeof moveLine> | null) =>
    (result ?? []).map((b) => (b.kind === "LOCAL" ? b.lines.map((l) => l.name) : "lien"));

  it("prend la place de la ligne visee, vers le bas ou vers le haut", () => {
    expect(names(moveLine(blocks(), "a1", "a3"))[0]).toEqual(["a2", "a3", "a1", ""]);
    expect(names(moveLine(blocks(), "a3", "a1"))[0]).toEqual(["a3", "a1", "a2", ""]);
  });

  it("passe dans un autre bloc, avant la ligne visee ou a la fin du bloc", () => {
    expect(names(moveLine(blocks(), "a2", "b1"))).toEqual([
      ["a1", "a3", ""],
      "lien",
      ["a2", "b1", ""],
    ]);
    expect(names(moveLine(blocks(), "a2", "B"))[2]).toEqual(["b1", "a2", ""]);
  });

  it("un bloc vide garde une ligne a remplir ; cible inconnue : rien ne bouge", () => {
    const start = [local("A", ["a1"]), local("B", ["b1"])];
    expect(names(moveLine(start, "a1", "B"))).toEqual([[""], ["b1", "a1"]]);
    expect(moveLine(start, "a1", "inconnu")).toEqual(start);
  });

  it("au clavier : d'un cran, puis dans le bloc voisin ; null en bout de recette", () => {
    expect(names(shiftLine(blocks(), "a2", -1))[0]).toEqual(["a2", "a1", "a3", ""]);
    expect(names(shiftLine(blocks(), "a3", 1))).toEqual([
      ["a1", "a2", ""],
      "lien",
      ["a3", "b1", ""],
    ]);
    expect(names(shiftLine(blocks(), "b1", -1))).toEqual([
      ["a1", "a2", "a3", "b1", ""],
      "lien",
      [""],
    ]);
    expect(shiftLine(blocks(), "a1", -1)).toBeNull();
    expect(shiftLine(blocks(), "b1", 1)).toBeNull();
  });
});
