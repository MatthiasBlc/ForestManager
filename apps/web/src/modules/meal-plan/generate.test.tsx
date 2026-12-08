// Planning (C5.6) : F-GENERER (profil, periode, remplacer), rapport avec les
// cases vides expliquees [D113], "Garder ce planning" sans ecraser une case
// modifiee depuis [D110, D184] ; "Proposer un autre repas" depuis F-REPAS.
import type { GenerationPreview } from "@fm/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../../app/App.tsx";
import { axeViolations } from "../../test/axe.ts";
import {
  FISH as FISH_TAG,
  VEGETARIAN,
  buildMeal,
  buildProfile,
  mealPlanServer,
} from "../../test/meal-plan-server.ts";
import { renderWithProviders } from "../../test/render.tsx";

// Mardi 10 novembre 2026 : semaine du lundi 9 au dimanche 15.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 10, 10));
});

const baseMatchMedia = Object.getOwnPropertyDescriptor(window, "matchMedia");

afterEach(() => {
  vi.useRealTimers();
  if (baseMatchMedia) Object.defineProperty(window, "matchMedia", baseMatchMedia);
});

const DAHL = "00000000-0000-4000-8000-0000000000c1";
const CURRY = "00000000-0000-4000-8000-0000000000c2";
const IDEA = "00000000-0000-4000-8000-0000000000c3";
const FISH = "00000000-0000-4000-8000-0000000000a2";

function previewFor(profileId: string, over: Partial<GenerationPreview> = {}): GenerationPreview {
  return {
    profile: { id: profileId, name: "Standard" },
    from: "2026-11-09",
    to: "2026-11-15",
    replace: false,
    proposals: [
      {
        date: "2026-11-10",
        mealTime: "DINNER",
        pick: { kind: "RECIPE", recipe: { id: DAHL, title: "Dahl de lentilles" } },
        reason: null,
        kept: null,
        seenUpdatedAt: null,
      },
      {
        date: "2026-11-11",
        mealTime: "LUNCH",
        pick: { kind: "IDEA", idea: { id: IDEA, name: "Raclette" } },
        reason: null,
        kept: null,
        seenUpdatedAt: "2026-11-05T10:00:00.000Z",
      },
      {
        date: "2026-11-13",
        mealTime: "DINNER",
        pick: null,
        reason: { code: "PIN", tag: { id: FISH, name: "Poisson" } },
        kept: null,
        seenUpdatedAt: null,
      },
    ],
    skipped: { excluded: 1, locked: 2, kept: 0, skippedMeals: 0 },
    warnings: [
      {
        code: "MIN_NOT_MET",
        subject: { kind: "TAG", id: FISH, name: "Poisson" },
        required: 2,
        actual: 1,
        from: "2026-11-09",
        to: "2026-11-15",
      },
    ],
    ...over,
  };
}

describe("F-GENERER", () => {
  it("choisir les repas (accordeon) : grille pre-remplie par le profil, a modifier pour cette generation [D230]", async () => {
    const standard = buildProfile({
      name: "Standard",
      isDefault: true,
      grid: [
        { weekday: "WED", mealTime: "DINNER", state: "EXCLUDED" },
        {
          weekday: "FRI",
          mealTime: "LUNCH",
          state: "PINNED",
          tag: { id: FISH_TAG.id, name: "Poisson", status: "ACTIVE" },
        },
      ],
    });
    const s = mealPlanServer({
      myRole: "OWNER",
      profiles: [standard],
      meals: [
        buildMeal({ date: "2026-11-12", mealTime: "LUNCH", title: "Cantine", locked: true }),
        buildMeal({ date: "2026-11-13", mealTime: "DINNER", title: "Crêpes" }),
      ],
    });
    s.plan.preview = previewFor(standard.id);
    const { user, container } = renderWithProviders(<App />, {
      route: `/s/${s.space.id}/meal-plan`,
    });
    await user.click(await screen.findByRole("button", { name: "Générer" }));
    const sheet = await screen.findByRole("dialog", { name: "Générer le planning" });
    await within(sheet).findByRole("radio", { name: /Standard/ });
    // Sans remplacer, les repas deja prevus sont grises.
    await user.click(within(sheet).getByRole("switch", { name: /Remplacer les repas/ }));
    // Facultatif : ferme par defaut, "Générer" reste a portee.
    const toggle = within(sheet).getByRole("button", { name: /Choisir les repas/ });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    // Telephone : un jour par ligne, Midi et Soir en colonnes.
    expect(await within(sheet).findByRole("rowheader", { name: "MAR 10" })).toBeInTheDocument();
    expect(within(sheet).getByRole("columnheader", { name: "Midi" })).toBeInTheDocument();
    expect(
      within(sheet).getByRole("button", { name: "Mercredi 11, soir : exclu" })
    ).toBeInTheDocument();
    expect(
      within(sheet).getByRole("button", { name: "Vendredi 13, midi : tag Poisson épinglé" })
    ).toBeInTheDocument();
    expect(
      within(sheet).getByRole("button", { name: "Jeudi 12, midi : Cantine, verrouillé" })
    ).toBeDisabled();
    expect(
      within(sheet).getByRole("button", { name: "Vendredi 13, soir : Crêpes" })
    ).toBeDisabled();
    expect(within(toggle).getByText("9 repas à générer")).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);

    const choose = async (when: string, label: string) => {
      await user.click(within(sheet).getByRole("button", { name: new RegExp(`^${when} : `) }));
      const cell = await screen.findByRole("dialog", { name: when });
      await user.click(within(cell).getByRole("radio", { name: new RegExp(label) }));
      return cell;
    };
    await user.click(
      within(await choose("Mardi 10, midi", "Exclu")).getByRole("button", { name: "OK" })
    );
    await user.click(
      within(await choose("Mercredi 11, soir", "Généré")).getByRole("button", { name: "OK" })
    );
    await user.click(
      within(await choose("Vendredi 13, midi", "Généré")).getByRole("button", { name: "OK" })
    );
    const pin = await choose("Samedi 14, soir", "Épingler un tag");
    await user.click(within(pin).getByRole("button", { name: "Choisir un tag" }));
    const picker = await screen.findByRole("dialog", { name: "Choisir un tag" });
    await user.click(within(picker).getByRole("button", { name: VEGETARIAN.name }));
    await user.click(within(pin).getByRole("button", { name: "OK" }));
    expect(
      await within(sheet).findByRole("button", { name: "Samedi 14, soir : tag Végétarien épinglé" })
    ).toBeInTheDocument();
    expect(within(toggle).getByText("9 repas à générer")).toBeInTheDocument();

    await user.click(within(sheet).getByRole("button", { name: "Générer" }));
    await waitFor(() => {
      expect(s.plan.generations).toEqual([
        {
          profileId: standard.id,
          from: "2026-11-10",
          to: "2026-11-15",
          replace: false,
          cells: [
            { date: "2026-11-10", mealTime: "LUNCH", state: "EXCLUDED" },
            { date: "2026-11-14", mealTime: "DINNER", state: "PINNED", tagId: VEGETARIAN.id },
          ],
        },
      ]);
    });
    // Le profil n'est pas modifie.
    expect(s.plan.grids).toEqual([]);
    // Retour depuis l'apercu : les choix restent.
    const report = await screen.findByRole("dialog", { name: "Planning proposé" });
    await user.click(within(report).getByRole("button", { name: "Retour" }));
    const again = await screen.findByRole("dialog", { name: "Générer le planning" });
    expect(
      within(again).getByRole("button", { name: "Mardi 10, midi : exclu" })
    ).toBeInTheDocument();
  });

  it("choisir les repas sur grand ecran : la disposition du planning", async () => {
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: (query: string) => ({
        matches: query.includes("min-width"),
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }),
    });
    const standard = buildProfile({ name: "Standard", isDefault: true });
    const s = mealPlanServer({ myRole: "OWNER", profiles: [standard] });
    const { user } = renderWithProviders(<App />, { route: `/s/${s.space.id}/meal-plan` });
    await user.click(await screen.findByRole("button", { name: "Générer" }));
    const sheet = await screen.findByRole("dialog", { name: "Générer le planning" });
    await within(sheet).findByRole("radio", { name: /Standard/ });
    await user.click(within(sheet).getByRole("button", { name: /Choisir les repas/ }));
    expect(await within(sheet).findByRole("columnheader", { name: "MAR 10" })).toBeInTheDocument();
    expect(within(sheet).getByRole("rowheader", { name: "Soir" })).toBeInTheDocument();
  });

  it("genere la semaine affichee avec le profil par defaut, puis garde le planning", async () => {
    const standard = buildProfile({ name: "Standard", isDefault: true });
    const summer = buildProfile({ name: "Été léger" });
    const s = mealPlanServer({ myRole: "MODERATOR", profiles: [standard, summer] });
    s.plan.preview = previewFor(standard.id);
    const { user, container } = renderWithProviders(<App />, {
      route: `/s/${s.space.id}/meal-plan`,
    });
    await user.click(await screen.findByRole("button", { name: "Générer" }));
    const sheet = await screen.findByRole("dialog", { name: "Générer le planning" });
    expect(await within(sheet).findByRole("radio", { name: /Standard/ })).toBeChecked();
    // D8 : on est mardi 10 ; lundi est passe, il n'est pas regenere.
    expect(within(sheet).getByText("Du mardi 10 au dimanche 15 novembre")).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
    await user.click(within(sheet).getByRole("button", { name: "Générer" }));

    await waitFor(() => {
      expect(s.plan.generations).toEqual([
        { profileId: standard.id, from: "2026-11-10", to: "2026-11-15", replace: true },
      ]);
    });
    const report = await screen.findByRole("dialog", { name: "Planning proposé" });
    expect(within(report).getByText("2 repas proposés sur 3")).toBeInTheDocument();
    expect(
      within(report).getByText("Laissés tels quels : 1 exclu, 2 verrouillés.")
    ).toBeInTheDocument();
    expect(within(report).getByText("Dahl de lentilles")).toBeInTheDocument();
    expect(within(report).getByText("Raclette")).toBeInTheDocument();
    expect(within(report).getByText("Mardi 10, soir")).toBeInTheDocument();
    expect(within(report).getByText("Vendredi 13, soir : laissé vide.")).toBeInTheDocument();
    expect(
      within(report).getByText("Aucune recette du tag « Poisson », épinglé sur ce repas.")
    ).toBeInTheDocument();
    expect(
      within(report).getByText("« Poisson » : 1 fois au lieu de 2 au moins, semaine du 9 novembre.")
    ).toBeInTheDocument();

    await user.click(within(report).getByRole("button", { name: "Garder ce planning" }));
    await waitFor(() => {
      expect(s.plan.applied).toEqual([
        {
          cells: [
            {
              date: "2026-11-10",
              mealTime: "DINNER",
              pick: { kind: "RECIPE", recipeId: DAHL },
              seenUpdatedAt: null,
            },
            {
              date: "2026-11-11",
              mealTime: "LUNCH",
              pick: { kind: "IDEA", ideaId: IDEA },
              seenUpdatedAt: "2026-11-05T10:00:00.000Z",
            },
          ],
        },
      ]);
    });
    // Raclette prend la place d'un repas existant : remplace, pas ajoute [R9].
    expect(await screen.findByText("1 repas ajouté et 1 remplacé au planning")).toBeInTheDocument();
  });

  it("autre profil, semaine suivante, seulement les repas vides (remplacer est coche d'office)", async () => {
    const standard = buildProfile({ name: "Standard", isDefault: true });
    const summer = buildProfile({ name: "Été léger" });
    const s = mealPlanServer({ myRole: "OWNER", profiles: [standard, summer] });
    s.plan.preview = previewFor(summer.id);
    const { user } = renderWithProviders(<App />, { route: `/s/${s.space.id}/meal-plan` });
    await user.click(await screen.findByRole("button", { name: "Générer" }));
    const sheet = await screen.findByRole("dialog", { name: "Générer le planning" });
    await user.click(await within(sheet).findByRole("radio", { name: /Été léger/ }));
    await user.click(within(sheet).getByRole("button", { name: "La suivante" }));
    expect(within(sheet).getByText("Du lundi 16 au dimanche 22 novembre")).toBeInTheDocument();
    const replace = within(sheet).getByRole("switch", { name: /Remplacer les repas/ });
    expect(replace).toBeChecked();
    await user.click(replace);
    await user.click(within(sheet).getByRole("button", { name: "Générer" }));
    await waitFor(() => {
      expect(s.plan.generations).toEqual([
        { profileId: summer.id, from: "2026-11-16", to: "2026-11-22", replace: false },
      ]);
    });
  });

  it("remplacer : une case sans proposition annonce le repas qui reste", async () => {
    const standard = buildProfile({ name: "Standard", isDefault: true });
    const s = mealPlanServer({ myRole: "OWNER", profiles: [standard] });
    s.plan.preview = previewFor(standard.id, {
      replace: true,
      warnings: [],
      proposals: [
        {
          date: "2026-11-09",
          mealTime: "DINNER",
          pick: null,
          reason: { code: "COOLDOWN", days: 3 },
          kept: { text: "Crêpes" },
          seenUpdatedAt: "2026-11-05T10:00:00.000Z",
        },
      ],
    });
    const { user } = renderWithProviders(<App />, { route: `/s/${s.space.id}/meal-plan` });
    await user.click(await screen.findByRole("button", { name: "Générer" }));
    const sheet = await screen.findByRole("dialog", { name: "Générer le planning" });
    await within(sheet).findByRole("radio", { name: /Standard/ });
    await user.click(within(sheet).getByRole("button", { name: "Générer" }));
    const report = await screen.findByRole("dialog", { name: "Planning proposé" });
    expect(within(report).getByText("Crêpes (gardé)")).toBeInTheDocument();
    expect(within(report).queryByText("Aucune recette")).not.toBeInTheDocument();
    expect(within(report).getByText("Lundi 9, soir : le repas actuel reste.")).toBeInTheDocument();
  });

  it("signale les repas modifies entre-temps, non remplaces", async () => {
    const standard = buildProfile({ name: "Standard", isDefault: true });
    const s = mealPlanServer({ myRole: "OWNER", profiles: [standard] });
    s.plan.preview = previewFor(standard.id);
    s.plan.applyConflicts = [{ date: "2026-11-11", mealTime: "LUNCH" }];
    const { user } = renderWithProviders(<App />, { route: `/s/${s.space.id}/meal-plan` });
    await user.click(await screen.findByRole("button", { name: "Générer" }));
    const sheet = await screen.findByRole("dialog", { name: "Générer le planning" });
    await within(sheet).findByRole("radio", { name: /Standard/ });
    await user.click(within(sheet).getByRole("button", { name: "Générer" }));
    const report = await screen.findByRole("dialog", { name: "Planning proposé" });
    await user.click(within(report).getByRole("button", { name: "Garder ce planning" }));
    expect(
      await screen.findByText(
        "1 repas ajouté. 1 repas modifié entre-temps par un membre n'a pas été remplacé."
      )
    ).toBeInTheDocument();
  });

  it("un membre ne genere pas", async () => {
    const s = mealPlanServer({ myRole: "MEMBER" });
    renderWithProviders(<App />, { route: `/s/${s.space.id}/meal-plan` });
    await screen.findByRole("heading", { name: "Mardi 10 novembre" });
    expect(screen.queryByRole("button", { name: "Générer" })).not.toBeInTheDocument();
  });
});

describe("proposer un autre repas", () => {
  const dahlMeal = buildMeal({
    date: "2026-11-10",
    mealTime: "DINNER",
    kind: "RECIPE",
    title: "Dahl de lentilles",
    recipe: { id: DAHL, imageUrl: null },
  });

  it("propose tout de suite ; rien n'est ecrit avant Garder", async () => {
    const s = mealPlanServer({ myRole: "MEMBER", meals: [dahlMeal] });
    s.plan.suggestResults = [
      { pick: { kind: "RECIPE", recipe: { id: CURRY, title: "Curry" } }, reason: null },
      {
        pick: { kind: "IDEA", idea: { id: IDEA, name: "Raclette", comment: "Chez Léa" } },
        reason: null,
      },
    ];
    const { user, container } = renderWithProviders(<App />, {
      route: `/s/${s.space.id}/meal-plan`,
    });
    // Toucher un repas, recette comprise, ouvre F-REPAS [D230].
    await user.click(await screen.findByRole("button", { name: /Dahl de lentilles/ }));
    const sheet = await screen.findByRole("dialog", { name: "Mardi 10, soir" });
    await user.click(within(sheet).getByRole("button", { name: "Proposer un autre repas" }));
    const panel = await within(sheet).findByRole("group", { name: "Proposition" });
    expect(await within(panel).findByText("Curry")).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
    expect(s.plan.puts).toEqual([]);
    await user.click(within(panel).getByRole("button", { name: "Une autre" }));
    expect(await within(panel).findByText("Raclette")).toBeInTheDocument();
    expect(s.plan.suggestions).toEqual([
      { date: "2026-11-10", mealTime: "DINNER", seen: [] },
      { date: "2026-11-10", mealTime: "DINNER", seen: [{ kind: "RECIPE", id: CURRY }] },
    ]);
    await user.click(within(panel).getByRole("button", { name: "Garder" }));
    await waitFor(() => {
      expect(s.plan.puts).toEqual([
        {
          date: "2026-11-10",
          mealTime: "DINNER",
          kind: "TEXT",
          text: "Raclette",
          comment: "Chez Léa",
          locked: false,
          // Le repas garde le lien : l'idee passe dans "Deja planifiees" [D237].
          ideaId: IDEA,
        },
      ]);
    });
    expect(await screen.findByText("Remplacé par « Raclette »")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("case vide : garder la recette proposee", async () => {
    const s = mealPlanServer({ myRole: "MEMBER" });
    s.plan.suggestResults = [
      { pick: { kind: "RECIPE", recipe: { id: CURRY, title: "Curry" } }, reason: null },
    ];
    const { user } = renderWithProviders(<App />, { route: `/s/${s.space.id}/meal-plan` });
    await user.click(await screen.findByRole("button", { name: /^Mardi 10, soir/ }));
    const sheet = await screen.findByRole("dialog", { name: "Mardi 10, soir" });
    await user.click(within(sheet).getByRole("button", { name: "Proposer un repas" }));
    await user.click(await within(sheet).findByRole("button", { name: "Garder" }));
    await waitFor(() => {
      expect(s.plan.puts).toEqual([
        {
          date: "2026-11-10",
          mealTime: "DINNER",
          kind: "RECIPE",
          recipeId: CURRY,
          locked: false,
        },
      ]);
    });
    expect(await screen.findByText("« Curry » ajouté au planning")).toBeInTheDocument();
  });

  it("rien a proposer : le repas reste et la raison s'affiche", async () => {
    const s = mealPlanServer({ myRole: "MEMBER", meals: [dahlMeal] });
    s.plan.suggestResults = [{ pick: null, reason: { code: "COOLDOWN", days: 3 } }];
    const { user } = renderWithProviders(<App />, { route: `/s/${s.space.id}/meal-plan` });
    // Toucher un repas, recette comprise, ouvre F-REPAS [D230].
    await user.click(await screen.findByRole("button", { name: /Dahl de lentilles/ }));
    const sheet = await screen.findByRole("dialog", { name: "Mardi 10, soir" });
    await user.click(within(sheet).getByRole("button", { name: "Proposer un autre repas" }));
    expect(
      await within(sheet).findByText(
        "Rien à proposer : toutes les recettes ont été prévues il y a moins de 3 jours."
      )
    ).toBeInTheDocument();
    expect(within(sheet).queryByRole("button", { name: "Garder" })).not.toBeInTheDocument();
  });

  it("pas de proposition sur un repas verrouille", async () => {
    const s = mealPlanServer({ myRole: "MEMBER", meals: [{ ...dahlMeal, locked: true }] });
    const { user } = renderWithProviders(<App />, { route: `/s/${s.space.id}/meal-plan` });
    // Toucher un repas, recette comprise, ouvre F-REPAS [D230].
    await user.click(await screen.findByRole("button", { name: /Dahl de lentilles/ }));
    const sheet = await screen.findByRole("dialog", { name: "Mardi 10, soir" });
    expect(
      within(sheet).queryByRole("button", { name: "Proposer un autre repas" })
    ).not.toBeInTheDocument();
  });
});
