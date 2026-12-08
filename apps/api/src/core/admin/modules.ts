// Admin, modules (C4.2) : file des demandes d'acces, decision, catalogue, acces
// accorde ou retire d'office [D33, D85]. L'acces est attache a l'espace ; une fois
// accorde, l'OWNER active le module quand il veut. Chaque decision est auditee.
// Les notifications (OWNER prevenu, admin prevenu d'une demande) arrivent en C6.

import {
  moduleFitsKind,
  type AdminModule,
  type AdminModuleGrant,
  type AdminModuleRequest,
  type ModuleStatus,
  type SpaceLookupItem,
} from "@fm/shared";

import type { Context } from "../context.ts";
import { AppError } from "../http/errors.ts";
import { ownerOf } from "../notifications/recipients.ts";
import { notify } from "../notifications/service.ts";
import { publishToSpace } from "../realtime/routes.ts";
import { audit } from "./audit.ts";

const RECENT_DECISIONS = 20;

const spaceRef = { select: { id: true, name: true, tintIndex: true } } as const;
const requestInclude = {
  space: spaceRef,
  requestedBy: { select: { username: true } },
} as const;

type RequestRow = {
  id: string;
  moduleCode: string;
  status: AdminModuleRequest["status"];
  message: string | null;
  decisionNote: string | null;
  createdAt: Date;
  decidedAt: Date | null;
  space: AdminModuleRequest["space"];
  requestedBy: { username: string };
};

function toRequest(row: RequestRow): AdminModuleRequest {
  return {
    id: row.id,
    moduleCode: row.moduleCode,
    status: row.status,
    message: row.message,
    decisionNote: row.decisionNote,
    createdAt: row.createdAt.toISOString(),
    decidedAt: row.decidedAt?.toISOString() ?? null,
    space: row.space,
    requestedBy: row.requestedBy,
  };
}

export async function listRequests(
  ctx: Context
): Promise<{ pending: AdminModuleRequest[]; recent: AdminModuleRequest[] }> {
  const [pending, recent] = await Promise.all([
    ctx.db.moduleAccessRequest.findMany({
      where: { status: "PENDING" },
      include: requestInclude,
      orderBy: { createdAt: "asc" },
    }),
    ctx.db.moduleAccessRequest.findMany({
      where: { status: { in: ["APPROVED", "REJECTED"] } },
      include: requestInclude,
      orderBy: { decidedAt: "desc" },
      take: RECENT_DECISIONS,
    }),
  ]);
  return { pending: pending.map(toRequest), recent: recent.map(toRequest) };
}

type Tx = Parameters<Parameters<Context["db"]["$transaction"]>[0]>[0];

/** Accorde (ou rend) l'acces ; l'etat "active" choisi par l'OWNER est conserve [D85]. */
async function upsertGrant(tx: Tx, adminId: string, spaceId: string, moduleCode: string) {
  // Nouveau module : range apres ceux de l'espace, pas a egalite avec le premier.
  const last = await tx.spaceModule.aggregate({ where: { spaceId }, _max: { sortOrder: true } });
  await tx.spaceModule.upsert({
    where: { spaceId_moduleCode: { spaceId, moduleCode } },
    create: {
      spaceId,
      moduleCode,
      grantedByAdminId: adminId,
      sortOrder: (last._max.sortOrder ?? -1) + 1,
    },
    update: { revokedAt: null, grantedByAdminId: adminId, grantedAt: new Date() },
  });
}

async function decide(
  ctx: Context,
  adminId: string,
  id: string,
  approve: boolean,
  note: string | null
): Promise<AdminModuleRequest> {
  const decided = await ctx.db.$transaction(async (tx) => {
    const request = await tx.moduleAccessRequest.findUnique({ where: { id } });
    if (!request) throw new AppError("ADMIN_006");
    const { count } = await tx.moduleAccessRequest.updateMany({
      where: { id, status: "PENDING" },
      data: {
        status: approve ? "APPROVED" : "REJECTED",
        decidedAt: new Date(),
        decidedByAdminId: adminId,
        decisionNote: note,
      },
    });
    if (count === 0) throw new AppError("ADMIN_006");
    if (approve) await upsertGrant(tx, adminId, request.spaceId, request.moduleCode);
    await audit(tx, {
      adminId,
      action: approve ? "module-request.approved" : "module-request.rejected",
      targetType: "ModuleAccessRequest",
      targetId: id,
      data: {
        spaceId: request.spaceId,
        // Nom de l'espace au moment de la decision : le journal se lit seul.
        spaceName: (await tx.space.findUnique({ where: { id: request.spaceId } }))?.name ?? null,
        moduleCode: request.moduleCode,
        ...(note ? { note } : {}),
      },
    });
    const row = await tx.moduleAccessRequest.findUniqueOrThrow({
      where: { id },
      include: requestInclude,
    });
    return { result: toRequest(row), spaceId: request.spaceId, moduleCode: request.moduleCode };
  });
  // L'OWNER est prevenu de la decision, avec le motif d'un refus (P09).
  await moduleDecided(ctx, decided.spaceId, decided.moduleCode, approve, note);
  return decided.result;
}

async function moduleDecided(
  ctx: Context,
  spaceId: string,
  moduleCode: string,
  granted: boolean,
  reason: string | null
): Promise<void> {
  await notify(ctx, {
    type: granted ? "core.module.granted" : "core.module.rejected",
    recipients: await ownerOf(ctx.db, spaceId),
    spaceId,
    data: granted ? { moduleCode } : { moduleCode, reason },
  });
  await publishToSpace(ctx, spaceId, { type: "invalidate", spaceId, module: null });
}

export function approveRequest(ctx: Context, adminId: string, id: string) {
  return decide(ctx, adminId, id, true, null);
}

export function rejectRequest(ctx: Context, adminId: string, id: string, note: string) {
  return decide(ctx, adminId, id, false, note);
}

export async function listModules(ctx: Context): Promise<AdminModule[]> {
  const [modules, grants, enabled, pending] = await Promise.all([
    ctx.db.module.findMany({ orderBy: { sortOrder: "asc" } }),
    ctx.db.spaceModule.groupBy({
      by: ["moduleCode"],
      where: { revokedAt: null, space: { deletedAt: null } },
      _count: { _all: true },
    }),
    ctx.db.spaceModule.groupBy({
      by: ["moduleCode"],
      where: { revokedAt: null, enabled: true, space: { deletedAt: null } },
      _count: { _all: true },
    }),
    ctx.db.moduleAccessRequest.groupBy({
      by: ["moduleCode"],
      where: { status: "PENDING" },
      _count: { _all: true },
    }),
  ]);
  const count = (rows: { moduleCode: string; _count: { _all: number } }[], code: string) =>
    rows.find((row) => row.moduleCode === code)?._count._all ?? 0;
  return modules.map((module) => ({
    code: module.code,
    status: module.status,
    isDefault: module.isDefault,
    sortOrder: module.sortOrder,
    grantedCount: count(grants, module.code),
    enabledCount: count(enabled, module.code),
    pendingCount: count(pending, module.code),
  }));
}

async function findModule(ctx: Context, code: string) {
  const module = await ctx.db.module.findUnique({ where: { code } });
  if (!module) throw new AppError("MODULE_002");
  return module;
}

export async function setModuleStatus(
  ctx: Context,
  adminId: string,
  code: string,
  status: ModuleStatus
): Promise<AdminModule> {
  const module = await findModule(ctx, code);
  // Recettes est fourni a chaque espace : son statut ne bouge pas [D33].
  if (module.isDefault) throw new AppError("ADMIN_007");
  await ctx.db.$transaction(async (tx) => {
    await tx.module.update({ where: { code }, data: { status } });
    await audit(tx, {
      adminId,
      action: "module.status-changed",
      targetType: "Module",
      targetId: code,
      data: { from: module.status, to: status },
    });
  });
  const updated = (await listModules(ctx)).find((row) => row.code === code);
  if (!updated) throw new AppError("MODULE_002");
  return updated;
}

export async function listGrants(
  ctx: Context,
  code: string,
  offset: number,
  limit: number
): Promise<{ data: AdminModuleGrant[]; total: number }> {
  await findModule(ctx, code);
  const where = { moduleCode: code, revokedAt: null, space: { deletedAt: null } };
  const [rows, total] = await Promise.all([
    ctx.db.spaceModule.findMany({
      where,
      include: { space: spaceRef },
      orderBy: { grantedAt: "desc" },
      skip: offset,
      take: limit,
    }),
    ctx.db.spaceModule.count({ where }),
  ]);
  return {
    data: rows.map((row) => ({
      space: row.space,
      grantedAt: row.grantedAt.toISOString(),
      byAdmin: row.grantedByAdminId !== null,
      enabled: row.enabled,
    })),
    total,
  };
}

/** Accorde d'office ; une demande en attente de cet espace est acceptee du meme coup. */
export async function grantToSpace(
  ctx: Context,
  adminId: string,
  code: string,
  spaceId: string
): Promise<void> {
  await findModule(ctx, code);
  const space = await ctx.db.space.findFirst({ where: { id: spaceId, deletedAt: null } });
  if (!space) throw new AppError("SPACE_001");
  // L'accueil d'espace n'existe que dans les groupes [D236].
  const manifest = ctx.modules.find((module) => module.code === code);
  if (manifest && !moduleFitsKind(manifest, space.kind)) throw new AppError("MODULE_009");
  const existing = await ctx.db.spaceModule.findUnique({
    where: { spaceId_moduleCode: { spaceId, moduleCode: code } },
  });
  if (existing && !existing.revokedAt) throw new AppError("MODULE_008");
  await ctx.db.$transaction(async (tx) => {
    await upsertGrant(tx, adminId, spaceId, code);
    await tx.moduleAccessRequest.updateMany({
      where: { spaceId, moduleCode: code, status: "PENDING" },
      data: { status: "APPROVED", decidedAt: new Date(), decidedByAdminId: adminId },
    });
    await audit(tx, {
      adminId,
      action: "module.granted",
      targetType: "Space",
      targetId: spaceId,
      data: { moduleCode: code, spaceName: space.name },
    });
  });
  await moduleDecided(ctx, spaceId, code, true, null);
}

/** Retire l'acces : le module est masque, ses donnees restent et reviennent avec l'acces [D85]. */
export async function revokeFromSpace(
  ctx: Context,
  adminId: string,
  code: string,
  spaceId: string
): Promise<void> {
  const module = await findModule(ctx, code);
  if (module.isDefault) throw new AppError("ADMIN_007");
  await ctx.db.$transaction(async (tx) => {
    const { count } = await tx.spaceModule.updateMany({
      where: { spaceId, moduleCode: code, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (count === 0) throw new AppError("MODULE_005");
    const space = await tx.space.findUnique({ where: { id: spaceId } });
    await audit(tx, {
      adminId,
      action: "module.revoked",
      targetType: "Space",
      targetId: spaceId,
      data: { moduleCode: code, spaceName: space?.name ?? null },
    });
  });
}

/** Espaces groupe actifs dont le nom contient la recherche (pour accorder un module). */
export async function lookupSpaces(ctx: Context, query: string): Promise<SpaceLookupItem[]> {
  const rows = await ctx.db.space.findMany({
    where: { kind: "GROUP", deletedAt: null, name: { contains: query, mode: "insensitive" } },
    select: {
      id: true,
      name: true,
      tintIndex: true,
      memberships: {
        where: { role: "OWNER", leftAt: null },
        select: { user: { select: { username: true } } },
        take: 1,
      },
    },
    orderBy: { name: "asc" },
    take: 10,
  });
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    tintIndex: row.tintIndex,
    ownerUsername: row.memberships[0]?.user.username ?? "",
  }));
}
