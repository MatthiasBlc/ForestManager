// Manifeste web de l'accueil d'un groupe [D236] : un onglet "Accueil" range comme un
// module. L'espace perso garde son accueil du socle (`core/home`), d'ou une navigation
// vide hors des groupes.
import { lazy } from "react";

import type { WebModule } from "../../app/registry.ts";
import { Shortcuts } from "./shortcuts-widget.tsx";

export const homeModule: WebModule = {
  code: "home",
  nav: (kind) =>
    kind === "GROUP" ? [{ id: "home", label: "Accueil", icon: "home", path: "home" }] : [],
  Routes: lazy(() => import("./routes.tsx")),
  // Raccourcis : un bloc range comme un widget, sans en-tete [D236].
  widgets: {
    "home.shortcuts": { title: "Raccourcis", bare: true, Component: Shortcuts },
  },
};
