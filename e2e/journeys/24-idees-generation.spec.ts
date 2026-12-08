// Parcours 24 : idees de repas dans la generation [D237]. Lea ajoute au profil Standard
// une regle "Idees de repas" (exactement 2 par semaine) ; l'interrupteur des idees eteint,
// la regle dort. La generation place les deux idees : elles sortent de la liste et
// passent dans "Deja planifiees". Le repas d'une idee vide, elle revient seule dans la
// liste ; "Remettre dans les idees" fait revenir l'autre, son repas reste au planning.
// Date du navigateur figee au mardi 9 mars 2027, comme le parcours 9.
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

// 12 repas a generer (mardi a dimanche) : 2 idees et 10 recettes, sans en reproposer.
const RECIPES = [
  "Gratin dauphinois",
  "Soupe de potiron",
  "Curry de lentilles",
  "Poulet rôti",
  "Risotto aux champignons",
  "Quiche lorraine",
  "Lasagnes",
  "Tarte aux poireaux",
  "Chili sin carne",
  "Pot-au-feu",
];
const IDEAS = ["Raclette", "Fondue"];

/** Les repas de la semaine affichee dont le nom accessible porte `meal`. */
const mealsNamed = (page: Page, meal: string) =>
  page.getByRole("button", { name: new RegExp(`^\\S+ \\d+, (midi|soir) : ${meal}(,|$)`) });

const ideaCard = (page: Page, name: string) => page.getByRole("article", { name, exact: true });

test("parcours 24 : idees de repas dans la generation", async ({ page, scenario }) => {
  const { owner: lea, space } = await scenario("group", {
    spaceName: "Famille",
    ownerName: "lea",
    members: [],
    modules: ["meal-plan"],
  });
  await loginAs(page, lea);
  for (const title of RECIPES) await createRecipe(page, space.id, { title });
  for (const name of IDEAS) {
    const idea = await apiCall(page, "POST", `/spaces/${space.id}/meal-plan/ideas`, { name });
    expect(idea.status(), await idea.text()).toBe(201);
  }
  await page.clock.setFixedTime(new Date("2027-03-09T10:00:00+01:00"));
  const planning = `/s/${space.id}/meal-plan`;

  // 1. Regle "Idees de repas" sur le profil Standard : exactement 2 fois par semaine.
  await page.goto(`${planning}/profiles`);
  await expect(page.getByRole("heading", { name: "Profils de génération" })).toBeVisible();
  await page.getByRole("button", { name: "Ajouter une règle" }).click();
  let sheet = page.getByRole("dialog", { name: "Nouvelle règle" });
  await sheet
    .getByRole("group", { name: "La règle porte sur" })
    .getByRole("button", { name: "Les idées" })
    .click();
  // Pas de delai de recette : une idee placee sort du tirage.
  await expect(sheet.getByRole("switch", { name: "Délai propre à ses recettes" })).toHaveCount(0);
  await expect(sheet.getByRole("group", { name: "Jours entre deux idées" })).toBeVisible();
  for (const bound of ["Au moins", "Au plus"]) {
    const stepper = sheet.getByRole("group", { name: bound, exact: true });
    await stepper.getByRole("button", { name: "Plus" }).click();
    await stepper.getByRole("button", { name: "Plus" }).click();
    await expect(stepper.locator("output")).toHaveText("2");
  }
  await expectNoA11yViolations(page);
  await sheet.getByRole("button", { name: "Ajouter la règle" }).click();
  await expect(sheet).toBeHidden();
  const rule = page.getByRole("button", { name: /^Idées de repas/ });
  await expect(rule).toContainText("2 fois par semaine");
  await expect(rule).toContainText("Idées");

  // 2. Interrupteur eteint : la regle dort, et n'est plus proposee a l'ajout. Rallume.
  const useIdeas = page.getByRole("switch", { name: "Proposer aussi les idées de repas" });
  await expect(useIdeas).toBeChecked();
  await useIdeas.click();
  await expect(rule).toContainText("Idées désactivées : règle ignorée");
  await page.getByRole("button", { name: "Ajouter une règle" }).click();
  sheet = page.getByRole("dialog", { name: "Nouvelle règle" });
  await expect(sheet.getByRole("button", { name: "Les idées" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await useIdeas.click();
  await expect(useIdeas).toBeChecked();
  await expect(rule).toContainText("2 fois par semaine");
  await expectNoA11yViolations(page);

  // 3. Generer la semaine : les deux idees sont placees, une fois chacune.
  await page.goto(planning);
  await page.getByRole("button", { name: "Semaine", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Du 8 au 14 mars" })).toBeVisible();
  await page.getByRole("button", { name: "Générer", exact: true }).click();
  sheet = page.getByRole("dialog", { name: "Générer le planning" });
  await expect(sheet.getByRole("radio", { name: /Standard/ })).toBeChecked();
  await sheet.getByRole("button", { name: "Générer", exact: true }).click();
  sheet = page.getByRole("dialog", { name: "Planning proposé" });
  await expect(sheet.getByText("12 repas proposés sur 12")).toBeVisible();
  for (const name of IDEAS) await expect(sheet.getByText(name, { exact: true })).toHaveCount(1);
  await sheet.getByRole("button", { name: "Garder ce planning" }).click();
  await expectToast(page, "12 repas ajoutés au planning");
  for (const name of IDEAS) await expect(mealsNamed(page, name)).toHaveCount(1);

  // 4. Les idees placees sortent de la liste, rangees dans "Deja planifiees".
  await page.goto(`${planning}/ideas`);
  await expect(page.getByText("Toutes les idées sont au planning.")).toBeVisible();
  const planned = page.getByRole("button", { name: "Déjà planifiées (2)" });
  await expect(planned).toHaveAttribute("aria-expanded", "false");
  await expect(ideaCard(page, "Raclette")).toHaveCount(0);
  await planned.click();
  for (const name of IDEAS) {
    await expect(ideaCard(page, name)).toContainText(/Prévue le \S+ \d+ mars/);
  }
  await expectNoA11yViolations(page);

  // 5. Le repas de Raclette vide : l'idee revient seule dans la liste.
  await page.goto(planning);
  await page.getByRole("button", { name: "Semaine", exact: true }).click();
  const raclette = mealsNamed(page, "Raclette");
  const when = ((await raclette.getAttribute("aria-label")) ?? "").split(" : ")[0] ?? "";
  await raclette.click();
  await page
    .getByRole("dialog", { name: when })
    .getByRole("button", { name: "Vider le repas" })
    .click();
  await expect(page.getByRole("button", { name: `${when} : Ajouter un repas` })).toBeVisible();
  await page.goto(`${planning}/ideas`);
  await expect(ideaCard(page, "Raclette")).toBeVisible();
  await expect(ideaCard(page, "Raclette")).not.toContainText("Prévue le");
  await expect(page.getByRole("button", { name: "Déjà planifiées (1)" })).toBeVisible();

  // 6. "Remettre dans les idees" : Fondue revient, son repas reste au planning en texte.
  await page.getByRole("button", { name: "Déjà planifiées (1)" }).click();
  await ideaCard(page, "Fondue").getByRole("button", { name: "Remettre dans les idées" }).click();
  await expectToast(page, "« Fondue » remise dans les idées");
  await expect(page.getByRole("button", { name: /^Déjà planifiées/ })).toHaveCount(0);
  for (const name of IDEAS) {
    await expect(ideaCard(page, name)).toBeVisible();
  }
  await expect(page.getByText("Toutes les idées sont au planning.")).toHaveCount(0);
  await expectNoA11yViolations(page);
  await page.goto(planning);
  await page.getByRole("button", { name: "Semaine", exact: true }).click();
  await expect(mealsNamed(page, "Fondue")).toHaveCount(1);
});
