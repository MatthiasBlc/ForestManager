// Ce que recoit tout nouvel espace : les modules par defaut de son type, accordes
// et actifs [D33, D236].
import { moduleFitsKind, type SpaceKind } from "@fm/shared";

import type { Prisma } from "../db/client.ts";
import type { ApiModule } from "../modules/registry.ts";

export async function grantDefaultModules(
  tx: Prisma.TransactionClient,
  space: { id: string; kind: SpaceKind },
  modules: readonly ApiModule[]
): Promise<void> {
  const rows = await tx.module.findMany({
    where: { isDefault: true, status: { in: ["AVAILABLE", "BETA"] } },
    orderBy: { sortOrder: "asc" },
  });
  const byCode = new Map(modules.map((module) => [module.code, module]));
  const defaults = rows.filter((row) => {
    const manifest = byCode.get(row.code);
    return manifest !== undefined && moduleFitsKind(manifest, space.kind);
  });
  if (defaults.length === 0) return;
  const now = new Date();
  await tx.spaceModule.createMany({
    data: defaults.map((module, index) => ({
      spaceId: space.id,
      moduleCode: module.code,
      enabled: true,
      enabledChangedAt: now,
      sortOrder: index,
    })),
  });
}
