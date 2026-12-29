import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";

import { axeViolations } from "../test/axe.ts";
import { SpaceRail } from "./space-rail.tsx";
import { SpaceSwitcher } from "./space-switcher.tsx";
import { TabBar } from "./tab-bar.tsx";
import { TopBar } from "./top-bar.tsx";

const items = ["a", "b", "c", "d", "e"].map((id) => ({
  id,
  label: `Module ${id}`,
  icon: "book-open" as const,
  to: `/s/x/${id}`,
}));

describe("TabBar (D131, D240)", () => {
  it("onglets puis Plus ; Plus actif quand son module est ouvert", async () => {
    const onMore = vi.fn();
    render(
      <MemoryRouter>
        <TabBar items={items.slice(0, 4)} activeId="e" more={items.slice(4)} onMore={onMore} />
      </MemoryRouter>
    );
    const nav = screen.getByRole("navigation", { name: "Navigation" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual([
      "Module a",
      "Module b",
      "Module c",
      "Module d",
    ]);
    const more = within(nav).getByRole("button", { name: "Plus" });
    expect(more).toHaveAttribute("aria-current", "page");
    await userEvent.click(more);
    expect(onMore).toHaveBeenCalledOnce();
  });

  it("sans reste, pas de bouton Plus", () => {
    render(
      <MemoryRouter>
        <TabBar items={items.slice(0, 3)} activeId="a" />
      </MemoryRouter>
    );
    const nav = screen.getByRole("navigation", { name: "Navigation" });
    expect(within(nav).getAllByRole("link")).toHaveLength(3);
    expect(within(nav).queryByRole("button", { name: "Plus" })).not.toBeInTheDocument();
  });

  it("onglet courant marque", () => {
    render(
      <MemoryRouter>
        <TabBar
          items={items.slice(0, 2)}
          activeId="b"
          more={items.slice(2)}
          onMore={() => undefined}
        />
      </MemoryRouter>
    );
    expect(screen.getByRole("link", { name: "Module b" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "Plus" })).not.toHaveAttribute("aria-current");
  });

  it("page de l'espace ouverte (Membres...) : ni onglet ni Plus actif (D240)", () => {
    render(
      <MemoryRouter>
        <TabBar
          items={items.slice(0, 2)}
          activeId="members"
          more={items.slice(2)}
          onMore={() => undefined}
        />
      </MemoryRouter>
    );
    const nav = screen.getByRole("navigation", { name: "Navigation" });
    expect(nav.querySelector("[aria-current]")).toBeNull();
  });
});

describe("SpaceRail", () => {
  it("perso d'abord, groupes, suppression programmee lisible, ajout", async () => {
    const onSelect = vi.fn();
    const onAdd = vi.fn();
    render(
      <SpaceRail
        personal={{ id: "p", name: "matthias" }}
        spaces={[
          { id: "f", name: "Famille", tint: 1, unread: true },
          { id: "t", name: "TOM", tint: 3, deleting: { daysLeft: 12 } },
        ]}
        activeId="f"
        onSelect={onSelect}
        onAdd={onAdd}
      />
    );
    const rail = screen.getByRole("navigation", { name: "Espaces" });
    const buttons = within(rail).getAllByRole("button");
    const names = [
      "matthias",
      "Famille, nouveautés",
      "TOM, suppression dans 12 jours",
      "Créer ou rejoindre un espace",
    ];
    for (const [index, name] of names.entries()) expect(buttons[index]).toHaveAccessibleName(name);
    // Le nom vient de l'image de l'espace, pas d'un aria-label pose sur le bouton : ses
    // initiales et son "J-12" affiches n'en font pas partie (axe label-content-name-mismatch).
    expect(buttons[2]).not.toHaveAttribute("aria-label");
    expect(within(buttons[2]!).getByRole("img", { name: names[2] })).toBeInTheDocument();
    expect(buttons[1]).toHaveAttribute("aria-current", "true");
    await userEvent.click(buttons[2]!);
    expect(onSelect).toHaveBeenCalledWith("t");
    await userEvent.click(buttons[3]!);
    expect(onAdd).toHaveBeenCalledOnce();
  });
});

describe("SpaceSwitcher (D130)", () => {
  it("desktopOnly : rail reserve au bureau, masque sur mobile (D209)", () => {
    const { rerender } = render(
      <SpaceRail spaces={[]} onSelect={() => undefined} onAdd={() => undefined} />
    );
    expect(screen.getByRole("navigation", { name: "Espaces" })).not.toHaveClass("fm-rail-desktop");
    rerender(
      <SpaceRail desktopOnly spaces={[]} onSelect={() => undefined} onAdd={() => undefined} />
    );
    expect(screen.getByRole("navigation", { name: "Espaces" })).toHaveClass("fm-rail-desktop");
  });

  it("le nom accessible de chaque espace reprend tout son texte visible", () => {
    render(
      <SpaceSwitcher
        open
        onClose={vi.fn()}
        personal={{ id: "p", name: "matthias", hint: "Espace perso" }}
        spaces={[
          { id: "f", name: "Famille", tint: 1, unread: true, hint: "4 membres" },
          { id: "t", name: "TOM", tint: 3, deleting: { daysLeft: 12 } },
        ]}
        activeId="f"
        onSelect={vi.fn()}
        onAdd={vi.fn()}
      />
    );
    // Pas d'aria-label qui masquerait le texte affiche (regle axe label-content-name-mismatch) ;
    // "j" est lu "jours".
    const sheet = screen.getByRole("dialog", { name: "Espaces" });
    const buttons = within(sheet).getAllByRole("button", { name: /matthias|Famille|TOM/ });
    expect(buttons.map((b) => b.getAttribute("aria-label"))).toEqual([null, null, null]);
    expect(buttons[0]).toHaveAccessibleName("matthias Espace perso");
    expect(buttons[1]).toHaveAccessibleName("Famille 4 membres Nouveau");
    expect(buttons[2]).toHaveAccessibleName("TOM Suppression dans 12 jours");
  });
});

describe("SpaceSwitcher : listes", () => {
  it("les groupes forment une vraie liste, sans defaut axe", async () => {
    render(
      <SpaceSwitcher
        open
        onClose={vi.fn()}
        personal={{ id: "p", name: "matthias" }}
        spaces={[
          { id: "f", name: "Famille", tint: 1 },
          { id: "t", name: "TOM", tint: 3 },
        ]}
        onSelect={vi.fn()}
        onHome={vi.fn()}
        onAdd={vi.fn()}
      />
    );
    const sheet = screen.getByRole("dialog", { name: "Espaces" });
    const groups = within(sheet).getByRole("list", { name: "Groupes" });
    expect(within(groups).getAllByRole("listitem")).toHaveLength(2);
    expect(await axeViolations(sheet)).toEqual([]);
  });
});

describe("TopBar", () => {
  it("bouton d'espace qui ouvre la feuille de l'espace, retour, profil", async () => {
    const onSpace = vi.fn();
    render(
      <MemoryRouter>
        <TopBar
          title="Recettes"
          space={{ id: "f", name: "Famille", tint: 1 }}
          onSpace={onSpace}
          user={{ name: "matthias", to: "/profile" }}
        />
      </MemoryRouter>
    );
    // Le nom accessible commence par le texte visible (regle axe label-content-name-mismatch).
    const spaceButton = screen.getByRole("button", { name: /menu de l'espace/ });
    expect(spaceButton).toHaveAccessibleName("Famille Recettes, menu de l'espace");
    expect(spaceButton).not.toHaveAttribute("aria-label");
    await userEvent.click(spaceButton);
    expect(onSpace).toHaveBeenCalledOnce();
    expect(screen.getByRole("link", { name: "Profil de matthias" })).toHaveAttribute(
      "href",
      "/profile"
    );
  });

  it("mode edition (D136) : Annuler, titre, action principale", async () => {
    const onCancel = vi.fn();
    const onAction = vi.fn();
    render(<TopBar title="Nouvel espace" onCancel={onCancel} action="Créer" onAction={onAction} />);
    expect(screen.getByRole("heading", { level: 1, name: "Nouvel espace" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Annuler" }));
    await userEvent.click(screen.getByRole("button", { name: "Créer" }));
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onAction).toHaveBeenCalledOnce();
  });

  it("mode edition : libelles courts en mobile, nom complet pour l'accessibilite", () => {
    render(
      <TopBar
        title="Suggérer une modification"
        titleShort="Suggestion"
        onCancel={vi.fn()}
        action="Envoyer la suggestion"
        actionShort="Envoyer"
      />
    );
    const button = screen.getByRole("button", { name: "Envoyer la suggestion" });
    expect(within(button).getByText("Envoyer")).toHaveClass("fm-mobile-only");
    expect(within(button).getByText("Envoyer la suggestion")).toHaveClass("fm-wide-only");
    expect(screen.getByText("Suggestion")).toHaveClass("fm-mobile-only");
    expect(screen.getByText("Suggérer une modification")).toHaveClass("fm-wide-only");
  });
});

describe("AppShell", () => {
  it("lien Aller au contenu : premier arret au clavier, porte le focus sur le contenu (D240)", async () => {
    const { AppShell } = await import("./app-shell.tsx");
    render(
      <MemoryRouter initialEntries={["/a"]}>
        <AppShell rail={<button type="button">Rail</button>}>
          <button type="button">Dans la page</button>
        </AppShell>
      </MemoryRouter>
    );
    await userEvent.tab();
    const skip = screen.getByRole("link", { name: "Aller au contenu" });
    expect(skip).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(screen.getByRole("main")).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Dans la page" })).toHaveFocus();
  });

  it("remet le contenu en haut quand la route change, pas quand seule la recherche change (D1)", async () => {
    const { AppShell } = await import("./app-shell.tsx");
    const { Link } = await import("react-router");
    render(
      <MemoryRouter initialEntries={["/a"]}>
        <AppShell>
          <Link to="/b">Vers b</Link>
          <Link to="/b?day=2">Jour</Link>
        </AppShell>
      </MemoryRouter>
    );
    const main = screen.getByRole("main");
    const writes: number[] = [];
    Object.defineProperty(main, "scrollTop", {
      configurable: true,
      get: () => 0,
      set: (v: number) => writes.push(v),
    });
    await userEvent.click(screen.getByRole("link", { name: "Vers b" }));
    expect(writes).toEqual([0]);
    await userEvent.click(screen.getByRole("link", { name: "Jour" }));
    expect(writes).toEqual([0]);
  });
});
