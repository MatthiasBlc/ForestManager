// Parcours 23 : accueil d'un groupe [D236]. Lea entre dans Famille par son accueil
// (raccourcis, liste de courses, recemment ajoutees) ; Tom suggere une modification et
// ajoute un article : l'accueil de Lea suit en direct ("En attente pour moi" en tete,
// compteur des courses). Lea regle son accueil (Que cuisiner ?, Idees de repas, un
// raccourci de page) et le propose a tout l'espace : Tom, qui n'a rien change, le voit.
// Les raccourcis et "Proposer une idee" ouvrent leur formulaire.
import type { Page } from "@playwright/test";

import { createRecipe } from "../support/recipes.ts";
import {
  apiCall,
  expect,
  expectNoA11yViolations,
  expectToast,
  loginAs,
  test,
} from "../support/test.ts";

/** Attente bornee du temps reel : sans rechargement, l'accueil suit en 5 s. */
const LIVE = { timeout: 5_000 };

const shortcuts = (page: Page) => page.getByRole("navigation", { name: "Raccourcis" });
const widget = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

test(
  "parcours 23 : accueil d'un groupe, suivi en direct, regle et propose a tous",
  // En bureau aussi : raccourcis en pastilles, widgets sur deux colonnes.
  { tag: "@desktop" },
  async ({ page, scenario, otherPage }) => {
    const {
      owner: lea,
      space,
      members: [tom],
    } = await scenario("group", {
      spaceName: "Famille",
      ownerName: "lea",
      members: ["MEMBER"],
      modules: ["meal-plan", "shopping"],
    });
    if (!tom) throw new Error("scenario group: member missing");
    await loginAs(page, lea);
    const gratin = await createRecipe(page, space.id, {
      title: "Gratin dauphinois",
      steps: ["Cuire 45 minutes."],
    });
    for (const label of ["Pain", "Lait"]) {
      const item = await apiCall(page, "POST", `/spaces/${space.id}/shopping/items`, { label });
      expect(item.status(), await item.text()).toBe(201);
    }
    const idea = await apiCall(page, "POST", `/spaces/${space.id}/meal-plan/ideas`, {
      name: "Raclette",
    });
    expect(idea.status(), await idea.text()).toBe(201);
    const home = `/s/${space.id}/home`;

    // 1. L'accueil par defaut : raccourcis (pas "Inviter" : Tom est la), courses, recettes.
    await page.goto(home);
    const leaShortcuts = shortcuts(page);
    for (const name of ["Nouvelle recette", "Remplir la liste", "Générer le planning"]) {
      await expect(leaShortcuts.getByRole("link", { name })).toBeVisible();
    }
    await expect(leaShortcuts.getByRole("link", { name: "Inviter" })).toHaveCount(0);
    await expect(widget(page, "Prochains repas")).toBeVisible();
    await expect(
      widget(page, "Liste de courses").getByRole("link", { name: /Liste de courses 2 à acheter/ })
    ).toBeVisible();
    await expect(
      widget(page, "Récemment ajoutées").getByRole("article", { name: "Gratin dauphinois" })
    ).toBeVisible();
    await expect(widget(page, "En attente pour moi")).toHaveCount(0);
    await expectNoA11yViolations(page);

    // 2. Tom suggere une etape et ajoute un article : l'accueil de Lea suit sans rechargement.
    const tomPage = await otherPage();
    await loginAs(tomPage, tom);
    await tomPage.goto(`/s/${space.id}/recipes/${gratin.id}/suggest`);
    await tomPage.getByRole("textbox", { name: "Étape 1" }).fill("Cuire 1 heure.");
    await tomPage.getByRole("button", { name: "Envoyer la suggestion" }).click();
    await expectToast(tomPage, "Suggestion envoyée à lea");
    const pending = widget(page, "En attente pour moi");
    await expect(
      pending.getByRole("link", { name: /Suggestion sur Gratin dauphinois/ })
    ).toBeVisible(LIVE);
    // Fixe en tete, avant les raccourcis.
    await expect(page.locator(".fm-home-widgets > *").first()).toContainText("En attente pour moi");
    const butter = await apiCall(tomPage, "POST", `/spaces/${space.id}/shopping/items`, {
      label: "Beurre",
    });
    expect(butter.status(), await butter.text()).toBe(201);
    await expect(
      widget(page, "Liste de courses").getByRole("link", { name: /3 à acheter/ })
    ).toBeVisible(LIVE);

    // 3. La suggestion s'ouvre depuis l'accueil.
    await pending.getByRole("link", { name: /Suggestion sur Gratin dauphinois/ }).click();
    await expect(page).toHaveURL(/\/recipes\/[0-9a-f-]{36}\/suggestions\/[0-9a-f-]{36}$/);
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`${home}$`));

    // 4. Lea regle son accueil : deux widgets de plus, la page Membres en raccourci.
    await page.getByRole("button", { name: "Personnaliser l'accueil" }).click();
    const customize = page.getByRole("dialog", { name: "Personnaliser l'accueil" });
    for (const name of ["Que cuisiner ?", "Idées de repas"]) {
      const toggle = customize.getByRole("switch", { name });
      await toggle.click();
      await expect(toggle).toBeChecked();
    }
    await customize.getByRole("button", { name: "Choisir les raccourcis" }).click();
    const choose = page.getByRole("dialog", { name: "Raccourcis" });
    await choose.getByRole("button", { name: "Membres" }).click();
    await expect(
      choose.getByRole("list", { name: "Raccourcis choisis" }).getByText("Membres")
    ).toBeVisible();
    await expectNoA11yViolations(page);
    await choose.getByRole("button", { name: "Retour" }).click();
    await expect(customize.getByText("4 sur 8")).toBeVisible();

    // 5. ... et le propose a tout l'espace.
    await customize.getByRole("button", { name: "Proposer à tout l'espace" }).click();
    const propose = page.getByRole("dialog", { name: "Proposer à tout l'espace" });
    await expect(propose.getByText(/Les membres qui n'ont rien changé le verront/)).toBeVisible();
    await propose.getByRole("button", { name: "Proposer" }).click();
    await expectToast(page, "Accueil proposé à tout l'espace");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(shortcuts(page).getByRole("link", { name: "Membres" })).toBeVisible();
    const cook = widget(page, "Que cuisiner ?");
    await expect(cook.getByRole("link", { name: /Gratin dauphinois/ })).toBeVisible();
    // Une seule recette : "Une autre" recommence et la repropose.
    await cook.getByRole("button", { name: "Une autre" }).click();
    await expect(cook.getByRole("link", { name: /Gratin dauphinois/ })).toBeVisible();
    await expect(widget(page, "Idées de repas").getByText("Raclette")).toBeVisible();

    // 6. Tom n'a rien change : il suit l'accueil propose.
    await tomPage.goto(`/s/${space.id}/home`);
    await expect(shortcuts(tomPage).getByRole("link", { name: "Membres" })).toBeVisible();
    await expect(widget(tomPage, "Que cuisiner ?")).toBeVisible();
    await expect(widget(tomPage, "Idées de repas")).toBeVisible();
    // Proposer reste a l'OWNER.
    await tomPage.getByRole("button", { name: "Personnaliser l'accueil" }).click();
    await expect(
      tomPage
        .getByRole("dialog", { name: "Personnaliser l'accueil" })
        .getByRole("button", { name: "Proposer à tout l'espace" })
    ).toHaveCount(0);

    // 7. "Proposer une idee" et "Nouvelle recette" ouvrent leur formulaire.
    await widget(page, "Idées de repas").getByRole("link", { name: "Proposer une idée" }).click();
    await expect(page.getByRole("dialog", { name: "Nouvelle idée" })).toBeVisible();
    await page.goto(home);
    await shortcuts(page).getByRole("link", { name: "Nouvelle recette" }).click();
    const add = page.getByRole("dialog", { name: "Ajouter une recette dans Famille" });
    await expect(add.getByRole("button", { name: /Depuis mes recettes/ })).toBeVisible();
  }
);

// Un titre long sur une seule ligne (suggestion en attente) ne doit pas elargir l'accueil :
// raccourcis et cartes sortaient de l'ecran, sans defilement possible.
test("parcours 23 : accueil sans debordement a 360 px, titres d'en-tete entiers", async ({
  page,
  scenario,
  otherPage,
}) => {
  const {
    owner: lea,
    space,
    members: [tom],
  } = await scenario("group", {
    spaceName: "Famille",
    ownerName: "lea",
    members: ["MEMBER"],
    modules: ["meal-plan", "shopping"],
  });
  if (!tom) throw new Error("scenario group: member missing");
  await page.setViewportSize({ width: 360, height: 740 });
  await loginAs(page, lea);
  const title = "Gratin dauphinois de grand-mère aux pommes de terre et au reblochon";
  const gratin = await createRecipe(page, space.id, { title, steps: ["Cuire 45 minutes."] });
  const tomPage = await otherPage();
  await loginAs(tomPage, tom);
  await tomPage.goto(`/s/${space.id}/recipes/${gratin.id}/suggest`);
  await tomPage.getByRole("textbox", { name: "Étape 1" }).fill("Cuire 1 heure.");
  await tomPage.getByRole("button", { name: "Envoyer la suggestion" }).click();
  await expectToast(tomPage, "Suggestion envoyée à lea");

  await page.goto(`/s/${space.id}/home`);
  await expect(widget(page, "En attente pour moi").getByRole("link")).toBeVisible();
  const right = await page
    .locator(".fm-home-widgets > *")
    .evaluateAll((blocks) => Math.max(...blocks.map((b) => b.getBoundingClientRect().right)));
  expect(right).toBeLessThanOrEqual(360);

  // En-tete simple : le titre prend la place libre au lieu de la partager avec du vide.
  await page.goto("/profile/account");
  const heading = page.locator(".fm-top-title");
  await expect(heading).toBeVisible();
  expect(await heading.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
});
