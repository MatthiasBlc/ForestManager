// "En attente pour moi" de l'accueil d'un groupe [D236] : fixe en tete, absent quand
// vide (comme les invitations de l'accueil perso, D193). Suggestions et demandes de
// partage que je tranche et qui concernent l'espace ; une suggestion ouvre sa page,
// une demande sa feuille.
import { pendingWidgetSchema } from "@fm/shared";
import { useState } from "react";
import { Link, useParams } from "react-router";

import { ageLabel } from "../../core/notifications/format.ts";
import { Icon } from "../../ui/icon.tsx";
import { suggestionPath } from "./format.ts";
import { ShareRequestSheet } from "./sharing.tsx";

export function Pending({ data }: { data: Record<string, unknown> }) {
  const { spaceId = "" } = useParams();
  const [openId, setOpenId] = useState<string>();
  const parsed = pendingWidgetSchema.safeParse(data);
  if (!parsed.success) return null;
  const { suggestions, shareRequests } = parsed.data;
  return (
    <section
      aria-labelledby="widget-recipes-pending"
      className="fm-stack gap-2 rounded-lg border border-line bg-surface-raised p-4"
    >
      <h2 id="widget-recipes-pending" className="m-0 font-display text-base font-semibold">
        En attente pour moi
      </h2>
      <ul className="fm-options">
        {suggestions.map((suggestion) => (
          <li key={suggestion.id}>
            <Link
              to={suggestionPath(suggestion.recipe.homeSpaceId, suggestion)}
              className="fm-option"
            >
              <span className="fm-option-icon">
                <Icon name="pencil" />
              </span>
              <span className="fm-option-text">
                <b>Suggestion sur {suggestion.recipe.title}</b>
                <small>
                  {suggestion.proposer.username} · {ageLabel(suggestion.createdAt)}
                </small>
              </span>
              <Icon name="chevron-right" className="fm-option-go" />
            </Link>
          </li>
        ))}
        {shareRequests.map((request) => (
          <li key={request.id}>
            <button
              type="button"
              className="fm-option w-full"
              onClick={() => {
                setOpenId(request.id);
              }}
            >
              <span className="fm-option-icon">
                <Icon name="share" />
              </span>
              <span className="fm-option-text">
                <b>
                  Partager {request.recipe.title} dans {request.targetSpace.name}
                </b>
                <small>
                  Demande de {request.requester.username} · {ageLabel(request.createdAt)}
                </small>
              </span>
              <Icon name="chevron-right" className="fm-option-go" />
            </button>
          </li>
        ))}
      </ul>
      <ShareRequestSheet
        spaceId={spaceId}
        request={shareRequests.find((request) => request.id === openId)}
        onClose={() => {
          setOpenId(undefined);
        }}
      />
    </section>
  );
}
