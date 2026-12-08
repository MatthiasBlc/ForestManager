// Permissions de l'accueil d'un espace (matrice B2, Reference/Permissions.md) [D236].
import type { ApiModule } from "../../core/modules/registry.ts";

export const HOME_PERMISSIONS = {
  /** Lire et regler son propre accueil de l'espace. */
  "home.view": { minRole: "MEMBER" },
  /** Proposer (ou retirer) l'accueil de depart de tout l'espace. */
  "home.propose": { minRole: "OWNER" },
} as const satisfies ApiModule["permissions"];
