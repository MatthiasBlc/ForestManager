// Manifeste web du module Liste de courses [D228] : onglet "Courses", routes, activite,
// widget et raccourci de l'accueil d'un groupe [D236].
import { shoppingListWidgetSchema } from "@fm/shared";
import { lazy } from "react";

import type { WebModule } from "../../app/registry.ts";
import { SHOPPING_ACTIVITY } from "./activity.ts";
import { ShoppingList } from "./widgets.tsx";

/** Compteur de l'en-tete : "14 a acheter", rien quand la liste est faite. */
function shoppingCount(data: Record<string, unknown>): string | null {
  const parsed = shoppingListWidgetSchema.safeParse(data);
  return parsed.success && parsed.data.toBuy > 0 ? `${String(parsed.data.toBuy)} à acheter` : null;
}

export const shoppingModule: WebModule = {
  code: "shopping",
  nav: () => [{ id: "shopping", label: "Courses", icon: "shopping-basket", path: "shopping" }],
  Routes: lazy(() => import("./routes.tsx")),
  activity: SHOPPING_ACTIVITY,
  widgets: {
    "shopping.list": {
      title: "Liste de courses",
      path: "shopping",
      count: shoppingCount,
      Component: ShoppingList,
    },
  },
  shortcuts: {
    "shopping.from-plan": {
      label: "Remplir la liste",
      icon: "shopping-basket",
      path: "shopping?fromPlan=1",
    },
  },
};
