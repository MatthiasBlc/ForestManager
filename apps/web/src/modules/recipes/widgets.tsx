// Widget d'accueil des Recettes [D193] : recemment ajoutees dans ses espaces, ou dans le
// seul groupe affiche, sans repeter son nom [D236].
import { recentRecipesWidgetSchema } from "@fm/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router";

import type { HomeScope } from "../../app/registry.ts";
import { homeQuery } from "../../core/home/queries.ts";
import { RecipeCard, type CardBadge } from "./components/recipe-card.tsx";
import { byline } from "./format.ts";
import { RecipeActionsSheet } from "./recipe-actions-sheet.tsx";

/** "par sam · Famille", "par sam", le nom de l'espace seul, ou rien. */
function meta(author: string | null, spaceName: string | null): string | undefined {
  if (author) return byline(author, spaceName);
  return spaceName ?? undefined;
}

export function RecentRecipes({
  data,
  scope,
}: {
  data: Record<string, unknown>;
  scope: HomeScope;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // F-ACTIONS : memes actions qu'une carte de liste, lues dans l'espace de la recette.
  const [actionsFor, setActionsFor] = useState<{ id: string; title: string; spaceId: string }>();
  const parsed = recentRecipesWidgetSchema.safeParse(data);
  if (!parsed.success) return null;
  if (parsed.data.recipes.length === 0) {
    return (
      <p className="m-0 text-ink-muted">
        {scope === "space"
          ? "Aucune recette pour le moment. Ajoute la première, tout l'espace la verra."
          : "Aucune recette ajoutée récemment dans tes espaces."}
      </p>
    );
  }
  return (
    <>
      <div className="fm-home-cards">
        {parsed.data.recipes.map((recipe) => {
          const badges: CardBadge[] = [
            ...(recipe.isBase ? [{ label: "Base", tone: "second" as const }] : []),
            ...(recipe.adapted ? [{ label: "Adaptée", tone: "accent" as const }] : []),
          ];
          return (
            <RecipeCard
              key={recipe.id}
              title={recipe.title}
              meta={meta(recipe.author, scope === "all" ? recipe.spaceName : null)}
              image={recipe.imageUrl}
              badges={badges}
              onOpen={() => void navigate(`/s/${recipe.spaceId}/recipes/${recipe.id}`)}
              onActions={() => {
                setActionsFor({ id: recipe.id, title: recipe.title, spaceId: recipe.spaceId });
              }}
            />
          );
        })}
      </div>
      {actionsFor ? (
        <RecipeActionsSheet
          key={actionsFor.id}
          spaceId={actionsFor.spaceId}
          recipeId={actionsFor.id}
          title={actionsFor.title}
          onClose={() => {
            setActionsFor(undefined);
          }}
          // Supprimee ou retiree : le widget se recharge, dans l'accueil perso comme dans
          // celui de l'espace.
          onGone={() => {
            void queryClient.invalidateQueries({ queryKey: homeQuery.queryKey });
            void queryClient.invalidateQueries({
              queryKey: ["spaces", actionsFor.spaceId, "home"],
            });
          }}
        />
      ) : null}
    </>
  );
}
