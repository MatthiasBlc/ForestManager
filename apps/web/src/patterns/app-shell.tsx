// AppShell : grille du shell ; chaque zone se place par sa classe (rail, barre du
// module, en-tete, contenu, onglets). Mobile d'abord, requetes de conteneur. Au
// clavier, "Aller au contenu" saute la navigation [D240].
import { useEffect, useRef, type ReactNode } from "react";
import { useLocation } from "react-router";

const MAIN_ID = "main-content";

export function AppShell({
  rail,
  nav,
  top,
  tabbar,
  children,
}: {
  rail?: ReactNode;
  nav?: ReactNode;
  top?: ReactNode;
  tabbar?: ReactNode;
  children: ReactNode;
}) {
  // Le contenu defile dans <main> : un nouvel ecran repart du haut. Un simple
  // changement de recherche (?day=, filtres) garde la position.
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    if (main.current) main.current.scrollTop = 0;
  }, [pathname]);

  return (
    <div className="fm-shell fm-root">
      <a
        href={`#${MAIN_ID}`}
        className="fm-skip"
        onClick={(event) => {
          // Pas d'ancre dans l'adresse : le routeur y verrait une navigation.
          event.preventDefault();
          main.current?.focus();
        }}
      >
        Aller au contenu
      </a>
      <div className="fm-shell-grid">
        {rail}
        {nav}
        {top}
        <main ref={main} id={MAIN_ID} tabIndex={-1} className="fm-shell-main">
          {children}
        </main>
        {tabbar}
      </div>
    </div>
  );
}
