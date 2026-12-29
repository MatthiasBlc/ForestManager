// Pages du socle hors ligne [D35, D106, D240] : une page sans copie sur l'appareil le
// dit au lieu de charger sans fin ; les ecritures sont desactivees avec la raison.
import { act, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { App } from "../../app/App.tsx";
import { renderWithProviders } from "../../test/render.tsx";
import { spaceServer } from "../../test/space-server.ts";

function setOnline(online: boolean) {
  Object.defineProperty(navigator, "onLine", { configurable: true, get: () => online });
  window.dispatchEvent(new Event(online ? "online" : "offline"));
}

function goOffline() {
  act(() => {
    setOnline(false);
  });
}

afterEach(() => {
  act(() => {
    setOnline(true);
  });
});

/** Desactive, et la raison (le bandeau) est lue avec le bouton. */
function expectGuarded(button: HTMLElement) {
  expect(button).toBeDisabled();
  expect(button).toHaveAccessibleDescription(/Hors ligne/);
}

describe("page sans copie sur l'appareil", () => {
  it("Membres : le dit, puis se charge au retour du reseau", async () => {
    const s = spaceServer();
    const { user } = renderWithProviders(<App />, { route: `/s/${s.space.id}/settings` });
    await screen.findByRole("heading", { name: "Réglages de Famille" });
    goOffline();
    const nav = screen.getByRole("complementary", { name: "Modules de l'espace" });
    await user.click(within(nav).getByRole("link", { name: "Membres" }));
    expect(
      await screen.findByRole("heading", { name: "Pas disponible hors ligne" })
    ).toBeInTheDocument();
    expect(screen.queryByRole("status", { name: "Chargement…" })).not.toBeInTheDocument();

    act(() => {
      setOnline(true);
    });
    expect(await screen.findByRole("listitem", { name: "lea" })).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Pas disponible hors ligne" })
    ).not.toBeInTheDocument();
  });
});

// Reseau coupe avant (bouton d'ouverture) ou apres l'ouverture de la feuille (son bouton).
describe("ecritures desactivees hors ligne", () => {
  it("reglages : supprimer, exporter et transferer l'espace", async () => {
    const s = spaceServer();
    const { user } = renderWithProviders(<App />, { route: `/s/${s.space.id}/settings` });
    await user.click(await screen.findByRole("button", { name: "Supprimer Famille" }));
    const sheet = screen.getByRole("dialog", { name: "Supprimer Famille" });
    await user.type(within(sheet).getByLabelText(/tape Famille/), "Famille");
    const confirm = within(sheet).getByRole("button", { name: "Supprimer Famille" });
    expect(confirm).toBeEnabled();
    goOffline();
    expectGuarded(confirm);
    await user.keyboard("{Escape}");
    for (const name of ["Supprimer Famille", "Exporter l'espace", "Transférer la propriété"])
      expectGuarded(await screen.findByRole("button", { name }));
  });

  it("reglages : un membre ne peut pas quitter l'espace", async () => {
    const s = spaceServer({ myRole: "MEMBER" });
    const { user } = renderWithProviders(<App />, { route: `/s/${s.space.id}/settings` });
    await user.click(await screen.findByRole("button", { name: "Quitter Famille" }));
    const sheet = screen.getByRole("dialog", { name: "Quitter Famille" });
    const confirm = within(sheet).getByRole("button", { name: "Quitter Famille" });
    expect(confirm).toBeEnabled();
    goOffline();
    expectGuarded(confirm);
  });

  it("membres : inviter, annuler une invitation, changer un role", async () => {
    const s = spaceServer();
    const { user } = renderWithProviders(<App />, { route: `/s/${s.space.id}/members` });
    const cancel = await screen.findByRole("button", { name: "Annuler l'invitation de hugo" });
    await user.click(await screen.findByRole("button", { name: "Inviter" }));
    const sheet = screen.getByRole("dialog", { name: "Inviter dans Famille" });
    const create = within(sheet).getByRole("button", { name: "Créer le lien" });
    goOffline();
    expectGuarded(create);
    await user.keyboard("{Escape}");
    expectGuarded(await screen.findByRole("button", { name: "Inviter" }));
    expectGuarded(cancel);
    await user.click(screen.getByRole("button", { name: "Actions pour sam" }));
    expect(await screen.findByRole("menuitem", { name: "Promouvoir modérateur" })).toHaveAttribute(
      "aria-disabled",
      "true"
    );
  });
});
