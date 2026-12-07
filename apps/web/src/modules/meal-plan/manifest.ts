// Manifeste web du module Planning [D180] : navigation et routes.
import { lazy } from "react";

import type { WebModule } from "../../app/registry.ts";
import { MEAL_PLAN_ACTIVITY, MEAL_PLAN_NOTIFICATIONS } from "./notifications.ts";
import { MEAL_PLAN_SEARCH_GROUPS, mealPlanActions } from "./search.ts";
import { Ideas, MostCooked, Upcoming } from "./widgets.tsx";

export const mealPlanModule: WebModule = {
  code: "meal-plan",
  nav: () => [{ id: "meal-plan", label: "Planning", icon: "calendar", path: "meal-plan" }],
  Routes: lazy(() => import("./routes.tsx")),
  notificationCategories: {
    "meal-plan.planning": {
      label: "Planning",
      hint: "Planning généré, repas modifié par quelqu'un d'autre",
    },
  },
  notifications: MEAL_PLAN_NOTIFICATIONS,
  activity: MEAL_PLAN_ACTIVITY,
  searchGroups: MEAL_PLAN_SEARCH_GROUPS,
  actions: mealPlanActions,
  widgets: {
    "meal-plan.upcoming": { title: "Prochains repas", path: "meal-plan", Component: Upcoming },
    "meal-plan.most-cooked": {
      title: "Les plus cuisinées dans tes espaces",
      spaceTitle: "Les plus cuisinées",
      path: "meal-plan",
      Component: MostCooked,
    },
    "meal-plan.ideas": { title: "Idées de repas", path: "meal-plan/ideas", Component: Ideas },
  },
  shortcuts: {
    "meal-plan.generate": {
      label: "Générer le planning",
      icon: "sparkles",
      path: "meal-plan?generate=1",
    },
    "meal-plan.ideas": { label: "Idées de repas", icon: "lightbulb", path: "meal-plan/ideas" },
    "meal-plan.profiles": { label: "Profils", icon: "puzzle", path: "meal-plan/profiles" },
  },
};
