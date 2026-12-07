// Accueil d'un espace groupe [D236] : un onglet comme un module, actif par defaut,
// que l'OWNER range ou eteint dans E-MODULES. L'espace perso garde son accueil a
// lui (entree du socle, `GET /me/home`). Reglages et widgets arrivent a l'etape 2.
import type { ApiModule } from "../../core/modules/registry.ts";

export const homeModule: ApiModule = {
  code: "home",
  // Avant Recettes : en tete de la barre d'un nouveau groupe.
  catalog: { status: "AVAILABLE", isDefault: true, sortOrder: 0 },
  kinds: ["GROUP"],
  permissions: {},
};
