// Accueil d'un espace groupe [D236] : reglage par personne, accueil de depart
// propose par l'OWNER, widgets limites a l'espace, droits et temps reel.
import {
  activityWidgetSchema,
  modulePermissionDefinition,
  recentRecipesWidgetSchema,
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
import { createRecipe } from "./helpers/recipes.ts";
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
      { key: "meal-plan.upcoming", default: true },
      { key: "meal-plan.most-cooked", default: false },
      { key: "recipes.recent", default: true },
      { key: "core.activity", default: false },
    ]);
    expect(keys(body)).toEqual(["meal-plan.upcoming", "recipes.recent"]);
    expect(body).toMatchObject({ custom: false, proposed: false, matchesStart: true });
    expect(body.layout).toEqual({
      widgets: ["meal-plan.upcoming", "recipes.recent"],
      shortcuts: [],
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
    expect(off.available.map((w) => w.key)).toEqual(["recipes.recent", "core.activity"]);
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
    expect(keys(await spaceHome(ownerClient, space.id))).toEqual([
      "meal-plan.upcoming",
      "recipes.recent",
    ]);

    await memberClient.put(`/spaces/${space.id}/home`, { layout: null });
    const reset = await spaceHome(memberClient, space.id);
    expect(reset.custom).toBe(false);
    expect(keys(reset)).toEqual(["meal-plan.upcoming", "recipes.recent"]);
  });

  it("refuse les raccourcis tant qu'aucun n'est declare", async () => {
    const { space, memberClient } = await famille();
    const res = await memberClient.put(`/spaces/${space.id}/home`, {
      layout: { widgets: [], shortcuts: [{ kind: "page", id: "core.members" }] },
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_001");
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
    expect(keys(app_)).toEqual(["meal-plan.upcoming", "recipes.recent"]);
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

// --- Matrice B2 (Reference/Permissions.md) ---

type Key = keyof typeof HOME_PERMISSIONS;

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
