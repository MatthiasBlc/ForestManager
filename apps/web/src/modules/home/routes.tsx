// Routes de l'accueil d'un groupe, relatives a /s/:spaceId/home [D236].
import { Route, Routes } from "react-router";

import { SpaceHomePage } from "./space-home-page.tsx";

export default function HomeRoutes() {
  return (
    <Routes>
      <Route index element={<SpaceHomePage />} />
    </Routes>
  );
}
