// Fabriques qui enregistrent en base les donnees de @fm/test-utils [D79].
// Elles reproduisent l'etat obtenu par les vraies routes (espace perso cree
// avec le compte, Recettes accorde et actif dans tout nouvel espace [D33]).
import { moduleFitsKind, type SpaceKind, type SpaceRole } from "@fm/shared";
import { buildSpace, buildUser, type SpaceData, type UserData } from "@fm/test-utils";

import { MODULES } from "../../src/modules/index.ts";
import { db } from "./db.ts";

/** Hash argon2 de TEST_PASSWORD, calcule une fois par fichier (setup.ts). */
let passwordHash = "";
/** Hash argon2 du mot de passe de test (calcule une fois par fichier, setup.ts). */
export function testPasswordHash(): string {
  return passwordHash;
}
export function setTestPasswordHash(hash: string): void {
  passwordHash = hash;
}

/** Modules par defaut du type d'espace, dans l'ordre du catalogue [D33, D236]. */
async function grantDefaultModules(spaceId: string, kind: SpaceKind): Promise<void> {
  const rows = await db.module.findMany({
    where: { isDefault: true },
    orderBy: { sortOrder: "asc" },
  });
  const defaults = rows.filter((row) => {
    const manifest = MODULES.find((module) => module.code === row.code);
    return manifest !== undefined && moduleFitsKind(manifest, kind);
  });
  for (const [index, module] of defaults.entries()) {
    await db.spaceModule.create({
      data: {
        spaceId,
        moduleCode: module.code,
        enabled: true,
        enabledChangedAt: new Date(),
        sortOrder: index,
      },
    });
  }
}

export async function createUser(overrides: Partial<UserData> = {}) {
  const data = buildUser(overrides);
  const user = await db.user.create({
    data: { email: data.email, username: data.username, passwordHash },
  });
  const personalSpace = await db.space.create({
    data: {
      kind: "PERSONAL",
      name: data.username,
      personalUserId: user.id,
      memberships: { create: { userId: user.id, role: "OWNER" } },
    },
  });
  await grantDefaultModules(personalSpace.id, "PERSONAL");
  return { ...user, password: data.password, personalSpaceId: personalSpace.id };
}

/** Espace groupe avec son OWNER. */
export async function createSpace(ownerId: string, overrides: Partial<SpaceData> = {}) {
  const data = buildSpace(overrides);
  const space = await db.space.create({
    data: { kind: "GROUP", ...data, memberships: { create: { userId: ownerId, role: "OWNER" } } },
  });
  await grantDefaultModules(space.id, "GROUP");
  return space;
}

export async function addMember(spaceId: string, userId: string, role: SpaceRole = "MEMBER") {
  return db.membership.create({ data: { spaceId, userId, role } });
}

/** Accorde (et active par defaut) un module a un espace, comme le ferait le super admin. */
export async function grantModule(spaceId: string, moduleCode: string, enabled = true) {
  return db.spaceModule.upsert({
    where: { spaceId_moduleCode: { spaceId, moduleCode } },
    create: { spaceId, moduleCode, enabled, enabledChangedAt: enabled ? new Date() : null },
    update: { revokedAt: null, enabled },
  });
}
