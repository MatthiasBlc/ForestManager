// Parcours 25 : tout ce qui se touche fait au moins 44 px de cote [D240], sur les ecrans
// et les feuilles de tous les jours, au telephone le plus etroit vise (360 px), sans
// que l'ecran deborde. Date du navigateur figee au mardi 9 mars 2027.
import type { Page } from "@playwright/test";

import { createRecipe } from "../support/recipes.ts";
import {
  apiCall,
  apiCreate,
  expect,
  expectNoA11yViolations,
  loginAs,
  smallTargets,
  test,
} from "../support/test.ts";

/** Releve l'ecran affiche ; "soft" : un seul passage donne tous les ecrans en defaut. */
async function check(page: Page, screen: string): Promise<void> {
  await expect(page.locator(".fm-skel-line")).toHaveCount(0);
  expect.soft(await smallTargets(page), `cibles trop petites : ${screen}`).toEqual([]);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect.soft(overflow, `debordement : ${screen}`).toBeLessThanOrEqual(0);
}

test("parcours 25 : cibles tactiles de 44 px", async ({ page, scenario }) => {
  await page.clock.setFixedTime(new Date("2027-03-09T10:00:00+01:00"));
  await page.setViewportSize({ width: 360, height: 740 });
  const { owner: lea, space } = await scenario("group", {
    spaceName: "Famille",
    ownerName: "lea",
    members: ["MEMBER"],
    modules: ["meal-plan", "shopping"],
  });
  await page.goto("/login");
  await expect(page.getByRole("button", { name: "Se connecter" })).toBeVisible();
  await check(page, "connexion");
  await page.goto("/news");
  await expect(page.getByRole("link", { name: "Se connecter" })).toBeVisible();
  await check(page, "nouveautes publiques");
  await loginAs(page, lea);
  const curry = await createRecipe(page, space.id, { title: "Curry de lentilles" });
  const meal = await apiCall(page, "PUT", `/spaces/${space.id}/meal-plan/meals/2027-03-09/DINNER`, {
    kind: "RECIPE",
    recipeId: curry.id,
  });
  expect(meal.status(), await meal.text()).toBe(200);
  await apiCreate(page, `/spaces/${space.id}/meal-plan/ideas`, { name: "Raclette" });
  await apiCreate(page, `/spaces/${space.id}/shopping/items`, { label: "Pain" });
  const base = `/s/${space.id}`;
  const dialog = page.getByRole("dialog");

  await page.goto(`${base}/home`);
  await expect(page.getByRole("navigation", { name: "Raccourcis" })).toBeVisible();
  await check(page, "accueil");
  // Le nom de l'espace ouvre ses pages, puis la liste des espaces [D240].
  await page
    .getByRole("banner")
    .getByRole("button", { name: /Famille/ })
    .click();
  const sheet = page.getByRole("dialog", { name: "Famille" });
  await expect(sheet.getByRole("list", { name: "Groupes" })).toBeVisible();
  await check(page, "feuille de l'espace");
  await expectNoA11yViolations(page);
  await sheet.getByRole("link", { name: "Membres" }).click();
  await expect(page).toHaveURL(new RegExp(`${base}/members$`));
  await expect(dialog).toHaveCount(0);

  await page.goto(`${base}/recipes`);
  await expect(page.getByText("Curry de lentilles")).toBeVisible();
  await check(page, "recettes");
  await page.getByRole("button", { name: "Filtres" }).click();
  await expect(dialog).toBeVisible();
  await check(page, "filtres des recettes");

  await page.goto(`${base}/recipes/${curry.id}`);
  await expect(page.getByRole("heading", { name: "Curry de lentilles" }).first()).toBeVisible();
  await check(page, "recette");

  await page.goto(`${base}/recipes/${curry.id}/edit`);
  await expect(page.getByRole("textbox", { name: "Étape 1" })).toBeVisible();
  await check(page, "editeur de recette");

  await page.goto(`${base}/meal-plan`);
  await expect(page.getByRole("button", { name: /Curry de lentilles/ })).toBeVisible();
  await check(page, "planning, jour");
  await page.getByRole("button", { name: "Menu du planning" }).click();
  await expect(page.getByRole("menu")).toBeVisible();
  await check(page, "menu du planning");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Générer" }).click();
  await expect(dialog.getByRole("link", { name: "Gérer les profils" })).toBeVisible();
  await check(page, "feuille de generation");
  await page.goto(`${base}/meal-plan`);
  await page
    .getByRole("group", { name: "Vue du planning" })
    .getByRole("button", { name: "Semaine" })
    .click();
  await check(page, "planning, semaine");
  await page.getByRole("button", { name: /Curry de lentilles/ }).click();
  await expect(dialog).toBeVisible();
  await check(page, "feuille d'un repas");

  await page.goto(`${base}/meal-plan/ideas`);
  await expect(page.getByRole("article", { name: "Raclette" })).toBeVisible();
  await check(page, "idees");

  await page.goto(`${base}/shopping`);
  await expect(page.getByRole("checkbox", { name: "Pain" })).toBeVisible();
  await check(page, "courses");
  await page.getByRole("button", { name: /^Détail de Pain/ }).click();
  await expect(dialog).toBeVisible();
  await check(page, "feuille d'un article");

  // Espace perso : l'accueil rassemble les groupes, un lien vers le planning de chacun.
  await page.goto(`/s/${lea.personalSpaceId}/home`);
  await expect(page.getByRole("link", { name: "Planning de Famille" })).toBeVisible();
  await check(page, "accueil perso");

  for (const [path, heading] of [
    [`${base}/meal-plan/profiles`, /Profils/],
    [`${base}/members`, "Membres"],
    [`${base}/activity`, "Activité"],
    [`${base}/settings`, "Réglages"],
    [`${base}/modules`, "Modules"],
    ["/profile", "lea"],
    ["/profile/account", "Nom et adresse e-mail"],
    ["/profile/appearance", "Apparence"],
    ["/profile/notifications", "Notifications"],
    ["/notifications", "Notifications"],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: heading }).first()).toBeAttached();
    await check(page, path.replace(base, ""));
  }
});
