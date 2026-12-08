// Accueil d'un espace groupe [D236] : un onglet comme un module, actif par defaut,
// que l'OWNER range ou eteint dans E-MODULES. L'espace perso garde son accueil a
// lui (entree du socle, `GET /me/home`).
import { spaceHomeBodySchema, spaceHomeResponseSchema } from "@fm/shared";
import { Router, type Request } from "express";

import type { Context } from "../../core/context.ts";
import { currentUserId } from "../../core/http/auth.ts";
import { handle, reply } from "../../core/http/validate.ts";
import { moduleRequest, requirePermission } from "../../core/modules/guards.ts";
import type { ApiModule } from "../../core/modules/registry.ts";
import { HOME_PERMISSIONS } from "./permissions.ts";
import { getSpaceHome, saveSpaceHome, saveSpaceHomeDefault } from "./service.ts";

function homeRouter(ctx: Context): Router {
  const router = Router();
  const spaceOf = (req: Request) => moduleRequest(req).access.space.id;

  router.get("/", requirePermission("home.view"), async (req, res) => {
    reply(res, spaceHomeResponseSchema, await getSpaceHome(ctx, spaceOf(req), currentUserId(req)));
  });

  router.put(
    "/",
    requirePermission("home.view"),
    handle({ body: spaceHomeBodySchema }, async ({ body }, req, res) => {
      const spaceId = spaceOf(req);
      const userId = currentUserId(req);
      await saveSpaceHome(ctx, spaceId, userId, body.layout);
      reply(res, spaceHomeResponseSchema, await getSpaceHome(ctx, spaceId, userId));
    })
  );

  router.put(
    "/default",
    requirePermission("home.propose"),
    handle({ body: spaceHomeBodySchema }, async ({ body }, req, res) => {
      await saveSpaceHomeDefault(ctx, spaceOf(req), body.layout);
      res.status(204).end();
    })
  );

  return router;
}

export const homeModule: ApiModule = {
  code: "home",
  // Avant Recettes : en tete de la barre d'un nouveau groupe.
  catalog: { status: "AVAILABLE", isDefault: true, sortOrder: 0 },
  kinds: ["GROUP"],
  permissions: HOME_PERMISSIONS,
  router: homeRouter,
  widgets: {
    // Raccourcis [D236] : se range comme un widget ; resolus a part (`getSpaceHome`).
    "home.shortcuts": { scopes: { space: true }, order: 0, load: () => Promise.resolve({}) },
  },
};
