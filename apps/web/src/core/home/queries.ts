// Accueil a widgets : un appel par ecran [D193].
import { homeResponseSchema, spaceHomeResponseSchema } from "@fm/shared";
import { queryOptions } from "@tanstack/react-query";

import { api } from "../../lib/api.ts";

export const homeQuery = queryOptions({
  queryKey: ["me", "home"],
  queryFn: () => api.get("/me/home", homeResponseSchema),
});

/** Accueil d'un groupe [D236] : gardee hors ligne, relue a chaque evenement d'un module. */
export function spaceHomeQuery(spaceId: string) {
  return queryOptions({
    queryKey: ["spaces", spaceId, "home"],
    queryFn: () => api.get(`/spaces/${spaceId}/home`, spaceHomeResponseSchema),
  });
}
