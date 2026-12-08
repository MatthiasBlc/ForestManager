// "Que cuisiner ?" de l'accueil d'un groupe [D236] : une recette de l'espace au hasard
// (hors bases), lue a part pour ne pas changer sous les yeux. "Une autre" ecarte les
// recettes deja vues ; quand l'API a recommence, seule la recette affichee l'est
// ensuite. Rien n'est ecrit au planning. Hors ligne, "Une autre" est desactive [D106].
import { WHAT_TO_COOK_EXCLUDE_MAX } from "@fm/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useParams } from "react-router";

import { useWriteGuard } from "../../pwa/use-write-guard.ts";
import { Button } from "../../ui/button.tsx";
import { Skeleton } from "../../ui/display.tsx";
import { Icon } from "../../ui/icon.tsx";
import { formatMinutes } from "./format.ts";
import { whatToCookQuery } from "./queries.ts";

export function WhatToCook() {
  const { spaceId = "" } = useParams();
  const [draw, setDraw] = useState({ count: 0, seen: [] as readonly string[] });
  // La recette affichee reste pendant la lecture de la suivante.
  const query = useQuery({
    ...whatToCookQuery(spaceId, draw.count, draw.seen),
    placeholderData: keepPreviousData,
  });
  // Meme garde qu'une ecriture : sans reseau, pas de nouvelle recette a lire.
  const guard = useWriteGuard();
  if (!query.data) return query.isPending ? <Skeleton kind="row" count={1} /> : null;
  const { recipe, restarted } = query.data;
  if (!recipe) {
    return <p className="m-0 text-ink-muted">Aucune recette à proposer pour le moment.</p>;
  }
  const meta = [
    ...(recipe.totalMinutes !== null ? [formatMinutes(recipe.totalMinutes)] : []),
    ...recipe.tags.slice(0, 2).map((tag) => tag.name),
  ].join(" · ");
  return (
    <>
      <Link to={`/s/${spaceId}/recipes/${recipe.id}`} className="fm-option">
        <span className="fm-option-text">
          <b>{recipe.title}</b>
          {meta ? <small>{meta}</small> : null}
        </span>
        <Icon name="chevron-right" className="fm-option-go" />
      </Link>
      <div>
        <Button
          icon="refresh"
          {...guard}
          disabled={query.isFetching || guard.disabled}
          onClick={() => {
            setDraw({
              count: draw.count + 1,
              seen: restarted
                ? [recipe.id]
                : [...draw.seen, recipe.id].slice(-WHAT_TO_COOK_EXCLUDE_MAX),
            });
          }}
        >
          Une autre
        </Button>
      </div>
    </>
  );
}
