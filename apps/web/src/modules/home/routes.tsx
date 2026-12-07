// Routes de l'accueil d'un groupe, relatives a /s/:spaceId/home. La page (widgets,
// raccourcis, "Personnaliser l'accueil") arrive a l'etape 3 de l'etude [D236].
import { Route, Routes } from "react-router";

import { EmptyState } from "../../ui/display.tsx";

function SpaceHomePage() {
  return (
    <div className="p-4">
      <EmptyState icon="home" title="Accueil de l'espace">
        Les raccourcis et les nouvelles de l'espace s'afficheront ici.
      </EmptyState>
    </div>
  );
}

export default function HomeRoutes() {
  return (
    <Routes>
      <Route index element={<SpaceHomePage />} />
    </Routes>
  );
}
