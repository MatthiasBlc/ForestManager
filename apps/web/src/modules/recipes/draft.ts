// Brouillon de l'editeur (D104) : etat du formulaire, conversion depuis une
// recette et vers le corps de l'API, sauvegarde sur l'appareil.
import type { CreateRecipeBody, ImportedRecipe, Recipe, RecipeBlock, Unit } from "@fm/shared";

import type { IngredientLine } from "./components/quantity-input.tsx";

export interface DraftLocalBlock {
  kind: "LOCAL";
  key: string;
  title: string;
  /** `check` marque une ligne importee douteuse. */
  lines: (IngredientLine & { key: string; check?: boolean })[];
  steps: { key: string; text: string }[];
}

/** Lien vers une autre recette [D24] ; quantite dans son unite de rendement [D107]. */
export interface DraftLinkedBlock {
  kind: "RECIPE";
  key: string;
  recipeId: string;
  /** Nom affiche (ou "Recette supprimee", "Recette non disponible"). */
  title: string;
  quantity: string;
  unitId: string | null;
  /** Rendement de la sous-recette, si elle est visible ("ml sur 300"). */
  yieldQuantity: number | null;
}

export type DraftBlock = DraftLocalBlock | DraftLinkedBlock;

export interface Draft {
  title: string;
  yieldQuantity: number;
  yieldUnitId: string | null;
  prepMinutes: string;
  cookMinutes: string;
  restMinutes: string;
  notes: string;
  sourceUrl: string;
  isBase: boolean;
  globalTagIds: string[];
  spaceTagIds: string[];
  blocks: DraftBlock[];
}

/** Cle stable d'une ligne (aussi unique apres restauration d'un brouillon). */
export function newKey(): string {
  return crypto.randomUUID();
}

export function emptyLine(): DraftLocalBlock["lines"][number] {
  return { key: newKey(), quantity: "", unitId: "", name: "", ingredientId: null };
}

export function emptyBlock(): DraftLocalBlock {
  return {
    kind: "LOCAL",
    key: newKey(),
    title: "",
    lines: [emptyLine()],
    steps: [{ key: newKey(), text: "" }],
  };
}

/**
 * Deplace l'ingredient `key` [D233] : a la place de la ligne visee (meme bloc ou
 * autre), ou a la fin du bloc vise, avant sa derniere ligne vide.
 */
export function moveLine(blocks: readonly DraftBlock[], key: string, target: string): DraftBlock[] {
  const find = (id: string) =>
    blocks.findIndex((b) => b.kind === "LOCAL" && b.lines.some((line) => line.key === id));
  const from = blocks[find(key)];
  const onLine = blocks[find(target)];
  const to = onLine ?? blocks.find((b) => b.key === target);
  if (from?.kind !== "LOCAL" || to?.kind !== "LOCAL" || key === target) return [...blocks];
  const line = from.lines.find((l) => l.key === key);
  if (!line) return [...blocks];
  // Index lu avant le retrait : vers le bas dans son bloc, la ligne passe apres la cible.
  const at = onLine ? to.lines.findIndex((l) => l.key === target) : -1;
  const placed = (block: DraftLocalBlock): DraftLocalBlock => {
    const lines = block.lines.filter((l) => l.key !== key);
    if (block === to) {
      const end = lines.findLastIndex((l) => l.name.trim() !== "") + 1;
      lines.splice(at < 0 ? end : at, 0, line);
    }
    return { ...block, lines: lines.length > 0 ? lines : [emptyLine()] };
  };
  return blocks.map((block) => {
    if (block === from) return placed(from);
    return block === to ? placed(to) : block;
  });
}

/** Au clavier : d'un cran, puis dans le bloc local voisin ; null en bout de recette. */
export function shiftLine(
  blocks: readonly DraftBlock[],
  key: string,
  by: -1 | 1
): DraftBlock[] | null {
  const locals = blocks.filter((b): b is DraftLocalBlock => b.kind === "LOCAL");
  const index = locals.findIndex((b) => b.lines.some((line) => line.key === key));
  const block = locals[index];
  if (!block) return null;
  // Les lignes vides en fin de bloc ne comptent pas.
  const last = block.lines.findLastIndex((line) => line.name.trim() !== "");
  const next = block.lines.findIndex((line) => line.key === key) + by;
  const neighbour = next <= last ? block.lines[next] : undefined;
  if (neighbour) return moveLine(blocks, key, neighbour.key);
  const other = locals[index + by];
  if (!other) return null;
  const first = by === 1 ? other.lines[0] : undefined;
  return moveLine(blocks, key, first?.key ?? other.key);
}

export const LINK_STATUS_TITLES = {
  HIDDEN: "Recette non disponible",
  DELETED: "Recette supprimée",
} as const;

export function emptyDraft(): Draft {
  return {
    title: "",
    yieldQuantity: 4,
    yieldUnitId: null,
    prepMinutes: "",
    cookMinutes: "",
    restMinutes: "",
    notes: "",
    sourceUrl: "",
    isBase: false,
    globalTagIds: [],
    spaceTagIds: [],
    blocks: [emptyBlock()],
  };
}

const minutesText = (value: number | null) => (value === null ? "" : String(value));
const quantityText = (value: number | null) =>
  value === null ? "" : String(value).replace(".", ",");

export function draftFromRecipe(recipe: Recipe): Draft {
  return {
    title: recipe.title,
    yieldQuantity: recipe.yieldQuantity,
    yieldUnitId: recipe.yieldUnitId,
    prepMinutes: minutesText(recipe.prepMinutes),
    cookMinutes: minutesText(recipe.cookMinutes),
    restMinutes: minutesText(recipe.restMinutes),
    notes: recipe.notes ?? "",
    sourceUrl: recipe.sourceUrl ?? "",
    isBase: recipe.isBase,
    globalTagIds: recipe.tags.filter((t) => t.scope === "GLOBAL").map((t) => t.id),
    spaceTagIds: recipe.tags.filter((t) => t.scope === "SPACE").map((t) => t.id),
    blocks: recipe.blocks.map(draftBlockOf),
  };
}

function draftBlockOf(block: RecipeBlock): DraftBlock {
  if (block.kind === "RECIPE") {
    return {
      kind: "RECIPE",
      key: newKey(),
      recipeId: block.recipeId,
      title:
        block.recipe?.title ?? LINK_STATUS_TITLES[block.status === "HIDDEN" ? "HIDDEN" : "DELETED"],
      quantity: quantityText(block.quantity),
      unitId: block.unitId,
      yieldQuantity: block.recipe?.yieldQuantity ?? null,
    };
  }
  return {
    kind: "LOCAL",
    key: newKey(),
    title: block.title ?? "",
    lines: [
      ...block.ingredients.map((line) => ({
        key: newKey(),
        quantity: quantityText(line.quantity),
        unitId: line.unitId ?? "",
        name: line.name,
        ingredientId: line.ingredientId,
        note: line.note,
        optional: line.optional,
      })),
      emptyLine(),
    ],
    steps: [...block.steps.map((text) => ({ key: newKey(), text })), { key: newKey(), text: "" }],
  };
}

/**
 * Recette importee (lien ou texte, C3.8) -> brouillon a relire. Les unites
 * passent par leur code ; les ingredients restent a choisir ou a creer (D09).
 */
export function draftFromImport(imported: ImportedRecipe, units: readonly Unit[]): Draft {
  const unitOf = new Map(units.map((unit) => [unit.code, unit.id]));
  const draft = emptyDraft();
  const block = draft.blocks[0] as DraftLocalBlock;
  return {
    ...draft,
    title: imported.title ?? "",
    yieldQuantity: imported.yieldQuantity ?? draft.yieldQuantity,
    prepMinutes: minutesText(imported.prepMinutes),
    cookMinutes: minutesText(imported.cookMinutes),
    restMinutes: minutesText(imported.restMinutes),
    sourceUrl: imported.sourceUrl ?? "",
    blocks: [
      {
        ...block,
        lines: [
          ...imported.ingredients.map((line) => ({
            key: newKey(),
            quantity: quantityText(line.quantity),
            unitId: (line.unitCode && unitOf.get(line.unitCode)) ?? "",
            name: line.name,
            ingredientId: null,
            note: line.note,
            optional: line.optional,
            check: line.check,
          })),
          emptyLine(),
        ],
        steps: [
          ...imported.steps.map((text) => ({ key: newKey(), text })),
          { key: newKey(), text: "" },
        ],
      },
    ],
  };
}

/**
 * Import dans une recette existante [D212] : ingredients, etapes, portions, temps
 * et lien viennent de l'import ; titre, notes, tags et recette de base restent.
 * Un texte colle (sans lien ni portions) garde ceux de la fiche.
 */
export function mergeImport(draft: Draft, imported: ImportedRecipe, units: readonly Unit[]): Draft {
  const read = draftFromImport(imported, units);
  return {
    ...draft,
    yieldQuantity: imported.yieldQuantity ?? draft.yieldQuantity,
    yieldUnitId: imported.yieldQuantity === null ? draft.yieldUnitId : null,
    prepMinutes: read.prepMinutes,
    cookMinutes: read.cookMinutes,
    restMinutes: read.restMinutes,
    sourceUrl: imported.sourceUrl ?? draft.sourceUrl,
    blocks: read.blocks,
  };
}

/** "1,5" -> 1.5 ; "" -> null ; NaN si illisible. */
export function parseQuantity(text: string): number | null {
  const clean = text.trim().replace(",", ".");
  if (!clean) return null;
  return /^\d+(\.\d+)?$/.test(clean) ? Number(clean) : Number.NaN;
}

function parseMinutes(text: string): number | null {
  const clean = text.trim();
  return clean ? Number(clean) : null;
}

export interface DraftErrors {
  title?: string;
  lines: Record<string, string>;
}

/** Erreurs de saisie a corriger avant l'envoi (le schema partage verifie le reste). */
export function draftErrors(draft: Draft): DraftErrors {
  const errors: DraftErrors = { lines: {} };
  if (!draft.title.trim()) errors.title = "Donne un titre à la recette.";
  for (const block of draft.blocks) {
    if (block.kind === "RECIPE") {
      const quantity = parseQuantity(block.quantity);
      if (quantity === null || Number.isNaN(quantity) || quantity === 0) {
        errors.lines[block.key] = "Indique la quantité utilisée.";
      }
      continue;
    }
    for (const line of block.lines) {
      if (!line.name.trim()) continue;
      const quantity = parseQuantity(line.quantity);
      if (Number.isNaN(quantity) || quantity === 0) {
        errors.lines[line.key] = "Quantité non lue : écris un nombre, ou choisis « à goût ».";
      }
    }
  }
  return errors;
}

export function hasErrors(errors: DraftErrors): boolean {
  return errors.title !== undefined || Object.keys(errors.lines).length > 0;
}

/**
 * Corps de l'API. `ids` donne l'identifiant de chaque ligne dont l'ingredient a
 * ete cree a la volee. Les lignes et etapes vides sont ignorees.
 */
export function draftToBody(draft: Draft, ids: ReadonlyMap<string, string>): CreateRecipeBody {
  return {
    title: draft.title.trim(),
    yieldQuantity: draft.yieldQuantity,
    yieldUnitId: draft.yieldUnitId,
    prepMinutes: parseMinutes(draft.prepMinutes),
    cookMinutes: parseMinutes(draft.cookMinutes),
    restMinutes: parseMinutes(draft.restMinutes),
    notes: draft.notes.trim() || null,
    sourceUrl: draft.sourceUrl.trim() || null,
    isBase: draft.isBase,
    globalTagIds: draft.globalTagIds,
    spaceTagIds: draft.spaceTagIds,
    blocks: draft.blocks.map((block) =>
      block.kind === "RECIPE"
        ? {
            kind: "RECIPE" as const,
            recipeId: block.recipeId,
            quantity: parseQuantity(block.quantity) ?? 0,
            unitId: block.unitId,
          }
        : {
            kind: "LOCAL" as const,
            title: block.title.trim() || null,
            ingredients: block.lines
              .filter((line) => line.name.trim())
              .map((line) => ({
                ingredientId: line.ingredientId ?? ids.get(line.key) ?? "",
                quantity: parseQuantity(line.quantity),
                unitId: line.unitId || null,
                note: line.note?.trim() || null,
                optional: line.optional ?? false,
              })),
            steps: block.steps.map((step) => step.text.trim()).filter(Boolean),
          }
    ),
  };
}

// --- Sauvegarde sur l'appareil ---

const PREFIX = "fm:draft:";

/** Cle d'un brouillon : nouvelle recette d'un espace, ou recette a une revision donnee. */
export function draftKey(spaceId: string, recipe?: { id: string; currentRevision: number }) {
  return recipe ? `${PREFIX}${recipe.id}@${recipe.currentRevision}` : `${PREFIX}new:${spaceId}`;
}

export function readDraft(key: string): Draft | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const stored = JSON.parse(raw) as Omit<Draft, "blocks"> & { blocks: object[] };
    // Brouillons d'avant C3.4 : blocs sans `kind`, tous locaux.
    return {
      ...stored,
      blocks: stored.blocks.map((block) => ({ kind: "LOCAL", ...block }) as DraftBlock),
    };
  } catch {
    return null;
  }
}

export function writeDraft(key: string, draft: Draft): void {
  try {
    localStorage.setItem(key, JSON.stringify(draft));
  } catch {
    // Stockage plein ou indisponible : le brouillon n'est qu'un confort.
  }
}

export function clearDraft(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // idem
  }
}

export type SuggestionMark =
  | { kind: "added" }
  | { kind: "changed"; before?: { quantity: number | null; unitId: string | null } };

/**
 * E-SUGGESTION-EDITION : lignes et etapes modifiees ou ajoutees par rapport a la
 * recette (`base`), par cle de `draft`. Blocs apparies par position, ingredients
 * par ingredient (ou nom), etapes par position, comme le diff de l'API [D166].
 */
export function suggestionMarks(base: Draft, draft: Draft): Record<string, SuggestionMark> {
  const marks: Record<string, SuggestionMark> = {};
  const nameOf = (line: { name: string }) => line.name.trim().toLocaleLowerCase("fr");
  draft.blocks.forEach((block, index) => {
    if (block.kind !== "LOCAL") return;
    const original = base.blocks[index];
    const before = original?.kind === "LOCAL" ? original : null;
    for (const line of block.lines) {
      if (!line.name.trim()) continue;
      const match = before?.lines.find((old) =>
        line.ingredientId && old.ingredientId
          ? old.ingredientId === line.ingredientId
          : nameOf(old) === nameOf(line)
      );
      if (!match) marks[line.key] = { kind: "added" };
      else if (
        parseQuantity(match.quantity) !== parseQuantity(line.quantity) ||
        match.unitId !== line.unitId
      ) {
        marks[line.key] = {
          kind: "changed",
          before: { quantity: parseQuantity(match.quantity), unitId: match.unitId || null },
        };
      }
    }
    const oldSteps = before?.steps.map((step) => step.text.trim()).filter(Boolean) ?? [];
    block.steps
      .filter((step) => step.text.trim())
      .forEach((step, i) => {
        const old = oldSteps[i];
        if (old === undefined) marks[step.key] = { kind: "added" };
        else if (old !== step.text.trim()) marks[step.key] = { kind: "changed" };
      });
  });
  return marks;
}
