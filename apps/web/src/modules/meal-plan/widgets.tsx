// Widgets d'accueil du Planning [D193] : prochains repas par espace (lien vers la recette
// ou le planning du jour, lien "Planning" par espace, D204), recettes les plus cuisinees (D39).
// Dans un groupe, ni nom d'espace ni lien "Planning" : l'en-tete ouvre le planning, et
// les dernieres idees de repas, avec "Proposer une idee" [D236].
import {
  mealIdeasWidgetSchema,
  mostCookedWidgetSchema,
  upcomingMealsWidgetSchema,
  type MealTime,
} from "@fm/shared";
import { Link, useNavigate, useParams } from "react-router";

import type { HomeScope } from "../../app/registry.ts";
import { Icon } from "../../ui/icon.tsx";
import { addDays, todayIso, whenLabel } from "./dates.ts";
import { MEAL_TIME_WORDS, recipeHref } from "./format.ts";
import { MealSlot } from "./meal-slot.tsx";

/** "Aujourd'hui, midi", "Demain, soir", sinon "Mardi 3, midi". */
function relativeWhen(date: string, mealTime: MealTime): string {
  const today = todayIso();
  if (date === today) return `Aujourd'hui, ${MEAL_TIME_WORDS[mealTime]}`;
  if (date === addDays(today, 1)) return `Demain, ${MEAL_TIME_WORDS[mealTime]}`;
  return whenLabel(date, mealTime);
}

export function Upcoming({ data, scope }: { data: Record<string, unknown>; scope: HomeScope }) {
  const navigate = useNavigate();
  const parsed = upcomingMealsWidgetSchema.safeParse(data);
  if (!parsed.success) return null;
  return (
    <div className="fm-stack">
      {parsed.data.spaces.map((space) => (
        <div key={space.spaceId} className="fm-stack gap-2">
          {scope === "all" ? (
            <div className="flex items-center justify-between gap-2">
              <p className="m-0 text-sm font-semibold text-ink-muted">{space.spaceName}</p>
              <Link
                to={`/s/${space.spaceId}/meal-plan`}
                className="fm-link-alone text-sm text-accent-text underline"
                aria-label={`Planning de ${space.spaceName}`}
              >
                Planning
              </Link>
            </div>
          ) : null}
          {space.meals.length === 0 ? (
            <p className="m-0 text-ink-muted">Rien de prévu ces prochains jours.</p>
          ) : (
            space.meals.map((meal) => (
              <MealSlot
                key={`${meal.date}-${meal.mealTime}`}
                kind={meal.recipeId ? "recipe" : "text"}
                title={meal.title}
                when={relativeWhen(meal.date, meal.mealTime)}
                showWhen
                // Repas-recette : la recette aux portions du repas ; repas texte : le
                // planning du jour [D204, D230].
                {...(meal.recipeId
                  ? { href: recipeHref(space.spaceId, meal.recipeId, meal.servings) }
                  : {
                      onOpen: () => void navigate(`/s/${space.spaceId}/meal-plan?day=${meal.date}`),
                    })}
              />
            ))
          )}
        </div>
      ))}
    </div>
  );
}

export function MostCooked({ data, scope }: { data: Record<string, unknown>; scope: HomeScope }) {
  const parsed = mostCookedWidgetSchema.safeParse(data);
  if (!parsed.success) return null;
  if (parsed.data.recipes.length === 0) {
    return (
      <p className="m-0 text-ink-muted">
        Planifie des repas : tes recettes favorites apparaîtront ici.
      </p>
    );
  }
  return (
    <ol className="fm-options">
      {parsed.data.recipes.map((recipe) => (
        <li key={recipe.id}>
          <Link to={`/s/${recipe.spaceId}/recipes/${recipe.id}`} className="fm-option">
            <span className="fm-option-text">
              <b>{recipe.title}</b>
              <small>
                {recipe.count} fois{scope === "all" ? ` · ${recipe.spaceName}` : null}
              </small>
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

/** Idees de repas d'un groupe : les dernieres ; "Proposer une idee" ouvre le formulaire d'E-IDEES. */
export function Ideas({ data }: { data: Record<string, unknown> }) {
  const { spaceId = "" } = useParams();
  const parsed = mealIdeasWidgetSchema.safeParse(data);
  if (!parsed.success) return null;
  return (
    <>
      {parsed.data.ideas.length === 0 ? (
        <p className="m-0 text-ink-muted">Aucune idée pour l'instant.</p>
      ) : (
        <ul className="fm-options">
          {parsed.data.ideas.map((idea) => (
            <li key={idea.id} className="fm-option">
              <span className="fm-option-text">
                <b>{idea.name}</b>
                {idea.author ? <small>Proposée par {idea.author.username}</small> : null}
              </span>
            </li>
          ))}
        </ul>
      )}
      <Link
        to={`/s/${spaceId}/meal-plan/ideas?new=1`}
        className="fm-btn fm-btn-secondary self-start"
      >
        <Icon name="plus" />
        Proposer une idée
      </Link>
    </>
  );
}
