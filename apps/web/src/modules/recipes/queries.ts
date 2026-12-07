// Requetes du module Recettes : liste paginee, detail, historique, partage, referentiels.
import {
  ingredientSchema,
  listSchema,
  recipeComparisonSchema,
  recipeEditorsSchema,
  recipeLeavePreviewSchema,
  recipeRevisionSchema,
  recipeSchema,
  recipeSharingSchema,
  recipePageSchema,
  shareRequestSchema,
  suggestionSchema,
  suggestionSummarySchema,
  tagCatalogSchema,
  tagSchema,
  unitSchema,
  whatToCookSchema,
  type RecipeSort,
} from "@fm/shared";
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";

import { api, isNetworkError } from "../../lib/api.ts";
import { DEFAULT_RECIPE_SORT } from "./sort.ts";

export interface RecipeFilters {
  q?: string;
  tagIds?: string[];
  /** Ingredient choisi dans la recherche globale [D191]. */
  ingredientIds?: string[];
  base?: boolean;
  sort?: RecipeSort;
  /** "Mes recettes" [D82] : recettes de l'utilisateur dans tous ses espaces. */
  mine?: boolean;
  /** "Mes recettes" : seulement celles nees dans cet espace (D207). */
  homeSpaceId?: string | null;
  /** "Mes recettes" : seulement celles a ajouter a cet espace (D203). */
  addable?: boolean;
}

const recipePage = recipePageSchema;

export const recipesKey = (spaceId: string) => ["spaces", spaceId, "recipes"] as const;

export function recipesQuery(spaceId: string, filters: RecipeFilters) {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.tagIds?.length) params.set("tagIds", filters.tagIds.join(","));
  if (filters.ingredientIds?.length) params.set("ingredientIds", filters.ingredientIds.join(","));
  if (filters.base) params.set("base", "true");
  if (filters.sort && filters.sort !== DEFAULT_RECIPE_SORT) params.set("sort", filters.sort);
  if (filters.mine && filters.homeSpaceId) params.set("homeSpaceId", filters.homeSpaceId);
  if (filters.mine && filters.addable) params.set("addable", "true");
  const path = `/spaces/${spaceId}/recipes${filters.mine ? "/mine" : ""}`;
  return infiniteQueryOptions({
    queryKey: [...recipesKey(spaceId), "list", filters.mine ? "mine" : "space", params.toString()],
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      const page = new URLSearchParams(params);
      if (pageParam) page.set("cursor", pageParam);
      const query = page.toString();
      return api.get(`${path}${query ? `?${query}` : ""}`, recipePage);
    },
    getNextPageParam: (last) => last.nextCursor,
  });
}

export function recipeQuery(spaceId: string, recipeId: string) {
  return queryOptions({
    queryKey: [...recipesKey(spaceId), "detail", recipeId],
    queryFn: () => api.get(`/spaces/${spaceId}/recipes/${recipeId}`, recipeSchema),
  });
}

/** Sous la cle du detail : invalider le detail rafraichit aussi l'historique. */
export function revisionsQuery(spaceId: string, recipeId: string) {
  return queryOptions({
    queryKey: [...recipeQuery(spaceId, recipeId).queryKey, "revisions"],
    queryFn: async () =>
      (
        await api.get(
          `/spaces/${spaceId}/recipes/${recipeId}/revisions`,
          listSchema(recipeRevisionSchema)
        )
      ).data,
  });
}

/** Sous la cle du detail : invalider le detail rafraichit aussi le partage. */
export function sharingQuery(spaceId: string, recipeId: string) {
  return queryOptions({
    queryKey: [...recipeQuery(spaceId, recipeId).queryKey, "sharing"],
    queryFn: () => api.get(`/spaces/${spaceId}/recipes/${recipeId}/sharing`, recipeSharingSchema),
  });
}

export function comparisonQuery(spaceId: string, recipeId: string) {
  return queryOptions({
    queryKey: [...recipeQuery(spaceId, recipeId).queryKey, "compare"],
    queryFn: () =>
      api.get(`/spaces/${spaceId}/recipes/${recipeId}/compare`, recipeComparisonSchema),
  });
}

/** Sous la cle du detail : accepter une suggestion rafraichit aussi la liste. */
export function recipeSuggestionsQuery(spaceId: string, recipeId: string) {
  return queryOptions({
    queryKey: [...recipeQuery(spaceId, recipeId).queryKey, "suggestions"],
    queryFn: async () =>
      (
        await api.get(
          `/spaces/${spaceId}/recipes/${recipeId}/suggestions`,
          listSchema(suggestionSummarySchema)
        )
      ).data,
  });
}

export function suggestionQuery(spaceId: string, recipeId: string, suggestionId: string) {
  return queryOptions({
    queryKey: [...recipeSuggestionsQuery(spaceId, recipeId).queryKey, suggestionId],
    queryFn: () =>
      api.get(
        `/spaces/${spaceId}/recipes/${recipeId}/suggestions/${suggestionId}`,
        suggestionSchema
      ),
  });
}

/** Bandeau [D166] : suggestions que l'utilisateur tranche dans cet espace. */
export function suggestionsToDecideQuery(spaceId: string) {
  return queryOptions({
    queryKey: [...recipesKey(spaceId), "suggestions"],
    queryFn: async () =>
      (await api.get(`/spaces/${spaceId}/recipes/suggestions`, listSchema(suggestionSummarySchema)))
        .data,
  });
}

export function shareRequestsQuery(spaceId: string) {
  return queryOptions({
    queryKey: [...recipesKey(spaceId), "share-requests"],
    queryFn: async () =>
      (await api.get(`/spaces/${spaceId}/recipes/share-requests`, listSchema(shareRequestSchema)))
        .data,
  });
}

/** Droit d'edition dans l'espace [D235] : donne par moi, recu par moi. */
export function editorsQuery(spaceId: string) {
  return queryOptions({
    queryKey: [...recipesKey(spaceId), "editors"],
    queryFn: () => api.get(`/spaces/${spaceId}/recipes/editors`, recipeEditorsSchema),
  });
}

export function leavePreviewQuery(spaceId: string) {
  return queryOptions({
    queryKey: [...recipesKey(spaceId), "leave-preview"],
    queryFn: () => api.get(`/spaces/${spaceId}/recipes/leave-preview`, recipeLeavePreviewSchema),
    staleTime: 0,
  });
}

export const unitsQuery = queryOptions({
  queryKey: ["units"],
  queryFn: async () => (await api.get("/units", listSchema(unitSchema))).data,
  staleTime: Infinity,
});

export const globalTagsQuery = queryOptions({
  queryKey: ["tags"],
  queryFn: async () => (await api.get("/tags", listSchema(tagSchema))).data,
  staleTime: 5 * 60_000,
});

export function spaceTagsQuery(spaceId: string) {
  return queryOptions({
    queryKey: [...recipesKey(spaceId), "tags"],
    queryFn: async () =>
      (await api.get(`/spaces/${spaceId}/recipes/tags`, listSchema(tagSchema))).data,
  });
}

/** Catalogue des tags de l'espace [D216] : familles, tags avec famille et nombre de recettes. */
export function tagCatalogQuery(spaceId: string) {
  return queryOptions({
    queryKey: [...recipesKey(spaceId), "tag-catalog"],
    queryFn: async () => api.get(`/spaces/${spaceId}/recipes/tag-catalog`, tagCatalogSchema),
  });
}

export function ingredientSearchQuery(term: string) {
  return queryOptions({
    queryKey: ["ingredients", term],
    queryFn: async () =>
      (
        await api.get(
          `/ingredients?q=${encodeURIComponent(term)}&limit=6`,
          listSchema(ingredientSchema)
        )
      ).data,
    enabled: term.trim().length > 0,
    staleTime: 60_000,
  });
}

export type RecipeFailure = "gone" | "network";

/**
 * Echec d'une page de recette, ou null s'il faut afficher les donnees : une erreur
 * reseau garde la version deja chargee (D169), une erreur de l'API vaut "introuvable".
 */
export function recipeFailure(query: {
  isError: boolean;
  error: unknown;
  data: unknown;
}): RecipeFailure | null {
  if (!query.isError) return null;
  if (!isNetworkError(query.error)) return "gone";
  return query.data === undefined ? "network" : null;
}

/**
 * "Que cuisiner ?" de l'accueil d'un groupe [D236] : hors de `["spaces", id, ...]`, pour
 * que le temps reel ne change pas la recette sous les yeux ; gardee pour la visite.
 * Chaque tirage a sa cle (`draw`) : une meme liste d'exclusion retire au hasard.
 */
export function whatToCookQuery(spaceId: string, draw: number, exclude: readonly string[]) {
  return queryOptions({
    queryKey: ["what-to-cook", spaceId, draw],
    queryFn: () =>
      api.get(
        `/spaces/${spaceId}/recipes/what-to-cook${exclude.length > 0 ? `?exclude=${exclude.join(",")}` : ""}`,
        whatToCookSchema
      ),
    staleTime: Infinity,
  });
}
