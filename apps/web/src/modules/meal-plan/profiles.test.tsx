// Planning (C5.4) : E-PROFILS-GENERATION. Profils (par defaut, nouveau, dupliquer,
// supprimer en designant le remplacant) [D183], regles avec paliers de poids et
// mode avance [D184], grille jours x repas des exclusions et epinglages [D114].
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../../app/App.tsx";
import { axeViolations } from "../../test/axe.ts";
import { buildProfile, FISH, mealPlanServer, VEGETARIAN } from "../../test/meal-plan-server.ts";
import { renderWithProviders } from "../../test/render.tsx";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 10, 10));
});

afterEach(() => {
  vi.useRealTimers();
});

function openProfiles(s: ReturnType<typeof mealPlanServer>) {
  return renderWithProviders(<App />, { route: `/s/${s.space.id}/meal-plan/profiles` });
}

/** Champ "Tag" : ouvre la feuille de tags en choix unique, toucher un tag le choisit [D216]. */
async function chooseTag(
  user: ReturnType<typeof renderWithProviders>["user"],
  sheet: HTMLElement,
  group: string,
  name: string
) {
  await user.click(within(within(sheet).getByRole("group", { name: group })).getByRole("button"));
  const picker = await screen.findByRole("dialog", { name: "Choisir un tag" });
  await user.click(within(picker).getByRole("button", { name }));
  await waitFor(() => {
    expect(screen.queryByRole("dialog", { name: "Choisir un tag" })).not.toBeInTheDocument();
  });
}

describe("acces", () => {
  it("un moderateur ouvre les profils depuis le planning", async () => {
    const s = mealPlanServer({ myRole: "MODERATOR" });
    const { user, container } = renderWithProviders(<App />, {
      route: `/s/${s.space.id}/meal-plan`,
    });
    await user.click(await screen.findByRole("button", { name: "Menu du planning" }));
    await user.click(await screen.findByRole("menuitem", { name: "Profils de génération" }));
    expect(await screen.findByRole("heading", { name: "Standard" })).toBeInTheDocument();
    expect(screen.getByText("Par défaut")).toBeInTheDocument();
    expect(
      screen.getByText("Aucune règle : toutes les recettes ont la même chance.")
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Jeudi midi : généré" })).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("un membre n'y a pas acces", async () => {
    const s = mealPlanServer({ myRole: "MEMBER" });
    renderWithProviders(<App />, { route: `/s/${s.space.id}/meal-plan` });
    await screen.findByRole("heading", { name: "Mardi 10 novembre" });
    expect(screen.queryByRole("button", { name: "Menu du planning" })).not.toBeInTheDocument();
  });
});

describe("reglages du profil", () => {
  it("delai avant de reproposer une recette et idees", async () => {
    const s = mealPlanServer({ myRole: "OWNER" });
    const { user } = openProfiles(s);
    const stepper = await screen.findByRole("group", {
      name: "Délai avant de reproposer une recette",
    });
    await user.click(within(stepper).getByRole("button", { name: "Plus" }));
    await waitFor(() => {
      expect(s.plan.profilePatches).toContainEqual(expect.objectContaining({ cooldownDays: 4 }));
    });
    await user.click(screen.getByRole("switch", { name: "Proposer aussi les idées de repas" }));
    await waitFor(() => {
      expect(s.plan.profilePatches).toContainEqual(expect.objectContaining({ useIdeas: false }));
    });
  });
});

describe("regles (D184)", () => {
  it("ajoute une regle de tag : repas, palier de poids, frequence", async () => {
    const s = mealPlanServer({ myRole: "OWNER" });
    const { user } = openProfiles(s);
    await user.click(await screen.findByRole("button", { name: "Ajouter une règle" }));
    const sheet = await screen.findByRole("dialog", { name: "Nouvelle règle" });
    // Un champ qui ouvre la feuille de tags en choix unique [D216].
    await chooseTag(user, sheet, "Tag", "Végétarien");
    expect(
      within(within(sheet).getByRole("group", { name: "Tag" })).getByRole("button", {
        name: "Végétarien, changer le tag",
      })
    ).toBeInTheDocument();
    await user.click(within(sheet).getByRole("button", { name: "Soir" }));
    await user.click(within(sheet).getByRole("button", { name: "Plus souvent" }));
    const min = within(sheet).getByRole("group", { name: "Au moins" });
    await user.click(within(min).getByRole("button", { name: "Plus" }));
    await user.click(within(min).getByRole("button", { name: "Plus" }));
    await user.click(within(sheet).getByRole("button", { name: "Ajouter la règle" }));

    await waitFor(() => {
      expect(s.plan.ruleBodies).toEqual([
        {
          target: { kind: "TAG", tagId: VEGETARIAN.id },
          weight: 1.5,
          mealTime: "DINNER",
          frequencyMin: 2,
          frequencyMax: null,
          frequencyPer: "PER_WEEK",
          tagCooldownDays: null,
          recipeCooldownDays: null,
        },
      ]);
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Nouvelle règle" })).not.toBeInTheDocument();
    });
    const rule = screen.getByRole("button", { name: /Végétarien/ });
    expect(rule).toHaveTextContent("Le soir · au moins 2 fois par semaine · poids ×1,5");
  });

  // D214 : delai de recette propre aux recettes du tag, a la place de celui du profil.
  it("regle de tag : delai propre a ses recettes", async () => {
    const s = mealPlanServer({ myRole: "OWNER" });
    const { user } = openProfiles(s);
    await user.click(await screen.findByRole("button", { name: "Ajouter une règle" }));
    const sheet = await screen.findByRole("dialog", { name: "Nouvelle règle" });
    await chooseTag(user, sheet, "Tag", "Végétarien");
    await user.click(within(sheet).getByRole("switch", { name: "Délai propre à ses recettes" }));
    const wait = within(sheet).getByRole("group", {
      name: "Jours avant de reproposer une de ses recettes",
    });
    await user.click(within(wait).getByRole("button", { name: "Plus" }));
    await user.click(within(wait).getByRole("button", { name: "Plus" }));
    await user.click(within(sheet).getByRole("button", { name: "Ajouter la règle" }));

    await waitFor(() => {
      expect(s.plan.ruleBodies[0]).toMatchObject({ recipeCooldownDays: 2 });
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Nouvelle règle" })).not.toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /Végétarien/ })).toHaveTextContent(
      "Recettes reproposées après 2 j"
    );
  });

  it("mode avance : jauge de 0 a 200 % par pas de 5 %", async () => {
    const s = mealPlanServer({ myRole: "OWNER" });
    const { user } = openProfiles(s);
    await user.click(await screen.findByRole("button", { name: "Ajouter une règle" }));
    const sheet = await screen.findByRole("dialog", { name: "Nouvelle règle" });
    await chooseTag(user, sheet, "Tag", "Poisson");
    await user.click(within(sheet).getByRole("switch", { name: "Réglage fin" }));
    const gauge = within(sheet).getByRole("slider", { name: "Poids" });
    fireEvent.change(gauge, { target: { value: "135" } });
    expect(within(sheet).getByText("135 %")).toBeInTheDocument();
    await user.click(within(sheet).getByRole("button", { name: "Ajouter la règle" }));
    await waitFor(() => {
      expect(s.plan.ruleBodies[0]).toMatchObject({
        target: { tagId: FISH.id },
        weight: 1.35,
      });
    });
  });

  it("une regle au poids hors palier s'ouvre en mode avance", async () => {
    const s = mealPlanServer({
      myRole: "OWNER",
      profiles: [
        buildProfile({
          name: "Standard",
          isDefault: true,
          rules: [
            {
              id: "00000000-0000-4000-8000-0000000000b1",
              target: { kind: "TAG", tag: { id: FISH.id, name: "Poisson", status: "ACTIVE" } },
              weight: 1.2,
              mealTime: "LUNCH",
              frequencyMin: null,
              frequencyMax: null,
              frequencyPer: null,
              tagCooldownDays: null,
              recipeCooldownDays: null,
            },
          ],
        }),
      ],
    });
    const { user } = openProfiles(s);
    const rule = await screen.findByRole("button", { name: /Poisson/ });
    expect(rule).toHaveTextContent("Le midi · poids ×1,2");
    await user.click(rule);
    const sheet = await screen.findByRole("dialog", { name: "Modifier la règle" });
    expect(within(sheet).getByRole("switch", { name: "Réglage fin" })).toBeChecked();
    expect(within(sheet).getByRole("slider", { name: "Poids" })).toHaveValue("120");
    await user.click(within(sheet).getByRole("button", { name: "Supprimer la règle" }));
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: /Poisson/ })).not.toBeInTheDocument();
    });
  });

  // D237 : les reglages d'une regle de tag, sans delai de recette.
  it("ajoute une regle 'Idees de repas' : midi, frequence, delai entre deux", async () => {
    const s = mealPlanServer({ myRole: "OWNER" });
    const { user, container } = openProfiles(s);
    await user.click(await screen.findByRole("button", { name: "Ajouter une règle" }));
    const sheet = await screen.findByRole("dialog", { name: "Nouvelle règle" });
    await user.click(within(sheet).getByRole("button", { name: "Les idées" }));
    expect(within(sheet).queryByRole("group", { name: "Tag" })).not.toBeInTheDocument();
    expect(within(sheet).getByText(/toutes les idées de repas de la liste/)).toBeInTheDocument();
    expect(
      within(sheet).queryByRole("switch", { name: "Délai propre à ses recettes" })
    ).not.toBeInTheDocument();
    await user.click(within(sheet).getByRole("button", { name: "Midi" }));
    const max = within(sheet).getByRole("group", { name: "Au plus" });
    await user.click(within(max).getByRole("button", { name: "Plus" }));
    const gap = within(sheet).getByRole("group", { name: "Jours entre deux idées" });
    await user.click(within(gap).getByRole("button", { name: "Plus" }));
    expect(await axeViolations(container)).toEqual([]);
    await user.click(within(sheet).getByRole("button", { name: "Ajouter la règle" }));

    await waitFor(() => {
      expect(s.plan.ruleBodies).toEqual([
        {
          target: { kind: "IDEAS" },
          weight: 1,
          mealTime: "LUNCH",
          frequencyMin: null,
          frequencyMax: 1,
          frequencyPer: "PER_WEEK",
          tagCooldownDays: 1,
          recipeCooldownDays: null,
        },
      ]);
    });
    const rule = await screen.findByRole("button", { name: /Idées de repas/ });
    expect(rule).toHaveTextContent("Le midi · au plus 1 fois par semaine · 1 j entre deux");
    expect(rule).toHaveTextContent("Idées");
  });

  it("idees eteintes : la regle n'est plus proposee, celle qui existe dort", async () => {
    const s = mealPlanServer({
      myRole: "OWNER",
      profiles: [
        buildProfile({
          name: "Standard",
          isDefault: true,
          useIdeas: false,
          rules: [
            {
              id: "00000000-0000-4000-8000-0000000000b3",
              target: { kind: "IDEAS" },
              weight: 2,
              mealTime: null,
              frequencyMin: null,
              frequencyMax: null,
              frequencyPer: null,
              tagCooldownDays: null,
              recipeCooldownDays: null,
            },
          ],
        }),
      ],
    });
    const { user } = openProfiles(s);
    const rule = await screen.findByRole("button", { name: /Idées de repas/ });
    expect(rule).toHaveTextContent("Idées désactivées : règle ignorée");
    // Ouverte, elle reste modifiable sur sa cible.
    await user.click(rule);
    const edit = await screen.findByRole("dialog", { name: "Modifier la règle" });
    expect(within(edit).getByRole("button", { name: "Les idées" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    await user.click(within(edit).getByRole("button", { name: "Fermer" }));
    await user.click(screen.getByRole("button", { name: "Ajouter une règle" }));
    const sheet = await screen.findByRole("dialog", { name: "Nouvelle règle" });
    expect(within(sheet).queryByRole("button", { name: "Les idées" })).not.toBeInTheDocument();
  });

  it("signale une regle dont le tag a ete supprime", async () => {
    const s = mealPlanServer({
      myRole: "OWNER",
      profiles: [
        buildProfile({
          name: "Standard",
          isDefault: true,
          rules: [
            {
              id: "00000000-0000-4000-8000-0000000000b2",
              target: { kind: "TAG", tag: { id: FISH.id, name: "Ancien", status: "DELETED" } },
              weight: 1,
              mealTime: null,
              frequencyMin: null,
              frequencyMax: null,
              frequencyPer: null,
              tagCooldownDays: null,
              recipeCooldownDays: null,
            },
          ],
        }),
      ],
    });
    openProfiles(s);
    const rule = await screen.findByRole("button", { name: /Ancien/ });
    expect(rule).toHaveTextContent("Tag supprimé : règle ignorée");
  });
});

describe("grille jours x repas (D114)", () => {
  it("exclut un repas puis y epingle un tag", async () => {
    const s = mealPlanServer({ myRole: "OWNER" });
    const { user } = openProfiles(s);
    await user.click(await screen.findByRole("button", { name: "Jeudi midi : généré" }));
    let sheet = await screen.findByRole("dialog", { name: "Jeudi midi" });
    await user.click(within(sheet).getByRole("radio", { name: /Exclu/ }));
    await user.click(within(sheet).getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByRole("button", { name: "Jeudi midi : exclu" })).toBeInTheDocument();
    expect(s.plan.grids.at(-1)).toEqual({
      cells: [{ weekday: "THU", mealTime: "LUNCH", state: "EXCLUDED" }],
    });

    await user.click(screen.getByRole("button", { name: "Vendredi soir : généré" }));
    sheet = await screen.findByRole("dialog", { name: "Vendredi soir" });
    await user.click(within(sheet).getByRole("radio", { name: /Épingler un tag/ }));
    await chooseTag(user, sheet, "Tag épinglé", "Poisson");
    await user.click(within(sheet).getByRole("button", { name: "Enregistrer" }));
    expect(
      await screen.findByRole("button", { name: "Vendredi soir : tag Poisson épinglé" })
    ).toBeInTheDocument();
    expect(s.plan.grids.at(-1)).toEqual({
      cells: [
        { weekday: "THU", mealTime: "LUNCH", state: "EXCLUDED" },
        { weekday: "FRI", mealTime: "DINNER", state: "PINNED", tagId: FISH.id },
      ],
    });
  });

  it("ne montre que les repas planifies par l'espace", async () => {
    const s = mealPlanServer({ myRole: "OWNER", settings: { mealTimes: ["DINNER"] } });
    openProfiles(s);
    expect(await screen.findByRole("button", { name: "Lundi soir : généré" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Lundi midi : généré" })).not.toBeInTheDocument();
  });
});

describe("profils (D183)", () => {
  it("cree un profil, le choisit par defaut", async () => {
    const s = mealPlanServer({ myRole: "OWNER" });
    const { user } = openProfiles(s);
    await user.click(await screen.findByRole("button", { name: "Nouveau profil" }));
    const sheet = await screen.findByRole("dialog", { name: "Nouveau profil" });
    await user.type(within(sheet).getByLabelText("Nom"), "Été léger");
    await user.click(within(sheet).getByRole("button", { name: "Créer" }));
    expect(await screen.findByRole("heading", { name: "Été léger" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Actions du profil" }));
    await user.click(await screen.findByRole("menuitem", { name: "Utiliser par défaut" }));
    await waitFor(() => {
      expect(s.plan.profilePatches).toContainEqual(expect.objectContaining({ isDefault: true }));
    });
  });

  it("supprimer le profil par defaut demande son remplacant", async () => {
    const summer = buildProfile({ name: "Été léger" });
    const standard = buildProfile({ name: "Standard", isDefault: true });
    const s = mealPlanServer({ myRole: "OWNER", profiles: [standard, summer] });
    const { user } = openProfiles(s);
    await screen.findByRole("heading", { name: "Standard" });
    await user.click(screen.getByRole("button", { name: "Actions du profil" }));
    await user.click(await screen.findByRole("menuitem", { name: "Supprimer" }));
    const sheet = await screen.findByRole("dialog", { name: "Supprimer « Standard » ?" });
    await user.click(within(sheet).getByRole("radio", { name: "Été léger" }));
    await user.click(within(sheet).getByRole("button", { name: "Supprimer le profil" }));
    await waitFor(() => {
      expect(s.plan.deletedProfiles).toEqual([{ id: standard.id, defaultId: summer.id }]);
    });
    expect(await screen.findByRole("heading", { name: "Été léger" })).toBeInTheDocument();
  });

  it("le dernier profil ne propose pas la suppression", async () => {
    const s = mealPlanServer({ myRole: "OWNER" });
    const { user } = openProfiles(s);
    await screen.findByRole("heading", { name: "Standard" });
    await user.click(screen.getByRole("button", { name: "Actions du profil" }));
    expect(await screen.findByRole("menuitem", { name: "Dupliquer" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Supprimer" })).not.toBeInTheDocument();
  });
});
