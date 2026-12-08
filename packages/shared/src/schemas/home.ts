// Accueil a widgets (E-ACCUEIL, D60) [D193] : widgets declares par cle
// `<module>.<nom>` (`core.*` pour le socle), choisis et ordonnes par
// l'utilisateur (`User.homeWidgets`, null = defaut du registre). Un seul appel
// `GET /me/home` renvoie les widgets choisis avec leurs donnees.

import { z } from "zod";

import { activityEventSchema } from "../notifications/index.ts";
import { uuidSchema } from "./common.ts";
import { planDateSchema } from "./meal-plan.ts";
import { shareRequestSchema, suggestionSummarySchema } from "./recipes.ts";

export const homeWidgetKeySchema = z.string().regex(/^[a-z][a-z-]*\.[a-z][a-z-]*$/);

/** Liste ordonnee des widgets choisis ; null revient au defaut. */
export const homeWidgetsSchema = z.array(homeWidgetKeySchema).max(20).nullable();

export const homeWidgetSchema = z.object({
  key: homeWidgetKeySchema,
  data: z.record(z.string(), z.unknown()),
});
export type HomeWidget = z.infer<typeof homeWidgetSchema>;

export const homeResponseSchema = z.object({
  /** Widgets choisis et utilisables, dans l'ordre, avec leurs donnees. */
  widgets: z.array(homeWidgetSchema),
  /** Widgets utilisables (module actif dans au moins un espace), ordre du registre ; `default` : choisi par defaut dans cet accueil. */
  available: z.array(z.object({ key: homeWidgetKeySchema, default: z.boolean() })),
  /** Faux tant que l'utilisateur garde le choix par defaut. */
  custom: z.boolean(),
});
export type HomeResponse = z.infer<typeof homeResponseSchema>;

// --- Accueil d'un espace groupe [D236] ---

/** Raccourci : action ou page declaree par un module (`<module>.<nom>`), ou tag de recettes. */
export const homeShortcutSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("action"), id: homeWidgetKeySchema }),
  z.object({ kind: z.literal("page"), id: homeWidgetKeySchema }),
  z.object({ kind: z.literal("tag"), tagId: uuidSchema }),
]);
export type HomeShortcut = z.infer<typeof homeShortcutSchema>;

export const MAX_HOME_SHORTCUTS = 8;

/** Raccourci affiche : action ou page (libelle, icone et lien cote web), ou tag avec son nom. */
export const homeShortcutViewSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("action"), id: homeWidgetKeySchema }),
  z.object({ kind: z.literal("page"), id: homeWidgetKeySchema }),
  z.object({ kind: z.literal("tag"), tagId: uuidSchema, name: z.string() }),
]);
export type HomeShortcutView = z.infer<typeof homeShortcutViewSchema>;

/** Reglage d'un accueil d'espace : widgets dans l'ordre, raccourcis dans l'ordre. */
export const spaceHomeLayoutSchema = z.object({
  widgets: z.array(homeWidgetKeySchema).max(20),
  shortcuts: z.array(homeShortcutSchema).max(MAX_HOME_SHORTCUTS),
});
export type SpaceHomeLayout = z.infer<typeof spaceHomeLayoutSchema>;

/**
 * `PUT /spaces/:id/home` (null = suivre le depart) et `PUT /spaces/:id/home/default`
 * (OWNER ; null = retirer le depart, retour au defaut de l'application).
 */
export const spaceHomeBodySchema = z.object({ layout: spaceHomeLayoutSchema.nullable() });

export const spaceHomeResponseSchema = homeResponseSchema.extend({
  /** Reglage suivi (le sien, sinon le depart), widgets caches compris : base de "Personnaliser". */
  layout: spaceHomeLayoutSchema,
  /** Vrai si l'OWNER a propose un accueil de depart. */
  proposed: z.boolean(),
  /** Vrai si l'accueil affiche est celui de depart ("Proposer a tout l'espace" inutile). */
  matchesStart: z.boolean(),
  /**
   * Raccourcis du reglage qui s'affichent, dans l'ordre : sans droit, module eteint ou
   * tag supprime, ils sont caches (et gardes dans `layout`) ; un tag fusionne suit sa cible.
   */
  shortcuts: z.array(homeShortcutViewSchema),
  /** Actions et pages que le lecteur peut ajouter ici, ordre du registre (les tags a part). */
  shortcutChoices: z.array(z.object({ kind: z.enum(["action", "page"]), id: homeWidgetKeySchema })),
});
export type SpaceHomeResponse = z.infer<typeof spaceHomeResponseSchema>;

/** `home.shortcuts` : raccourcis qui s'affichent, dans l'ordre [D236]. */
export const shortcutsWidgetSchema = z.object({ shortcuts: z.array(homeShortcutViewSchema) });

// --- Donnees des widgets V2.0 ---

const spaceRef = { spaceId: uuidSchema, spaceName: z.string() };

/** `core.activity` : derniers evenements des espaces groupe. */
export const activityWidgetSchema = z.object({
  events: z.array(z.object({ ...spaceRef, event: activityEventSchema })),
});

/** `recipes.recent` : recettes recemment ajoutees dans ses espaces. */
export const recentRecipesWidgetSchema = z.object({
  recipes: z.array(
    z.object({
      ...spaceRef,
      id: uuidSchema,
      title: z.string(),
      imageUrl: z.string().nullable(),
      author: z.string().nullable(),
      isBase: z.boolean(),
      adapted: z.boolean(),
    })
  ),
});

/** `meal-plan.upcoming` : prochains repas planifies, par espace. */
export const upcomingMealsWidgetSchema = z.object({
  spaces: z.array(
    z.object({
      ...spaceRef,
      meals: z.array(
        z.object({
          date: planDateSchema,
          mealTime: z.enum(["LUNCH", "DINNER"]),
          title: z.string(),
          recipeId: uuidSchema.nullable(),
          /** Portions du repas, sinon le defaut de l'espace : la recette s'ouvre ainsi [D230]. */
          servings: z.int().positive(),
        })
      ),
    })
  ),
});

/** `meal-plan.most-cooked` : recettes les plus planifiees dans le passe [D39]. */
export const mostCookedWidgetSchema = z.object({
  recipes: z.array(
    z.object({ ...spaceRef, id: uuidSchema, title: z.string(), count: z.number().int() })
  ),
});

// --- Widgets d'un accueil d'espace [D236] ---

/** `shopping.list` : reste a acheter, par section dans l'ordre de la liste ("Autres" = null, en fin). */
export const shoppingListWidgetSchema = z.object({
  toBuy: z.number().int(),
  sections: z.array(
    z.object({ id: uuidSchema.nullable(), name: z.string().nullable(), count: z.number().int() })
  ),
});

/** `meal-plan.ideas` : les dernieres idees de repas de l'espace. */
export const mealIdeasWidgetSchema = z.object({
  ideas: z.array(
    z.object({
      id: uuidSchema,
      name: z.string(),
      author: z.object({ id: uuidSchema, username: z.string() }).nullable(),
    })
  ),
});

/**
 * `recipes.pending` : fixe en tete, absent quand vide. Suggestions et demandes de
 * partage que le lecteur tranche, nees dans l'espace ou qui en viennent.
 */
export const pendingWidgetSchema = z.object({
  suggestions: z.array(suggestionSummarySchema),
  shareRequests: z.array(shareRequestSchema),
});
