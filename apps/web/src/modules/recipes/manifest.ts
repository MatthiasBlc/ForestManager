// Manifeste web du module Recettes : navigation, routes et section de F-QUITTER (D84).
import { hasMinRole } from "@fm/shared";
import { lazy } from "react";

import type { WebModule } from "../../app/registry.ts";
import { useRecipeMemberActions } from "./member-actions.tsx";
import { RECIPE_ACTIVITY, RECIPE_NOTIFICATIONS } from "./notifications.ts";
import { RECIPE_SEARCH_GROUPS, recipeActions } from "./search.ts";
import { Pending } from "./pending-widget.tsx";
import { WhatToCook } from "./what-to-cook-widget.tsx";
import { RecentRecipes } from "./widgets.tsx";

export const recipesModule: WebModule = {
  code: "recipes",
  // Espace perso : un seul onglet, toutes mes recettes avec filtre par espace (D82, D207).
  nav: (kind) => [
    {
      id: "recipes",
      label: kind === "PERSONAL" ? "Mes recettes" : "Recettes",
      icon: "book-open",
      path: "recipes",
    },
  ],
  Routes: lazy(() => import("./routes.tsx")),
  LeaveSection: lazy(() => import("./leave-section.tsx")),
  notificationCategories: {
    "recipes.sharing": {
      label: "Suggestions et partages",
      hint: "Sur tes recettes : suggestions, demandes de partage, modifications",
    },
    "recipes.new": { label: "Nouvelles recettes", hint: "Ajoutées dans tes espaces" },
  },
  notifications: RECIPE_NOTIFICATIONS,
  activity: RECIPE_ACTIVITY,
  pendingTexts: {
    "recipes.suggestions": (count) =>
      `${count} suggestion${count > 1 ? "s" : ""} en attente sur ses recettes.`,
  },
  searchGroups: RECIPE_SEARCH_GROUPS,
  useMemberActions: useRecipeMemberActions,
  actions: recipeActions,
  widgets: {
    "recipes.recent": {
      title: "Récemment ajoutées dans tes espaces",
      spaceTitle: "Récemment ajoutées",
      path: "recipes",
      Component: RecentRecipes,
    },
    // Fixe en tete de l'accueil d'un groupe, hors reglage ; porte sa carte [D236].
    "recipes.pending": { title: "En attente pour moi", bare: true, Component: Pending },
    "recipes.what-to-cook": { title: "Que cuisiner ?", path: "recipes", Component: WhatToCook },
  },
  // Tags de l'espace : moderateurs (recipes.tags.moderate) [D216].
  // "Nouvelle recette" ouvre le choix d'ajout (F-AJOUT-RECETTE, D203), pas l'editeur vide.
  shortcuts: {
    "recipes.add": { label: "Nouvelle recette", icon: "plus", path: "recipes?add=1" },
    "recipes.add-mine": {
      label: "Ajouter mes recettes",
      icon: "book-open",
      path: "recipes?addMine=1",
    },
  },
  settingsLinks: (space) =>
    hasMinRole(space.myRole, "MODERATOR")
      ? [
          {
            id: "recipes.tags",
            label: "Tags de l'espace",
            hint: "Familles, renommer, fusionner",
            icon: "tag",
            path: "recipes/tags",
          },
        ]
      : [],
};
