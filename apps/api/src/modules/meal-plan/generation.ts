// Generation du planning [D110, D113, D184] : charge la situation (reglages,
// profil resolu, pool, idees, repas de la periode et autour), appelle le domaine
// pur, puis met en forme. L'apercu n'ecrit rien ; "Garder" n'ecrase pas une case
// modifiee depuis le tirage ; "Proposer un autre repas" n'ecrit rien non plus.
// Idees [D237] : seules celles de la liste sont candidates, plus celles liees a un
// repas de la periode (le domaine les ecarte tant que leur repas reste) ; un
// repas ecrit a partir d'une idee garde le lien, un remplacement le fait tomber.
import type {
  ApplyGenerationBody,
  ApplyGenerationResult,
  EmptyReason,
  GenerationPreview,
  MealCell,
  RuleSubject,
  SuggestMealResult,
} from "@fm/shared";

import type { Context } from "../../core/context.ts";
import { Prisma } from "../../core/db/client.ts";
import { AppError } from "../../core/http/errors.ts";
import { requiredService, type PoolRecipeInfo } from "../services.ts";
import {
  generate,
  IDEAS_TAG,
  type DatedCell,
  type EmptyReason as DomainReason,
  type ExistingMeal,
  type GenerationResult,
  type MealPick,
  type PlacedMeal,
} from "./domain/generate.ts";
import {
  assertPlanned,
  cellWhere,
  mealSelect,
  present,
  toDbDate,
  toIsoDate,
  type MealRow,
} from "./meals.ts";
import {
  assertUsableTag,
  defaultProfileId,
  resolveProfile,
  tagNames,
  type ResolvedProfile,
} from "./profiles.ts";
import { readSettings } from "./settings.ts";

const DAY_MS = 86_400_000;
const shift = (iso: string, days: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

interface Situation {
  profile: ResolvedProfile;
  pool: Map<string, PoolRecipeInfo>;
  ideas: Map<string, { id: string; name: string; comment: string | null }>;
  mealTimes: readonly ("LUNCH" | "DINNER")[];
  weekStartsOn: Parameters<typeof generate>[0]["weekStartsOn"];
  /** Repas ecrits de la periode, par case. */
  inPeriod: Map<
    string,
    {
      kind: ExistingMeal["kind"];
      recipeId: string | null;
      text: string | null;
      ideaId: string | null;
      locked: boolean;
      updatedAt: Date;
    }
  >;
  context: PlacedMeal[];
}

const key = (date: string, mealTime: string) => `${date}/${mealTime}`;

/** Repas deja place, vu par le domaine : recette avec ses tags, ou idee liee. */
function placed(
  date: string,
  mealTime: PlacedMeal["mealTime"],
  row: { recipeId: string | null; ideaId: string | null },
  pool: ReadonlyMap<string, PoolRecipeInfo>
): PlacedMeal {
  return {
    date,
    mealTime,
    recipeId: row.recipeId,
    tagIds: row.recipeId ? (pool.get(row.recipeId)?.tagIds ?? []) : [],
    ideaId: row.ideaId,
  };
}

async function loadSituation(
  ctx: Context,
  spaceId: string,
  profileId: string,
  from: string,
  to: string
): Promise<Situation> {
  const settings = await readSettings(ctx.db, spaceId);
  const poolRows = await requiredService(ctx, "recipes.catalog").pool(spaceId);
  const pool = new Map(poolRows.map((recipe) => [recipe.id, recipe]));
  const profile = await resolveProfile(ctx.db, spaceId, profileId, new Set(pool.keys()));
  // Autour de la periode : les delais, et les semaines a cheval pour les frequences.
  const gap = Math.max(
    6,
    profile.input.cooldownDays,
    ...profile.input.rules.map((rule) =>
      Math.max(rule.tagCooldownDays ?? 0, rule.recipeCooldownDays ?? 0)
    )
  );
  const [rows, ideaRows] = await Promise.all([
    ctx.db.mealSlot.findMany({
      where: {
        spaceId,
        date: { gte: toDbDate(shift(from, -gap)), lte: toDbDate(shift(to, gap)) },
      },
      select: {
        date: true,
        mealTime: true,
        kind: true,
        recipeId: true,
        text: true,
        ideaId: true,
        locked: true,
        updatedAt: true,
      },
    }),
    // Candidates : sans repas lie hors des cases de la periode [D237].
    ctx.db.mealIdea.findMany({
      where: {
        spaceId,
        deletedAt: null,
        meals: {
          none: {
            OR: [
              { date: { lt: toDbDate(from) } },
              { date: { gt: toDbDate(to) } },
              { mealTime: { notIn: [...settings.mealTimes] } },
            ],
          },
        },
      },
      select: { id: true, name: true, comment: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);
  const inPeriod: Situation["inPeriod"] = new Map();
  const context: PlacedMeal[] = [];
  for (const row of rows) {
    const date = toIsoDate(row.date);
    if (date >= from && date <= to) {
      inPeriod.set(key(date, row.mealTime), row);
    } else if ((row.kind === "RECIPE" && row.recipeId) || row.ideaId) {
      context.push(placed(date, row.mealTime, row, pool));
    }
  }
  return {
    profile,
    pool,
    ideas: new Map(ideaRows.map((idea) => [idea.id, idea])),
    mealTimes: settings.mealTimes,
    weekStartsOn: settings.weekStartsOn,
    inPeriod,
    context,
  };
}

function run(
  situation: Situation,
  from: string,
  to: string,
  replace: boolean,
  cells?: readonly DatedCell[]
): GenerationResult {
  const meals = [...situation.inPeriod.entries()].map(([cell, row]): ExistingMeal => {
    const [date = "", mealTime = "LUNCH"] = cell.split("/");
    return {
      date,
      mealTime: mealTime as ExistingMeal["mealTime"],
      kind: row.kind,
      recipeId: row.recipeId,
      tagIds: row.recipeId ? (situation.pool.get(row.recipeId)?.tagIds ?? []) : [],
      locked: row.locked,
      ideaId: row.ideaId,
    };
  });
  return generate({
    from,
    to,
    mealTimes: situation.mealTimes,
    weekStartsOn: situation.weekStartsOn,
    meals,
    context: situation.context,
    profile: situation.profile.input,
    recipes: [...situation.pool.values()],
    ideas: [...situation.ideas.values()],
    replace,
    random: Math.random,
    ...(cells ? { cells } : {}),
  });
}

/** Sujets cites par les raisons et les avertissements : tags nommes, ou les idees [D237]. */
async function namesFor(ctx: Context, result: GenerationResult) {
  const ids = [
    ...result.proposals.flatMap((p) => {
      const reason = p.reason;
      if (!reason) return [];
      if (reason.code === "PIN") return [reason.tagId];
      if (reason.code === "TAG_COOLDOWN" || reason.code === "FREQUENCY_MAX") return reason.tagIds;
      return [];
    }),
    ...result.warnings.map((warning) => warning.tagId),
  ].filter((id) => id !== IDEAS_TAG);
  const names = await tagNames(ctx.db, ids);
  return {
    tag: (id: string) => ({ id, name: names.get(id) ?? "" }),
    subject: (id: string): RuleSubject =>
      id === IDEAS_TAG ? { kind: "IDEAS" } : { kind: "TAG", id, name: names.get(id) ?? "" },
  };
}

type Names = Awaited<ReturnType<typeof namesFor>>;

function reasonView(reason: DomainReason, names: Names): EmptyReason {
  switch (reason.code) {
    case "PIN":
      return { code: "PIN", tag: names.tag(reason.tagId) };
    case "TAG_COOLDOWN":
    case "FREQUENCY_MAX":
      return { code: reason.code, subjects: reason.tagIds.map(names.subject) };
    default:
      return reason;
  }
}

export async function previewGeneration(
  ctx: Context,
  spaceId: string,
  body: {
    profileId: string;
    from: string;
    to: string;
    replace: boolean;
    cells?: readonly DatedCell[] | undefined;
  }
): Promise<GenerationPreview> {
  const situation = await loadSituation(ctx, spaceId, body.profileId, body.from, body.to);
  for (const tagId of new Set(
    (body.cells ?? []).flatMap((c) => (c.state === "PINNED" ? [c.tagId] : []))
  )) {
    await assertUsableTag(ctx.db, spaceId, tagId);
  }
  const result = run(situation, body.from, body.to, body.replace, body.cells);
  const names = await namesFor(ctx, result);
  return {
    profile: { id: situation.profile.id, name: situation.profile.name },
    from: body.from,
    to: body.to,
    replace: body.replace,
    proposals: result.proposals.map((p) => {
      const seen = situation.inPeriod.get(key(p.date, p.mealTime));
      const recipe = p.pick?.kind === "RECIPE" ? situation.pool.get(p.pick.id) : undefined;
      const idea = p.pick?.kind === "IDEA" ? situation.ideas.get(p.pick.id) : undefined;
      return {
        date: p.date,
        mealTime: p.mealTime,
        pick: recipe
          ? { kind: "RECIPE", recipe: { id: recipe.id, title: recipe.title } }
          : idea
            ? { kind: "IDEA", idea: { id: idea.id, name: idea.name } }
            : null,
        reason: p.reason ? reasonView(p.reason, names) : null,
        kept:
          p.keeps && seen
            ? {
                text:
                  (seen.recipeId ? situation.pool.get(seen.recipeId)?.title : undefined) ??
                  seen.text ??
                  "",
              }
            : null,
        seenUpdatedAt: seen ? seen.updatedAt.toISOString() : null,
      };
    }),
    skipped: result.skipped,
    warnings: result.warnings.map((warning) =>
      warning.code === "MIN_NOT_MET"
        ? {
            code: warning.code,
            subject: names.subject(warning.tagId),
            required: warning.required,
            actual: warning.actual,
            from: warning.from,
            to: warning.to,
          }
        : {
            code: warning.code,
            subject: names.subject(warning.tagId),
            max: warning.max,
            actual: warning.actual,
            from: warning.from,
            to: warning.to,
          }
    ),
  };
}

/** Contenu ecrit pour un choix de la generation (non verrouille, portions par defaut). */
async function contentOf(
  ctx: Context,
  spaceId: string,
  viewerId: string,
  pick: { kind: "RECIPE"; recipeId: string } | { kind: "IDEA"; ideaId: string }
) {
  if (pick.kind === "RECIPE") {
    const found = await requiredService(ctx, "recipes.catalog").visible(spaceId, viewerId, [
      pick.recipeId,
    ]);
    const recipe = found.get(pick.recipeId);
    if (!recipe) return null;
    return {
      kind: "RECIPE" as const,
      recipeId: recipe.id,
      text: recipe.title,
      comment: null,
      ideaId: null,
    };
  }
  const idea = await ctx.db.mealIdea.findFirst({
    where: { id: pick.ideaId, spaceId, deletedAt: null },
    select: { id: true, name: true, comment: true },
  });
  if (!idea) return null;
  return {
    kind: "TEXT" as const,
    recipeId: null,
    text: idea.name,
    comment: idea.comment,
    ideaId: idea.id,
  };
}

const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";

export async function applyGeneration(
  ctx: Context,
  spaceId: string,
  userId: string,
  body: ApplyGenerationBody
): Promise<ApplyGenerationResult> {
  await assertPlanned(ctx, spaceId, body.cells);
  const written: MealRow[] = [];
  const conflicts: MealCell[] = [];
  for (const cell of body.cells) {
    const target = { date: cell.date, mealTime: cell.mealTime };
    const content = await contentOf(ctx, spaceId, userId, cell.pick);
    let done = false;
    if (content) {
      const data = { ...content, servings: null, locked: false, updatedById: userId };
      if (cell.seenUpdatedAt === null) {
        try {
          written.push(
            await ctx.db.mealSlot.create({
              data: { spaceId, date: toDbDate(cell.date), mealTime: cell.mealTime, ...data },
              select: mealSelect,
            })
          );
          done = true;
        } catch (error) {
          if (!isUniqueViolation(error)) throw error;
        }
      } else {
        // Ecrit seulement si la case n'a pas bouge depuis le tirage (ni verrouillee).
        const { count } = await ctx.db.mealSlot.updateMany({
          where: {
            spaceId,
            date: toDbDate(cell.date),
            mealTime: cell.mealTime,
            updatedAt: new Date(cell.seenUpdatedAt),
            locked: false,
          },
          data,
        });
        if (count === 1) {
          written.push(
            await ctx.db.mealSlot.findUniqueOrThrow({
              where: cellWhere(spaceId, target),
              select: mealSelect,
            })
          );
          done = true;
        }
      }
    }
    if (!done) conflicts.push(target);
  }
  return { data: await present(ctx, spaceId, userId, written), conflicts };
}

/**
 * "Proposer un autre repas" : profil par defaut, repas actuel ecarte, exclusions
 * ignorees. N'ecrit rien : "Garder" enregistre le repas comme une saisie [D233].
 * `seen` : propositions deja vues, ecartees ; s'il ne reste qu'elles, on recommence
 * sans reproposer la derniere.
 */
export async function suggestMeal(
  ctx: Context,
  spaceId: string,
  cell: MealCell,
  seen: readonly MealPick[]
): Promise<SuggestMealResult> {
  await assertPlanned(ctx, spaceId, [cell]);
  const current = await ctx.db.mealSlot.findUnique({
    where: cellWhere(spaceId, cell),
    select: { kind: true, recipeId: true, text: true, ideaId: true, locked: true },
  });
  if (current?.locked) throw new AppError("MEAL_009");
  const profileId = await defaultProfileId(ctx.db, spaceId);
  const situation = await loadSituation(ctx, spaceId, profileId, cell.date, cell.date);
  // Les autres repas du jour comptent comme deja places.
  for (const [other, row] of situation.inPeriod) {
    const [date = "", mealTime = "LUNCH"] = other.split("/");
    if (other === key(cell.date, cell.mealTime)) continue;
    if ((row.kind !== "RECIPE" || !row.recipeId) && !row.ideaId) continue;
    situation.context.push(placed(date, mealTime as PlacedMeal["mealTime"], row, situation.pool));
  }
  const avoid: MealPick | undefined =
    current?.kind === "RECIPE" && current.recipeId
      ? { kind: "RECIPE", id: current.recipeId }
      : current?.ideaId
        ? { kind: "IDEA", id: current.ideaId }
        : undefined;
  const draw = (skipped: readonly MealPick[]) => {
    const fresh = (kind: MealPick["kind"], id: string) =>
      !skipped.some((pick) => pick.kind === kind && pick.id === id);
    return generate({
      from: cell.date,
      to: cell.date,
      mealTimes: [cell.mealTime],
      weekStartsOn: situation.weekStartsOn,
      meals: [],
      context: situation.context,
      profile: { ...situation.profile.input, exclusions: [] },
      recipes: [...situation.pool.values()].filter((recipe) => fresh("RECIPE", recipe.id)),
      ideas: [...situation.ideas.values()].filter(
        // Une idee deja ecrite dans cette case n'est pas reproposee.
        (idea) =>
          fresh("IDEA", idea.id) && !(current?.kind === "TEXT" && current.text === idea.name)
      ),
      replace: true,
      random: Math.random,
      ...(avoid ? { avoid } : {}),
    });
  };
  let result = draw(seen);
  if (!result.proposals[0]?.pick && seen.length > 1) result = draw(seen.slice(-1));
  // Une seule proposition possible : la meme, plutot que rien.
  if (!result.proposals[0]?.pick && seen.length > 0) result = draw([]);
  const proposal = result.proposals[0];
  const pick = proposal?.pick;
  const recipe = pick?.kind === "RECIPE" ? situation.pool.get(pick.id) : undefined;
  if (recipe) {
    return {
      pick: { kind: "RECIPE", recipe: { id: recipe.id, title: recipe.title } },
      reason: null,
    };
  }
  const idea = pick?.kind === "IDEA" ? situation.ideas.get(pick.id) : undefined;
  if (idea) {
    return {
      pick: { kind: "IDEA", idea: { id: idea.id, name: idea.name, comment: idea.comment } },
      reason: null,
    };
  }
  const names = await namesFor(ctx, result);
  return {
    pick: null,
    reason: proposal?.reason ? reasonView(proposal.reason, names) : { code: "NO_RECIPE" },
  };
}
