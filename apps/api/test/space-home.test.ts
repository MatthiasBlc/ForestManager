// Accueil d'un espace groupe [D236] : reglage par personne, accueil de depart
// propose par l'OWNER, widgets limites a l'espace, droits et temps reel.
import {
  activityWidgetSchema,
  mealIdeasWidgetSchema,
  modulePermissionDefinition,
  pendingWidgetSchema,
  recentRecipesWidgetSchema,
  shoppingListWidgetSchema,
  whatToCookSchema,
  spaceHomeResponseSchema,
  upcomingMealsWidgetSchema,
  type RealtimeEvent,
  type SpaceHomeResponse,
} from "@fm/shared";
import { TEST_PASSWORD } from "@fm/test-utils";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { createRealtime } from "../src/core/realtime/hub.ts";
import { HOME_PERMISSIONS } from "../src/modules/home/permissions.ts";
import { createTestApp, loginAs, type Client } from "./helpers/app.ts";
import { db } from "./helpers/db.ts";
import { addMember, createSpace, createUser, grantModule } from "./helpers/factories.ts";
import { createRecipe, recipeBody } from "./helpers/recipes.ts";
import {
  ACTORS,
  allowedFor,
  clientAs,
  expectPermission,
  groupFixture,
  type GroupFixture,
} from "./helpers/roles.ts";

const app = createTestApp();

async function spaceHome(client: Client, spaceId: string): Promise<SpaceHomeResponse> {
  const res = await client.get(`/spaces/${spaceId}/home`);
  expect(res.status).toBe(200);
  return spaceHomeResponseSchema.parse(res.body);
}

const keys = (body: SpaceHomeResponse) => body.widgets.map((w) => w.key);
const data = (body: SpaceHomeResponse, key: string) =>
  body.widgets.find((w) => w.key === key)?.data;
const layout = (widgets: string[]) => ({ layout: { widgets, shortcuts: [] } });

/** Widgets du defaut de l'application, modules Recettes et Planning actifs. */
const START = ["home.shortcuts", "meal-plan.upcoming", "recipes.recent"];

function day(days: number): Date {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + days);
  return date;
}

/** Groupe avec le Planning, son OWNER et un membre connectes. */
async function famille() {
  const owner = await createUser();
  const member = await createUser();
  const space = await createSpace(owner.id, { name: "Famille" });
  await addMember(space.id, member.id);
  await grantModule(space.id, "meal-plan");
  return {
    space,
    owner,
    member,
    ownerClient: await loginAs(owner, app),
    memberClient: await loginAs(member, app),
  };
}

describe("GET /spaces/:id/home", () => {
  it("defaut de l'application : widgets de depart des modules actifs de l'espace", async () => {
    const { space, ownerClient } = await famille();
    const body = await spaceHome(ownerClient, space.id);
    expect(body.available).toEqual([
      { key: "home.shortcuts", default: true },
      { key: "meal-plan.upcoming", default: true },
      { key: "meal-plan.most-cooked", default: false },
      { key: "recipes.recent", default: true },
      { key: "meal-plan.ideas", default: false },
      { key: "recipes.what-to-cook", default: false },
      { key: "core.activity", default: false },
    ]);
    expect(keys(body)).toEqual(START);
    expect(body).toMatchObject({ custom: false, proposed: false, matchesStart: true });
    // Le reglage de depart garde les widgets des modules eteints (Courses), caches.
    expect(body.layout).toEqual({
      widgets: ["home.shortcuts", "meal-plan.upcoming", "shopping.list", "recipes.recent"],
      shortcuts: [
        { kind: "action", id: "recipes.add" },
        { kind: "action", id: "shopping.from-plan" },
        { kind: "action", id: "meal-plan.generate" },
      ],
    });
  });

  it("donnees limitees a l'espace", async () => {
    const { space, owner, ownerClient } = await famille();
    const amis = await createSpace(owner.id, { name: "Amis" });
    await grantModule(amis.id, "meal-plan");
    await createRecipe(ownerClient, space.id, { title: "Dahl" });
    await createRecipe(ownerClient, amis.id, { title: "Tarte" });
    await createRecipe(ownerClient, owner.personalSpaceId, { title: "Perso" });
    await db.mealSlot.createMany({
      data: [
        { spaceId: space.id, date: day(1), mealTime: "DINNER", kind: "TEXT", text: "Soupe" },
        { spaceId: amis.id, date: day(1), mealTime: "DINNER", kind: "TEXT", text: "Raclette" },
      ],
    });
    for (let i = 0; i < 7; i++) {
      await db.activityEvent.create({
        data: { spaceId: space.id, type: "core.space.exported", actorId: owner.id },
      });
    }
    await db.activityEvent.create({
      data: { spaceId: amis.id, type: "core.space.exported", actorId: owner.id },
    });
    await ownerClient.put(
      `/spaces/${space.id}/home`,
      layout(["meal-plan.upcoming", "recipes.recent", "core.activity"])
    );

    const body = await spaceHome(ownerClient, space.id);
    const recent = recentRecipesWidgetSchema.parse(data(body, "recipes.recent"));
    expect(recent.recipes.map((r) => r.title)).toEqual(["Dahl"]);
    const upcoming = upcomingMealsWidgetSchema.parse(data(body, "meal-plan.upcoming"));
    expect(upcoming.spaces.map((s) => s.spaceId)).toEqual([space.id]);
    expect(upcoming.spaces[0]?.meals.map((m) => m.title)).toEqual(["Soupe"]);
    // Activite : les 5 derniers evenements de l'espace seulement.
    const activity = activityWidgetSchema.parse(data(body, "core.activity"));
    expect(activity.events).toHaveLength(5);
    expect(activity.events.every((e) => e.spaceId === space.id)).toBe(true);
  });

  it("un widget dont le module est eteint n'est ni propose ni affiche, et revient avec lui", async () => {
    const { space, ownerClient } = await famille();
    await ownerClient.put(
      `/spaces/${space.id}/home`,
      layout(["recipes.recent", "meal-plan.most-cooked"])
    );
    await grantModule(space.id, "meal-plan", false);
    const off = await spaceHome(ownerClient, space.id);
    expect(off.available.map((w) => w.key)).toEqual([
      "home.shortcuts",
      "recipes.recent",
      "recipes.what-to-cook",
      "core.activity",
    ]);
    expect(keys(off)).toEqual(["recipes.recent"]);
    // Le reglage garde le widget cache.
    expect(off.layout.widgets).toEqual(["recipes.recent", "meal-plan.most-cooked"]);

    await grantModule(space.id, "meal-plan", true);
    expect(keys(await spaceHome(ownerClient, space.id))).toEqual([
      "recipes.recent",
      "meal-plan.most-cooked",
    ]);
  });

  it("accueil eteint ou espace perso : module indisponible", async () => {
    const { space, owner, ownerClient } = await famille();
    await grantModule(space.id, "home", false);
    expect((await ownerClient.get(`/spaces/${space.id}/home`)).body.error.code).toBe("MODULE_001");
    expect((await ownerClient.get(`/spaces/${owner.personalSpaceId}/home`)).body.error.code).toBe(
      "MODULE_001"
    );
  });
});

describe("PUT /spaces/:id/home", () => {
  it("enregistre son accueil, refuse une cle inconnue ou en double, null suit le depart", async () => {
    const { space, ownerClient, memberClient } = await famille();

    for (const widgets of [["recipes.nope"], ["recipes.recent", "recipes.recent"]]) {
      const res = await memberClient.put(`/spaces/${space.id}/home`, layout(widgets));
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_001");
    }

    const saved = await memberClient.put(
      `/spaces/${space.id}/home`,
      layout(["core.activity", "recipes.recent"])
    );
    expect(saved.status).toBe(200);
    expect(keys(spaceHomeResponseSchema.parse(saved.body))).toEqual([
      "core.activity",
      "recipes.recent",
    ]);
    const mine = await spaceHome(memberClient, space.id);
    expect(mine).toMatchObject({ custom: true, matchesStart: false });
    // Le reglage est a chacun.
    expect(keys(await spaceHome(ownerClient, space.id))).toEqual(START);

    await memberClient.put(`/spaces/${space.id}/home`, { layout: null });
    const reset = await spaceHome(memberClient, space.id);
    expect(reset.custom).toBe(false);
    expect(keys(reset)).toEqual(START);
  });

  it("quitter l'espace ou supprimer son compte efface le reglage", async () => {
    const { space, member, memberClient } = await famille();
    const sam = await createUser();
    await addMember(space.id, sam.id);
    const samClient = await loginAs(sam, app);
    for (const client of [memberClient, samClient]) {
      await client.put(`/spaces/${space.id}/home`, layout(["recipes.recent"]));
    }
    expect((await memberClient.post(`/spaces/${space.id}/leave`, {})).status).toBe(204);
    expect((await samClient.delete("/me", { password: TEST_PASSWORD })).status).toBe(204);
    const rows = await db.membership.findMany({
      where: { spaceId: space.id, userId: { in: [member.id, sam.id] } },
      select: { homeLayout: true },
    });
    expect(rows).toEqual([{ homeLayout: null }, { homeLayout: null }]);
  });
});

describe("PUT /spaces/:id/home/default", () => {
  it("le depart s'applique a qui n'a rien change, meme quand l'OWNER le change ensuite", async () => {
    const { space, ownerClient, memberClient } = await famille();
    const sam = await createUser();
    await addMember(space.id, sam.id);
    const samClient = await loginAs(sam, app);
    await samClient.put(`/spaces/${space.id}/home`, layout(["core.activity"]));

    const proposed = await ownerClient.put(
      `/spaces/${space.id}/home/default`,
      layout(["recipes.recent", "meal-plan.most-cooked"])
    );
    expect(proposed.status).toBe(204);
    const follower = await spaceHome(memberClient, space.id);
    expect(keys(follower)).toEqual(["recipes.recent", "meal-plan.most-cooked"]);
    expect(follower).toMatchObject({ custom: false, proposed: true, matchesStart: true });
    // Qui a change quelque chose garde le sien.
    const own = await spaceHome(samClient, space.id);
    expect(keys(own)).toEqual(["core.activity"]);
    expect(own).toMatchObject({ custom: true, proposed: true, matchesStart: false });

    await ownerClient.put(`/spaces/${space.id}/home/default`, layout(["meal-plan.upcoming"]));
    expect(keys(await spaceHome(memberClient, space.id))).toEqual(["meal-plan.upcoming"]);

    // "Retablir par defaut" revient au depart de l'espace.
    await samClient.put(`/spaces/${space.id}/home`, { layout: null });
    expect(keys(await spaceHome(samClient, space.id))).toEqual(["meal-plan.upcoming"]);

    // Retirer le depart : retour au defaut de l'application.
    expect(
      (await ownerClient.put(`/spaces/${space.id}/home/default`, { layout: null })).status
    ).toBe(204);
    const app_ = await spaceHome(memberClient, space.id);
    expect(app_).toMatchObject({ proposed: false });
    expect(keys(app_)).toEqual(START);
  });

  it("un accueil identique au depart le suit", async () => {
    const { space, ownerClient } = await famille();
    await ownerClient.put(`/spaces/${space.id}/home`, layout(["recipes.recent"]));
    expect((await spaceHome(ownerClient, space.id)).matchesStart).toBe(false);
    await ownerClient.put(`/spaces/${space.id}/home/default`, layout(["recipes.recent"]));
    expect(await spaceHome(ownerClient, space.id)).toMatchObject({
      custom: true,
      matchesStart: true,
    });
  });

  it("refuse une cle inconnue", async () => {
    const { space, ownerClient } = await famille();
    const res = await ownerClient.put(`/spaces/${space.id}/home/default`, layout(["x.y"]));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_001");
  });

  it("previent les membres en temps reel", async () => {
    const realtime = createRealtime();
    const live = createTestApp({ realtime });
    const { space, owner, member } = await famille();
    const events: RealtimeEvent[] = [];
    realtime.connect(member.id, {
      send: (event) => events.push(event),
      end: () => undefined,
    });
    const client = await loginAs(owner, live);
    await client.put(`/spaces/${space.id}/home/default`, layout(["recipes.recent"]));
    await vi.waitFor(() => {
      expect(events).toEqual([{ type: "invalidate", spaceId: space.id, module: "home" }]);
    });
  });
});

describe("raccourcis de l'accueil d'un espace", () => {
  const action = (id: string) => ({ kind: "action", id }) as const;
  const page = (id: string) => ({ kind: "page", id }) as const;
  const tag = (tagId: string) => ({ kind: "tag", tagId }) as const;
  const save = (client: Client, spaceId: string, shortcuts: unknown[]) =>
    client.put(`/spaces/${spaceId}/home`, { layout: { widgets: START, shortcuts } });

  it("par defaut : Nouvelle recette, Remplir la liste, Generer le planning, selon les droits et les modules", async () => {
    const { space, ownerClient, memberClient } = await famille();
    // Courses eteint : "Remplir la liste" attend son module.
    expect((await spaceHome(ownerClient, space.id)).shortcuts).toEqual([
      action("recipes.add"),
      action("meal-plan.generate"),
    ]);
    // Generer le planning : moderateurs et OWNER [D58].
    expect((await spaceHome(memberClient, space.id)).shortcuts).toEqual([action("recipes.add")]);

    await grantModule(space.id, "shopping");
    expect((await spaceHome(memberClient, space.id)).shortcuts).toEqual([
      action("recipes.add"),
      action("shopping.from-plan"),
    ]);
    // "Remplir la liste" demande aussi le Planning.
    await grantModule(space.id, "meal-plan", false);
    expect((await spaceHome(memberClient, space.id)).shortcuts).toEqual([action("recipes.add")]);
  });

  it("suit le role minimal regle par l'espace (Courses)", async () => {
    const { space, ownerClient, memberClient } = await famille();
    await grantModule(space.id, "shopping");
    const res = await ownerClient.put(`/spaces/${space.id}/shopping/settings`, {
      editRole: "MODERATOR",
    });
    expect(res.status).toBe(200);
    expect((await spaceHome(memberClient, space.id)).shortcuts).toEqual([action("recipes.add")]);
  });

  it("Inviter s'ajoute au defaut tant qu'on est seul dans l'espace", async () => {
    const owner = await createUser();
    const space = await createSpace(owner.id, { name: "Colloc" });
    const client = await loginAs(owner, app);
    const alone = await spaceHome(client, space.id);
    expect(alone.layout.shortcuts[0]).toEqual(action("core.invite"));
    expect(alone.shortcuts).toEqual([action("core.invite"), action("recipes.add")]);

    await addMember(space.id, (await createUser()).id);
    const two = await spaceHome(client, space.id);
    expect(two.shortcuts).toEqual([action("recipes.add")]);
    expect(two.matchesStart).toBe(true);
  });

  it("choix possibles : actions et pages permises, dans l'ordre du registre", async () => {
    const { space, ownerClient, memberClient } = await famille();
    await grantModule(space.id, "shopping");
    expect((await spaceHome(ownerClient, space.id)).shortcutChoices).toEqual([
      action("core.invite"),
      action("recipes.add"),
      action("recipes.add-mine"),
      action("meal-plan.generate"),
      action("shopping.from-plan"),
      page("core.members"),
      page("core.activity"),
      page("meal-plan.ideas"),
      page("meal-plan.profiles"),
      page("core.settings"),
    ]);
    expect((await spaceHome(memberClient, space.id)).shortcutChoices).toEqual([
      action("recipes.add"),
      action("recipes.add-mine"),
      action("shopping.from-plan"),
      page("core.members"),
      page("core.activity"),
      page("meal-plan.ideas"),
      page("core.settings"),
    ]);
  });

  it("enregistre ses raccourcis dans l'ordre ; un raccourci sans droit est garde mais cache", async () => {
    const { space, memberClient } = await famille();
    const chosen = [page("core.activity"), action("meal-plan.generate"), action("recipes.add")];
    const res = await save(memberClient, space.id, chosen);
    expect(res.status).toBe(200);
    const body = spaceHomeResponseSchema.parse(res.body);
    expect(body.layout.shortcuts).toEqual(chosen);
    expect(body.shortcuts).toEqual([page("core.activity"), action("recipes.add")]);
  });

  it("refuse un raccourci inconnu, d'un autre genre, en double, ou plus de 8", async () => {
    const { space, memberClient } = await famille();
    const nine = Array.from({ length: 9 }, () => page("core.members"));
    for (const shortcuts of [
      [action("recipes.nope")],
      [page("recipes.add")],
      [action("core.members")],
      [action("recipes.add"), action("recipes.add")],
      [tag("00000000-0000-4000-8000-000000000000")],
      nine,
    ]) {
      const res = await save(memberClient, space.id, shortcuts);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_001");
    }
  });

  it("tags : de l'espace ou globaux ; un tag supprime se cache puis revient, un tag fusionne suit sa cible", async () => {
    const { space, owner, ownerClient } = await famille();
    const other = await createSpace(owner.id, { name: "Autre" });
    const rapide = await db.tag.create({
      data: { scope: "SPACE", spaceId: space.id, name: "Rapide", slug: "rapide" },
    });
    const vite = await db.tag.create({
      data: { scope: "SPACE", spaceId: space.id, name: "Vite", slug: "vite" },
    });
    const hiver = await db.tag.create({
      data: {
        scope: "GLOBAL",
        name: "winter",
        slug: "winter",
        translations: { create: { locale: "fr", name: "Hiver" } },
      },
    });
    const ailleurs = await db.tag.create({
      data: { scope: "SPACE", spaceId: other.id, name: "Ailleurs", slug: "ailleurs" },
    });

    expect((await save(ownerClient, space.id, [tag(ailleurs.id)])).status).toBe(400);
    const saved = await save(ownerClient, space.id, [tag(rapide.id), tag(hiver.id), tag(vite.id)]);
    expect(saved.status).toBe(200);
    expect(spaceHomeResponseSchema.parse(saved.body).shortcuts).toEqual([
      { kind: "tag", tagId: rapide.id, name: "Rapide" },
      { kind: "tag", tagId: hiver.id, name: "Hiver" },
      { kind: "tag", tagId: vite.id, name: "Vite" },
    ]);

    // Supprime : cache, garde dans le reglage, et revient s'il est restaure.
    await db.tag.update({ where: { id: hiver.id }, data: { deletedAt: new Date() } });
    const hidden = await spaceHome(ownerClient, space.id);
    expect(hidden.shortcuts.map((s) => (s.kind === "tag" ? s.name : s.id))).toEqual([
      "Rapide",
      "Vite",
    ]);
    expect(hidden.layout.shortcuts).toHaveLength(3);
    // Le reglage qui le garde s'enregistre encore.
    expect((await save(ownerClient, space.id, hidden.layout.shortcuts)).status).toBe(200);
    await db.tag.update({ where: { id: hiver.id }, data: { deletedAt: null } });
    expect((await spaceHome(ownerClient, space.id)).shortcuts).toHaveLength(3);

    // Fusion de Vite dans Rapide : un seul raccourci, celui de la cible, y compris
    // dans le reglage rendu (la feuille de choix le retire ainsi en une fois).
    await db.tag.update({ where: { id: vite.id }, data: { mergedIntoId: rapide.id } });
    const merged = await spaceHome(ownerClient, space.id);
    expect(merged.shortcuts).toEqual([
      { kind: "tag", tagId: rapide.id, name: "Rapide" },
      { kind: "tag", tagId: hiver.id, name: "Hiver" },
    ]);
    expect(merged.layout.shortcuts).toEqual([tag(rapide.id), tag(hiver.id)]);
    // Le widget porte les raccourcis affiches.
    expect(data(merged, "home.shortcuts")).toEqual({ shortcuts: merged.shortcuts });

    // Recettes eteint : plus de tags.
    await grantModule(space.id, "recipes", false);
    expect((await spaceHome(ownerClient, space.id)).shortcuts).toEqual([]);
  });

  it("le depart propose porte ses raccourcis", async () => {
    const { space, ownerClient, memberClient } = await famille();
    const shortcuts = [page("core.members"), action("recipes.add")];
    const res = await ownerClient.put(`/spaces/${space.id}/home/default`, {
      layout: { widgets: START, shortcuts },
    });
    expect(res.status).toBe(204);
    const follower = await spaceHome(memberClient, space.id);
    expect(follower.layout.shortcuts).toEqual(shortcuts);
    expect(follower.shortcuts).toEqual(shortcuts);
    const bad = await ownerClient.put(`/spaces/${space.id}/home/default`, {
      layout: { widgets: START, shortcuts: [action("recipes.nope")] },
    });
    expect(bad.status).toBe(400);
  });
});

// --- Matrice B2 (Reference/Permissions.md) ---

type Key = keyof typeof HOME_PERMISSIONS;

describe("widgets neufs de l'accueil d'un espace", () => {
  it("avec Courses, le depart compte la liste de courses apres les prochains repas", async () => {
    const { space, ownerClient } = await famille();
    await grantModule(space.id, "shopping");
    const body = await spaceHome(ownerClient, space.id);
    expect(body.available.filter((w) => w.default).map((w) => w.key)).toEqual([
      "home.shortcuts",
      "meal-plan.upcoming",
      "shopping.list",
      "recipes.recent",
    ]);
    expect(keys(body)).toEqual([
      "home.shortcuts",
      "meal-plan.upcoming",
      "shopping.list",
      "recipes.recent",
    ]);
  });

  it("liste de courses : restes a acheter par section, dans l'ordre de la liste, Autres en dernier", async () => {
    const { space, ownerClient } = await famille();
    await grantModule(space.id, "shopping");
    const [marche, pharmacie, vide] = await Promise.all(
      ["Marche", "Pharmacie", "Ikea"].map((name, i) =>
        db.shoppingSection.create({ data: { spaceId: space.id, name, sortOrder: 1000 + i } })
      )
    );
    if (!marche || !pharmacie || !vide) throw new Error("sections");
    const item = (label: string, sectionId: string | null, checked = false) => ({
      spaceId: space.id,
      sectionId,
      label,
      productKey: `label:${label}`,
      checkedAt: checked ? new Date() : null,
    });
    await db.shoppingItem.createMany({
      data: [
        item("Pansements", pharmacie.id),
        item("Poireaux", marche.id),
        item("Fraises", marche.id),
        item("Radis", marche.id, true),
        item("Eponge", null),
      ],
    });
    await ownerClient.put(`/spaces/${space.id}/home`, layout(["shopping.list"]));
    const list = shoppingListWidgetSchema.parse(
      data(await spaceHome(ownerClient, space.id), "shopping.list")
    );
    expect(list).toEqual({
      toBuy: 4,
      sections: [
        { id: marche.id, name: "Marche", count: 2 },
        { id: pharmacie.id, name: "Pharmacie", count: 1 },
        { id: null, name: null, count: 1 },
      ],
    });

    await db.shoppingItem.updateMany({
      where: { spaceId: space.id },
      data: { checkedAt: new Date() },
    });
    expect(
      shoppingListWidgetSchema.parse(data(await spaceHome(ownerClient, space.id), "shopping.list"))
    ).toEqual({ toBuy: 0, sections: [] });
  });

  it("idees de repas : les 3 dernieres de l'espace, avec leur auteur", async () => {
    const { space, owner, member, ownerClient } = await famille();
    const amis = await createSpace(owner.id, { name: "Amis" });
    const at = (minutes: number) => new Date(Date.now() - (60 - minutes) * 60_000);
    await db.mealIdea.createMany({
      data: [
        { spaceId: space.id, name: "Raclette", createdById: owner.id, createdAt: at(1) },
        { spaceId: space.id, name: "Dahl", createdById: member.id, createdAt: at(2) },
        { spaceId: space.id, name: "Tacos", createdById: null, createdAt: at(3) },
        { spaceId: space.id, name: "Retiree", createdAt: at(4), deletedAt: new Date() },
        { spaceId: space.id, name: "Fondue", createdById: owner.id, createdAt: at(5) },
        { spaceId: amis.id, name: "Ailleurs", createdById: owner.id, createdAt: at(6) },
      ],
    });
    await ownerClient.put(`/spaces/${space.id}/home`, layout(["meal-plan.ideas"]));
    const ideas = mealIdeasWidgetSchema.parse(
      data(await spaceHome(ownerClient, space.id), "meal-plan.ideas")
    );
    expect(ideas.ideas.map((idea) => [idea.name, idea.author?.username ?? null])).toEqual([
      ["Fondue", owner.username],
      ["Tacos", null],
      ["Dahl", member.username],
    ]);
  });

  it("idees de repas : sans les idees deja planifiees [D237]", async () => {
    const { space, owner, ownerClient } = await famille();
    const planned = await db.mealIdea.create({
      data: { spaceId: space.id, name: "Raclette", createdById: owner.id },
    });
    await db.mealIdea.create({ data: { spaceId: space.id, name: "Dahl", createdById: owner.id } });
    await db.mealSlot.create({
      data: {
        spaceId: space.id,
        date: day(2),
        mealTime: "DINNER",
        kind: "TEXT",
        text: "Raclette",
        ideaId: planned.id,
      },
    });
    await ownerClient.put(`/spaces/${space.id}/home`, layout(["meal-plan.ideas"]));
    const ideas = mealIdeasWidgetSchema.parse(
      data(await spaceHome(ownerClient, space.id), "meal-plan.ideas")
    );
    expect(ideas.ideas.map((idea) => idea.name)).toEqual(["Dahl"]);
  });

  it("Que cuisiner ? : requete a part, une recette de l'espace au hasard hors bases, sans celles deja vues, puis recommence", async () => {
    const { space, owner, ownerClient, memberClient } = await famille();
    await ownerClient.put(`/spaces/${space.id}/home`, layout(["recipes.what-to-cook"]));
    expect(data(await spaceHome(ownerClient, space.id), "recipes.what-to-cook")).toEqual({});

    const url = `/spaces/${space.id}/recipes/what-to-cook`;
    expect((await memberClient.get(url)).body).toEqual({ recipe: null, restarted: false });

    const dahl = await createRecipe(ownerClient, space.id, { title: "Dahl" });
    const tarte = await createRecipe(ownerClient, space.id, { title: "Tarte" });
    await createRecipe(ownerClient, space.id, { title: "Pate", isBase: true });
    await createRecipe(ownerClient, owner.personalSpaceId, { title: "Perso" });
    const pick = async (exclude: string[] = []) => {
      const res = await memberClient.get(
        exclude.length ? `${url}?exclude=${exclude.join(",")}` : url
      );
      expect(res.status).toBe(200);
      return whatToCookSchema.parse(res.body);
    };

    const first = await pick();
    expect(["Dahl", "Tarte"]).toContain(first.recipe?.title);
    expect(first.restarted).toBe(false);
    expect((await pick([dahl.id])).recipe).toMatchObject({ id: tarte.id, title: "Tarte" });
    // Toutes vues : on recommence.
    const again = await pick([dahl.id, tarte.id]);
    expect([dahl.id, tarte.id]).toContain(again.recipe?.id);
    expect(again.restarted).toBe(true);

    const bad = await memberClient.get(`${url}?exclude=pas-un-uuid`);
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe("VALIDATION_001");
  });

  describe("En attente pour moi", () => {
    /** Foyer et Amis : Lea OWNER, Matthias membre ; Paul membre d'Amis. */
    async function foyer() {
      const lea = await createUser();
      const matthias = await createUser();
      const space = await createSpace(lea.id, { name: "Foyer" });
      await addMember(space.id, matthias.id);
      const amis = await createSpace(lea.id, { name: "Amis" });
      await addMember(amis.id, matthias.id);
      const paul = await createUser();
      await addMember(amis.id, paul.id);
      return {
        lea,
        space,
        amis,
        asLea: await loginAs(lea, app),
        asMatthias: await loginAs(matthias, app),
        asPaul: await loginAs(paul, app),
      };
    }
    const pending = (body: SpaceHomeResponse) => {
      const found = data(body, "recipes.pending");
      return found ? pendingWidgetSchema.parse(found) : null;
    };
    const suggest = async (client: Client, spaceId: string, recipeId: string, title: string) => {
      const res = await client.post(`/spaces/${spaceId}/recipes/${recipeId}/suggestions`, {
        ...(await recipeBody(client, { title: `${title} revu` })),
        revision: 1,
      });
      expect(res.status).toBe(201);
      return res.body as { id: string };
    };

    it("absent quand il n'y a rien, ni propose ni enregistrable", async () => {
      const { space, asLea } = await foyer();
      const body = await spaceHome(asLea, space.id);
      expect(pending(body)).toBeNull();
      expect(body.available.map((w) => w.key)).not.toContain("recipes.pending");
      const res = await asLea.put(`/spaces/${space.id}/home`, layout(["recipes.pending"]));
      expect(res.status).toBe(400);
    });

    it("en tete : suggestions et demandes que je tranche, nees dans l'espace ou qui en viennent", async () => {
      const { lea, space, amis, asLea, asMatthias, asPaul } = await foyer();
      // Nee dans l'espace.
      const gratin = await createRecipe(asLea, space.id, { title: "Gratin" });
      // Nee dans le perso de Lea, partagee dans Foyer et dans Amis.
      const soupe = await createRecipe(asLea, lea.personalSpaceId, { title: "Soupe" });
      const share = await asLea.put(`/spaces/${lea.personalSpaceId}/recipes/${soupe.id}/shares`, {
        spaceIds: [space.id, amis.id],
      });
      expect(share.status).toBe(200);

      const fromHere = await suggest(asMatthias, space.id, gratin.id, "Gratin");
      const viaHere = await suggest(asMatthias, space.id, soupe.id, "Soupe");
      // Faite depuis Amis : ne concerne pas Foyer.
      await suggest(asPaul, amis.id, soupe.id, "Soupe");
      const request = await asMatthias.post(
        `/spaces/${space.id}/recipes/${gratin.id}/share-requests`,
        { targetSpaceId: amis.id }
      );
      expect(request.status).toBe(201);

      // Rien change : le widget reste en tete, meme avec un reglage a soi.
      await asLea.put(`/spaces/${space.id}/home`, layout(["recipes.recent"]));
      const body = await spaceHome(asLea, space.id);
      expect(keys(body)).toEqual(["recipes.pending", "recipes.recent"]);
      const found = pending(body);
      expect(found?.suggestions.map((s) => s.id)).toEqual([fromHere.id, viaHere.id]);
      expect(found?.shareRequests.map((r) => r.recipe.title)).toEqual(["Gratin"]);
      expect(body.layout.widgets).toEqual(["recipes.recent"]);

      // Matthias ne tranche rien.
      expect(pending(await spaceHome(asMatthias, space.id))).toBeNull();
    });
  });
});

const ROUTES: readonly {
  name: string;
  key: Key;
  call: (client: Client, base: string) => ReturnType<Client["get"]>;
}[] = [
  { name: "lire son accueil", key: "home.view", call: (c, b) => c.get(b) },
  {
    name: "regler son accueil",
    key: "home.view",
    call: (c, b) => c.put(b, layout(["recipes.recent"])),
  },
  {
    name: "proposer l'accueil de depart",
    key: "home.propose",
    call: (c, b) => c.put(`${b}/default`, layout(["recipes.recent"])),
  },
];

let fixture: GroupFixture;
const clients = new Map<string, Client>();

beforeAll(async () => {
  fixture = await groupFixture();
  for (const actor of ACTORS) clients.set(actor, await clientAs(actor, fixture, app));
});

describe("matrice B2 de l'accueil d'un espace", () => {
  for (const route of ROUTES) {
    for (const actor of ACTORS) {
      const allowed = allowedFor(actor, modulePermissionDefinition(HOME_PERMISSIONS[route.key]));
      it(`${route.name} - ${actor} ${allowed ? "autorise" : "refuse"}`, async () => {
        const client = clients.get(actor);
        if (!client) throw new Error("client expected");
        const res = await route.call(client, `/spaces/${fixture.spaceId}/home`);
        expectPermission(actor, allowed, res);
      });
    }
  }
});
