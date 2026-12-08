// Planning (v2.4.0) : idees de repas dans la generation [D237]. Regle "Idees de
// repas" d'un profil, lien d'un repas vers l'idee dont il vient, idee placee
// sortie de la liste ("Deja planifiees") et "Remettre", tirage.
import { beforeAll, describe, expect, it } from "vitest";

import { createTestApp, loginAs, type Client } from "./helpers/app.ts";
import { db } from "./helpers/db.ts";
import { createSpace, grantModule } from "./helpers/factories.ts";
import { createRecipe } from "./helpers/recipes.ts";
import { ACTORS, clientAs, expectPermission, groupFixture } from "./helpers/roles.ts";

const app = createTestApp();
const UNKNOWN = "00000000-0000-4000-8000-000000000000";

beforeAll(async () => {
  await db.module.update({ where: { code: "meal-plan" }, data: { status: "AVAILABLE" } });
});

async function plannedGroup() {
  const f = await groupFixture();
  await grantModule(f.spaceId, "meal-plan");
  return f;
}

const planOf = (spaceId: string) => `/spaces/${spaceId}/meal-plan`;

async function addIdea(client: Client, spaceId: string, name = "Raclette") {
  const res = await client.post(`${planOf(spaceId)}/ideas`, { name });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body as { id: string; name: string };
}

async function ideas(client: Client, spaceId: string) {
  const res = await client.get(`${planOf(spaceId)}/ideas`);
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body.data as { id: string; name: string; plannedOn: string | null }[];
}

async function plannedOn(client: Client, spaceId: string, ideaId: string) {
  return (await ideas(client, spaceId)).find((idea) => idea.id === ideaId)?.plannedOn;
}

async function linkOf(spaceId: string, date: string, mealTime: "LUNCH" | "DINNER") {
  const row = await db.mealSlot.findFirst({
    where: { spaceId, date: new Date(`${date}T00:00:00.000Z`), mealTime },
    select: { ideaId: true },
  });
  return row?.ideaId;
}

const put = (client: Client, spaceId: string, cell: string, body: Record<string, unknown>) =>
  client.put(`${planOf(spaceId)}/meals/${cell}`, body);

async function defaultProfile(client: Client, spaceId: string): Promise<string> {
  const res = await client.get(`${planOf(spaceId)}/profiles`);
  return (res.body.data as { id: string; isDefault: boolean }[]).find((p) => p.isDefault)!.id;
}

async function preview(client: Client, spaceId: string, body: Record<string, unknown> = {}) {
  const res = await client.post(`${planOf(spaceId)}/generate`, {
    profileId: await defaultProfile(client, spaceId),
    from: "2026-11-09",
    to: "2026-11-15",
    ...body,
  });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body as {
    proposals: {
      date: string;
      mealTime: string;
      pick: { kind: string; idea?: { id: string } } | null;
      reason: Record<string, unknown> | null;
      seenUpdatedAt: string | null;
    }[];
    warnings: Record<string, unknown>[];
  };
}

const ideaPicks = (result: Awaited<ReturnType<typeof preview>>) =>
  result.proposals.flatMap((p) => (p.pick?.kind === "IDEA" ? [p.pick.idea!.id] : []));

describe("lien du repas vers son idee (D237)", () => {
  it("garder ce planning : l'idee placee sort de la liste, avec la date de son repas", async () => {
    const f = await plannedGroup();
    const owner = await loginAs(f.owner, app);
    const idea = await addIdea(owner, f.spaceId);
    const res = await owner.post(`${planOf(f.spaceId)}/generate/apply`, {
      cells: [
        {
          date: "2026-11-10",
          mealTime: "DINNER",
          pick: { kind: "IDEA", ideaId: idea.id },
          seenUpdatedAt: null,
        },
      ],
    });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(await linkOf(f.spaceId, "2026-11-10", "DINNER")).toBe(idea.id);
    expect(await plannedOn(owner, f.spaceId, idea.id)).toBe("2026-11-10");
  });

  it("saisie avec l'idee : lien ecrit ; idee inconnue ou d'un autre espace refusee", async () => {
    const f = await plannedGroup();
    const member = await loginAs(f.member, app);
    const idea = await addIdea(member, f.spaceId);
    const res = await put(member, f.spaceId, "2026-11-10/DINNER", {
      kind: "TEXT",
      text: "Raclette",
      ideaId: idea.id,
    });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(await linkOf(f.spaceId, "2026-11-10", "DINNER")).toBe(idea.id);

    const other = await createSpace(f.member.id, { name: "Ailleurs" });
    await grantModule(other.id, "meal-plan");
    const foreign = await addIdea(member, other.id);
    for (const ideaId of [UNKNOWN, foreign.id]) {
      const refused = await put(member, f.spaceId, "2026-11-11/DINNER", {
        kind: "TEXT",
        text: "Raclette",
        ideaId,
      });
      expect(refused.body.error?.code, ideaId).toBe("MEAL_002");
    }
  });

  it("le lien survit au commentaire, aux portions et au verrou ; tombe si le texte change", async () => {
    const f = await plannedGroup();
    const member = await loginAs(f.member, app);
    const idea = await addIdea(member, f.spaceId);
    const cell = "2026-11-10/DINNER";
    await put(member, f.spaceId, cell, { kind: "TEXT", text: "Raclette", ideaId: idea.id });
    await put(member, f.spaceId, cell, {
      kind: "TEXT",
      text: "Raclette",
      comment: "Chez Lea",
      servings: 6,
      locked: true,
    });
    expect(await linkOf(f.spaceId, "2026-11-10", "DINNER")).toBe(idea.id);
    await put(member, f.spaceId, cell, { kind: "TEXT", text: "Fondue" });
    expect(await linkOf(f.spaceId, "2026-11-10", "DINNER")).toBeNull();
    expect(await plannedOn(member, f.spaceId, idea.id)).toBeNull();
  });

  it("le lien tombe : recette, Pas de repas, repas retire", async () => {
    const f = await plannedGroup();
    const member = await loginAs(f.member, app);
    const idea = await addIdea(member, f.spaceId);
    const recipe = await createRecipe(member, f.spaceId, { title: "Dahl" });
    const link = (cell: string) =>
      put(member, f.spaceId, cell, { kind: "TEXT", text: "Raclette", ideaId: idea.id });
    await link("2026-11-10/DINNER");
    await put(member, f.spaceId, "2026-11-10/DINNER", { kind: "RECIPE", recipeId: recipe.id });
    expect(await linkOf(f.spaceId, "2026-11-10", "DINNER")).toBeNull();
    await link("2026-11-10/DINNER");
    await put(member, f.spaceId, "2026-11-10/DINNER", { kind: "SKIPPED" });
    expect(await linkOf(f.spaceId, "2026-11-10", "DINNER")).toBeNull();
    await link("2026-11-10/DINNER");
    await member.delete(`${planOf(f.spaceId)}/meals/2026-11-10/DINNER`);
    expect(await plannedOn(member, f.spaceId, idea.id)).toBeNull();
  });

  it("le lien suit le repas a l'echange ; plusieurs repas : le plus tardif", async () => {
    const f = await plannedGroup();
    const member = await loginAs(f.member, app);
    const idea = await addIdea(member, f.spaceId);
    await put(member, f.spaceId, "2026-11-10/DINNER", {
      kind: "TEXT",
      text: "Raclette",
      ideaId: idea.id,
    });
    const swap = await member.post(`${planOf(f.spaceId)}/meals/swap`, {
      a: { date: "2026-11-10", mealTime: "DINNER" },
      b: { date: "2026-11-12", mealTime: "LUNCH" },
    });
    expect(swap.status, JSON.stringify(swap.body)).toBe(200);
    expect(await linkOf(f.spaceId, "2026-11-12", "LUNCH")).toBe(idea.id);
    expect(await plannedOn(member, f.spaceId, idea.id)).toBe("2026-11-12");
    await put(member, f.spaceId, "2026-11-08/LUNCH", {
      kind: "TEXT",
      text: "Raclette",
      ideaId: idea.id,
    });
    expect(await plannedOn(member, f.spaceId, idea.id)).toBe("2026-11-12");
  });

  it("garder ce planning remplace un repas lie : le lien tombe", async () => {
    const f = await plannedGroup();
    const owner = await loginAs(f.owner, app);
    const idea = await addIdea(owner, f.spaceId);
    const recipe = await createRecipe(owner, f.spaceId, { title: "Dahl" });
    const meal = await put(owner, f.spaceId, "2026-11-10/DINNER", {
      kind: "TEXT",
      text: "Raclette",
      ideaId: idea.id,
    });
    const res = await owner.post(`${planOf(f.spaceId)}/generate/apply`, {
      cells: [
        {
          date: "2026-11-10",
          mealTime: "DINNER",
          pick: { kind: "RECIPE", recipeId: recipe.id },
          seenUpdatedAt: meal.body.updatedAt,
        },
      ],
    });
    expect(res.body.conflicts).toEqual([]);
    expect(await plannedOn(owner, f.spaceId, idea.id)).toBeNull();
  });
});

describe("Remettre dans les idees (D237)", () => {
  it("detache les repas lies : ils restent au planning, en texte", async () => {
    const f = await plannedGroup();
    const member = await loginAs(f.member, app);
    const idea = await addIdea(member, f.spaceId);
    for (const cell of ["2026-11-10/DINNER", "2026-11-12/LUNCH"]) {
      await put(member, f.spaceId, cell, { kind: "TEXT", text: "Raclette", ideaId: idea.id });
    }
    const res = await member.post(`${planOf(f.spaceId)}/ideas/${idea.id}/restore`);
    expect(res.status, JSON.stringify(res.body)).toBe(204);
    expect(await plannedOn(member, f.spaceId, idea.id)).toBeNull();
    expect(
      await db.mealSlot.findMany({
        where: { spaceId: f.spaceId },
        select: { text: true, ideaId: true },
      })
    ).toEqual([
      { text: "Raclette", ideaId: null },
      { text: "Raclette", ideaId: null },
    ]);
  });

  it("idee inconnue ou retiree : MEAL_002", async () => {
    const f = await plannedGroup();
    const member = await loginAs(f.member, app);
    const res = await member.post(`${planOf(f.spaceId)}/ideas/${UNKNOWN}/restore`);
    expect(res.body.error.code).toBe("MEAL_002");
  });

  for (const actor of ACTORS) {
    const allowed = actor === "MEMBER" || actor === "MODERATOR" || actor === "OWNER";
    it(`remettre une idee - ${actor} ${allowed ? "autorise" : "refuse"}`, async () => {
      const f = await plannedGroup();
      const idea = await db.mealIdea.create({ data: { spaceId: f.spaceId, name: "Soupe" } });
      const client = await clientAs(actor, f, app);
      expectPermission(
        actor,
        allowed,
        await client.post(`${planOf(f.spaceId)}/ideas/${idea.id}/restore`)
      );
    });
  }
});

describe("regle Idees de repas (D237)", () => {
  async function ideasRule(client: Client, spaceId: string, body: Record<string, unknown> = {}) {
    const profileId = await defaultProfile(client, spaceId);
    return client.post(`${planOf(spaceId)}/profiles/${profileId}/rules`, {
      target: { kind: "IDEAS" },
      ...body,
    });
  }

  it("une regle cible les idees : poids, repas, frequences et delai entre deux", async () => {
    const f = await plannedGroup();
    const owner = await loginAs(f.owner, app);
    const res = await ideasRule(owner, f.spaceId, {
      weight: 0.5,
      mealTime: "DINNER",
      frequencyMax: 2,
      tagCooldownDays: 3,
    });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    expect(res.body).toMatchObject({
      target: { kind: "IDEAS" },
      weight: 0.5,
      mealTime: "DINNER",
      frequencyMax: 2,
      frequencyPer: "PER_WEEK",
      tagCooldownDays: 3,
      recipeCooldownDays: null,
    });
    const refused = await ideasRule(owner, f.spaceId, { recipeCooldownDays: 2 });
    expect(refused.body.error.code).toBe("VALIDATION_001");
  });

  it("poids nul : plus aucune idee proposee", async () => {
    const f = await plannedGroup();
    const owner = await loginAs(f.owner, app);
    await createRecipe(owner, f.spaceId, { title: "Dahl" });
    await addIdea(owner, f.spaceId);
    await ideasRule(owner, f.spaceId, { weight: 0 });
    expect(ideaPicks(await preview(owner, f.spaceId))).toEqual([]);
  });

  it("minimum non atteint : avertissement sur les idees ; interrupteur eteint : la regle dort", async () => {
    const f = await plannedGroup();
    const owner = await loginAs(f.owner, app);
    await createRecipe(owner, f.spaceId, { title: "Dahl" });
    await addIdea(owner, f.spaceId);
    await ideasRule(owner, f.spaceId, { frequencyMin: 2, frequencyPer: "PER_PERIOD" });
    const short = await preview(owner, f.spaceId);
    expect(short.warnings).toEqual([
      expect.objectContaining({
        code: "MIN_NOT_MET",
        subject: { kind: "IDEAS" },
        required: 2,
        actual: 1,
      }),
    ]);
    const profileId = await defaultProfile(owner, f.spaceId);
    await owner.patch(`${planOf(f.spaceId)}/profiles/${profileId}`, { useIdeas: false });
    const asleep = await preview(owner, f.spaceId);
    expect(asleep.warnings).toEqual([]);
    expect(ideaPicks(asleep)).toEqual([]);
  });

  it("raisons : la frequence maximale des idees, et le nom d'un tag", async () => {
    const f = await plannedGroup();
    const owner = await loginAs(f.owner, app);
    await addIdea(owner, f.spaceId, "Raclette");
    await addIdea(owner, f.spaceId, "Fondue");
    await ideasRule(owner, f.spaceId, { frequencyMax: 1, frequencyPer: "PER_PERIOD" });
    const result = await preview(owner, f.spaceId, { to: "2026-11-09" });
    expect(result.proposals[1]?.reason).toEqual({
      code: "FREQUENCY_MAX",
      subjects: [{ kind: "IDEAS" }],
    });

    const tag = await owner.post(`/spaces/${f.spaceId}/recipes/tags`, { name: "Pates" });
    await createRecipe(owner, f.spaceId, { title: "Carbo", spaceTagIds: [tag.body.id] });
    const profileId = await defaultProfile(owner, f.spaceId);
    await owner.patch(`${planOf(f.spaceId)}/profiles/${profileId}`, {
      useIdeas: false,
      cooldownDays: 0,
    });
    await owner.post(`${planOf(f.spaceId)}/profiles/${profileId}/rules`, {
      target: { kind: "TAG", tagId: tag.body.id },
      tagCooldownDays: 3,
    });
    const tagged = await preview(owner, f.spaceId, { to: "2026-11-09" });
    expect(tagged.proposals[1]?.reason).toEqual({
      code: "TAG_COOLDOWN",
      subjects: [{ kind: "TAG", id: tag.body.id, name: "Pates" }],
    });
  });
});

describe("tirage (D237)", () => {
  it("une idee deja planifiee n'est plus proposee ; celle d'un repas remplace l'est", async () => {
    const f = await plannedGroup();
    const owner = await loginAs(f.owner, app);
    const elsewhere = await addIdea(owner, f.spaceId, "Raclette");
    const replaced = await addIdea(owner, f.spaceId, "Fondue");
    await put(owner, f.spaceId, "2026-12-20/DINNER", {
      kind: "TEXT",
      text: "Raclette",
      ideaId: elsewhere.id,
    });
    await put(owner, f.spaceId, "2026-11-09/DINNER", {
      kind: "TEXT",
      text: "Fondue",
      ideaId: replaced.id,
    });
    const result = await preview(owner, f.spaceId, {
      from: "2026-11-09",
      to: "2026-11-09",
      replace: true,
    });
    expect(ideaPicks(result)).toEqual([replaced.id]);
  });

  it("proposer un autre repas ecarte l'idee du repas et les idees deja planifiees", async () => {
    const f = await plannedGroup();
    const member = await loginAs(f.member, app);
    const current = await addIdea(member, f.spaceId, "Raclette");
    const planned = await addIdea(member, f.spaceId, "Fondue");
    await put(member, f.spaceId, "2026-11-10/DINNER", {
      kind: "TEXT",
      text: "Raclette du dimanche",
      ideaId: current.id,
    });
    await put(member, f.spaceId, "2026-12-20/DINNER", {
      kind: "TEXT",
      text: "Fondue",
      ideaId: planned.id,
    });
    const res = await member.post(`${planOf(f.spaceId)}/meals/2026-11-10/DINNER/suggest`);
    expect(res.body).toEqual({ pick: null, reason: { code: "NO_RECIPE" } });
  });
});
