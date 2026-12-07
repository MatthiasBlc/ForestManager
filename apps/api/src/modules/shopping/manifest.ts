// Manifeste API du module Liste de courses [D228, D231] : une liste par espace,
// sections de l'espace, articles, ajout depuis le planning. Le statut au catalogue
// appartient au super admin une fois la ligne creee (accorde a la demande, D33).
import {
  applyPlanBodySchema,
  applyPlanResultSchema,
  planPreviewBodySchema,
  planPreviewSchema,
  createShoppingItemBodySchema,
  restoreShoppingItemsBodySchema,
  sectionOrderBodySchema,
  shoppingItemOrderBodySchema,
  shoppingItemSchema,
  updateShoppingItemBodySchema,
  shoppingListSchema,
  shoppingSectionBodySchema,
  shoppingSectionSchema,
  shoppingSettingsSchema,
  updateShoppingSettingsBodySchema,
  listSchema,
} from "@fm/shared";
import { Router, type Request } from "express";
import { z } from "zod";

import type { Context } from "../../core/context.ts";
import { handle, reply } from "../../core/http/validate.ts";
import {
  hasModulePermission,
  moduleRequest,
  requirePermission,
} from "../../core/modules/guards.ts";
import type { ApiModule } from "../../core/modules/registry.ts";
import { currentUserId } from "../../core/http/auth.ts";
import {
  clearChecked,
  createItem,
  deleteItem,
  listItems,
  reorderItems,
  restoreItems,
  updateItem,
} from "./items.ts";
import { applyFromPlan, previewFromPlan } from "./from-plan.ts";
import { SHOPPING_PERMISSIONS } from "./permissions.ts";
import {
  createSection,
  deleteSection,
  listSections,
  renameSection,
  reorderSections,
} from "./sections.ts";
import { ensureInitialized, readEditRole, saveEditRole } from "./settings.ts";
import { SHOPPING_WIDGETS } from "./widgets.ts";

const sectionParamsSchema = z.object({ sectionId: z.uuid() });
const itemParamsSchema = z.object({ itemId: z.uuid() });

function rightsOf(req: Request) {
  return {
    edit: hasModulePermission(req, "shopping.edit"),
    setEditRole: hasModulePermission(req, "shopping.edit-role"),
  };
}

function shoppingRouter(ctx: Context): Router {
  const router = Router();
  const spaceOf = (req: Request) => moduleRequest(req).access.space.id;

  router.get("/", requirePermission("shopping.view"), async (req, res) => {
    const spaceId = spaceOf(req);
    await ensureInitialized(ctx.db, spaceId);
    const [sections, items] = await Promise.all([
      listSections(ctx.db, spaceId),
      listItems(ctx, spaceId),
    ]);
    reply(res, shoppingListSchema, { sections, items, can: rightsOf(req) });
  });

  // --- Reglages [D141] ---

  router.get("/settings", requirePermission("shopping.view"), async (req, res) => {
    const editRole = await readEditRole(ctx.db, spaceOf(req));
    reply(res, shoppingSettingsSchema, { editRole, can: rightsOf(req) });
  });

  router.put(
    "/settings",
    requirePermission("shopping.edit-role"),
    handle({ body: updateShoppingSettingsBodySchema }, async ({ body }, req, res) => {
      await saveEditRole(ctx.db, spaceOf(req), body.editRole);
      // Les droits du lecteur dependent du role minimal qu'il vient de changer.
      moduleRequest(req).roles = { "shopping.edit": body.editRole };
      reply(res, shoppingSettingsSchema, { editRole: body.editRole, can: rightsOf(req) });
    })
  );

  // --- Sections [D231] ---

  router.post(
    "/sections",
    requirePermission("shopping.edit"),
    handle({ body: shoppingSectionBodySchema }, async ({ body }, req, res) => {
      const spaceId = spaceOf(req);
      await ensureInitialized(ctx.db, spaceId);
      reply(res, shoppingSectionSchema, await createSection(ctx.db, spaceId, body.name), 201);
    })
  );

  // Avant `/sections/:sectionId` : "order" n'est pas un id.
  router.put(
    "/sections/order",
    requirePermission("shopping.edit"),
    handle({ body: sectionOrderBodySchema }, async ({ body }, req, res) => {
      const data = await reorderSections(ctx.db, spaceOf(req), body.ids);
      reply(res, listSchema(shoppingSectionSchema), { data });
    })
  );

  router.patch(
    "/sections/:sectionId",
    requirePermission("shopping.edit"),
    handle(
      { params: sectionParamsSchema, body: shoppingSectionBodySchema },
      async ({ params, body }, req, res) => {
        const section = await renameSection(ctx.db, spaceOf(req), params.sectionId, body.name);
        reply(res, shoppingSectionSchema, section);
      }
    )
  );

  router.delete(
    "/sections/:sectionId",
    requirePermission("shopping.edit"),
    handle({ params: sectionParamsSchema }, async ({ params }, req, res) => {
      await deleteSection(ctx.db, spaceOf(req), params.sectionId);
      res.status(204).end();
    })
  );

  // --- Articles [D228, D231] ---

  router.post(
    "/items",
    requirePermission("shopping.edit"),
    handle({ body: createShoppingItemBodySchema }, async ({ body }, req, res) => {
      const spaceId = spaceOf(req);
      await ensureInitialized(ctx.db, spaceId);
      const { item, created } = await createItem(ctx, spaceId, currentUserId(req), body);
      reply(res, shoppingItemSchema, item, created ? 201 : 200);
    })
  );

  // Avant `/items/:itemId` : "order" et "restore" ne sont pas des ids.
  router.put(
    "/items/order",
    requirePermission("shopping.edit"),
    handle({ body: shoppingItemOrderBodySchema }, async ({ body }, req, res) => {
      await reorderItems(ctx, spaceOf(req), body.sectionId, body.ids);
      res.status(204).end();
    })
  );

  router.post(
    "/items/restore",
    requirePermission("shopping.edit"),
    handle({ body: restoreShoppingItemsBodySchema }, async ({ body }, req, res) => {
      const data = await restoreItems(ctx, spaceOf(req), currentUserId(req), body);
      reply(res, listSchema(shoppingItemSchema), { data });
    })
  );

  router.patch(
    "/items/:itemId",
    requirePermission("shopping.edit"),
    handle(
      { params: itemParamsSchema, body: updateShoppingItemBodySchema },
      async ({ params, body }, req, res) => {
        const item = await updateItem(ctx, spaceOf(req), currentUserId(req), params.itemId, body);
        reply(res, shoppingItemSchema, item);
      }
    )
  );

  router.delete(
    "/items/:itemId",
    requirePermission("shopping.edit"),
    handle({ params: itemParamsSchema }, async ({ params }, req, res) => {
      await deleteItem(ctx, spaceOf(req), params.itemId);
      res.status(204).end();
    })
  );

  router.post("/checked/clear", requirePermission("shopping.edit"), async (req, res) => {
    const data = await clearChecked(ctx, spaceOf(req));
    reply(res, listSchema(shoppingItemSchema), { data });
  });

  // --- Depuis le planning [D228] ---

  router.post(
    "/from-plan/preview",
    requirePermission("shopping.edit"),
    handle({ body: planPreviewBodySchema }, async ({ body }, req, res) => {
      const spaceId = spaceOf(req);
      await ensureInitialized(ctx.db, spaceId);
      const preview = await previewFromPlan(ctx, spaceId, currentUserId(req), body.from, body.to);
      reply(res, planPreviewSchema, preview);
    })
  );

  router.post(
    "/from-plan",
    requirePermission("shopping.edit"),
    handle({ body: applyPlanBodySchema }, async ({ body }, req, res) => {
      const spaceId = spaceOf(req);
      await ensureInitialized(ctx.db, spaceId);
      reply(
        res,
        applyPlanResultSchema,
        await applyFromPlan(ctx, spaceId, currentUserId(req), body)
      );
    })
  );

  return router;
}

export const shoppingModule: ApiModule = {
  code: "shopping",
  catalog: { status: "AVAILABLE", sortOrder: 3 },
  permissions: SHOPPING_PERMISSIONS,
  activityTypes: ["shopping.list.generated"],
  router: shoppingRouter,
  requires: ["recipes.ingredients"],
  widgets: SHOPPING_WIDGETS,
  roleOverrides: async (db, spaceId) => ({
    "shopping.edit": await readEditRole(db, spaceId),
  }),
  // Accueil d'un espace [D236] : "Remplir la liste" lit le planning.
  shortcuts: {
    "shopping.from-plan": {
      kind: "action",
      order: 40,
      permission: "shopping.edit",
      requires: ["meal-plan"],
    },
  },
};
