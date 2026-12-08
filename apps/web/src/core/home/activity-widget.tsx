// Widget d'accueil du socle : activite recente des espaces groupe [D193], ou du
// seul groupe affiche [D236].
import { activityWidgetSchema } from "@fm/shared";

import type { HomeScope } from "../../app/registry.ts";
import { ActivityRow } from "../activity/activity-page.tsx";

export function Activity({ data, scope }: { data: Record<string, unknown>; scope: HomeScope }) {
  const parsed = activityWidgetSchema.safeParse(data);
  if (!parsed.success) return null;
  if (parsed.data.events.length === 0) {
    return (
      <p className="m-0 text-ink-muted">
        {scope === "space" ? "Rien de neuf dans l'espace." : "Rien de neuf dans tes groupes."}
      </p>
    );
  }
  return (
    <div className="-mx-4">
      {parsed.data.events.map(({ event, spaceId, spaceName }) => (
        <ActivityRow
          key={event.id}
          event={event}
          spaceId={spaceId}
          {...(scope === "all" ? { spaceName } : {})}
        />
      ))}
    </div>
  );
}
