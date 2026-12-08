// Parcours 22 : droit d'edition donne a une personne [D235]. Lea laisse Tom
// modifier ses recettes dans Famille ; Tom est prevenu, modifie une recette perso
// de Lea partagee dans Famille, Lea est prevenue ; Lea retire le droit, et
// l'enregistrement que Tom avait commence est refuse.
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

/** Attente bornee du temps reel : sans rechargement, la cloche suit en 5 s. */
const LIVE = { timeout: 5_000 };

const bell = (page: Page) => page.getByRole("button", { name: /^Notifications/ });

test("parcours 22 : laisser modifier ses recettes, etre prevenu, retirer", async ({
  page,
  scenario,
  otherPage,
}) => {
  const {
    owner: lea,
    space,
    members: [tom],
  } = await scenario("group", { spaceName: "Famille", ownerName: "lea", members: ["MEMBER"] });
  if (!tom) throw new Error("scenario group: member missing");
  await loginAs(page, lea);
  // Recette nee dans le perso de Lea, partagee dans Famille : seule Lea la modifie.
  const tarte = await createRecipe(page, lea.personalSpaceId, {
    title: "Tarte aux pommes",
    steps: ["Cuire 30 minutes."],
  });
  const shared = await apiCall(
    page,
    "PUT",
    `/spaces/${lea.personalSpaceId}/recipes/${tarte.id}/shares`,
    { spaceIds: [space.id] }
  );
  expect(shared.status(), "partage dans Famille").toBe(200);
  const recipeUrl = `/s/${space.id}/recipes/${tarte.id}`;

  const tomPage = await otherPage();
  await loginAs(tomPage, tom);
  // Tom a ete prevenu de la recette partagee : il part d'une cloche vide.
  expect((await apiCall(tomPage, "POST", "/me/notifications/read-all")).status()).toBe(204);
  await tomPage.goto(recipeUrl);
  await expect(tomPage.getByRole("heading", { name: "Tarte aux pommes" })).toBeVisible();
  await expect(tomPage.getByRole("link", { name: "Modifier" })).toHaveCount(0);
  // Il attend sur la liste des recettes (la cloche y est, aussi sur mobile).
  await tomPage.goto(`/s/${space.id}/recipes`);
  await expect(bell(tomPage)).toHaveAccessibleName("Notifications");

  // 1. Lea, dans les membres de Famille, laisse Tom modifier ses recettes.
  await page.goto(`/s/${space.id}/members`);
  const tomRow = page.getByRole("listitem", { name: tom.username });
  await tomRow.getByRole("button", { name: `Actions pour ${tom.username}` }).click();
  await page.getByRole("menuitem", { name: "Laisser modifier mes recettes" }).click();
  const sheet = page.getByRole("dialog", { name: `Laisser ${tom.username} modifier tes recettes` });
  await expect(
    sheet.getByText(/Ses modifications valent partout où elles sont partagées/)
  ).toBeVisible();
  await expectNoA11yViolations(page);
  await sheet.getByRole("button", { name: "Laisser modifier" }).click();
  await expectToast(page, `${tom.username} peut modifier tes recettes dans Famille`);
  await expect(tomRow.getByText("Peut modifier tes recettes")).toBeVisible();

  // 2. Tom est prevenu en direct ; dans les membres, la ligne est de son cote.
  await expect(bell(tomPage)).toHaveAccessibleName("Notifications, 1 non lues", LIVE);
  await bell(tomPage).click();
  await expect(
    tomPage.getByRole("link", {
      name: new RegExp(`${lea.username} te laisse modifier ses recettes dans Famille\\.`),
    })
  ).toBeVisible();
  await tomPage.goto(`/s/${space.id}/members`);
  await expect(
    tomPage.getByRole("listitem", { name: lea.username }).getByText("Tu peux modifier ses recettes")
  ).toBeVisible();

  // 3. Tom modifie la recette : le rappel dit que la modification vaut partout.
  await tomPage.goto(recipeUrl);
  await tomPage.getByRole("link", { name: "Modifier" }).click();
  await expect(
    tomPage.getByText(
      `Tu modifies la recette de ${lea.username} : tes changements valent partout où elle est partagée.`
    )
  ).toBeVisible();
  await expectNoA11yViolations(tomPage);
  await tomPage.getByRole("textbox", { name: "Étape 1" }).fill("Cuire 40 minutes.");
  await tomPage.getByRole("button", { name: "Enregistrer" }).click();
  await expect(tomPage).toHaveURL(new RegExp(`${recipeUrl}$`));
  await expect(tomPage.getByText("Cuire 40 minutes.")).toBeVisible();

  // 4. Lea est prevenue ; la notification ouvre l'historique, la revision de Tom en tete.
  await page.goto(`/s/${space.id}/recipes`);
  await expect(bell(page)).toHaveAccessibleName(/Notifications, \d+ non lues/, LIVE);
  await bell(page).click();
  await page
    .getByRole("link", {
      name: new RegExp(`${tom.username} a modifié ta recette « Tarte aux pommes »\\.`),
    })
    .click();
  await expect(page).toHaveURL(new RegExp(`${recipeUrl}/history$`));
  const revisions = page.getByRole("list", { name: "Révisions de Tarte aux pommes" });
  await expect(revisions.getByRole("listitem")).toHaveCount(2);
  await expectNoA11yViolations(page);

  // 5. Tom recommence a modifier ; pendant ce temps Lea retire le droit. Le temps
  // reel relit la recette ouverte chez Tom : son editeur reste ouvert [D235].
  await tomPage.getByRole("link", { name: "Modifier" }).click();
  await tomPage.getByRole("textbox", { name: "Étape 1" }).fill("Cuire 50 minutes.");
  await page.goto(`/s/${space.id}/members`);
  await tomRow.getByRole("button", { name: `Actions pour ${tom.username}` }).click();
  const reread = tomPage.waitForResponse(
    (response) =>
      response.request().method() === "GET" &&
      new URL(response.url()).pathname.endsWith(`/recipes/${tarte.id}`)
  );
  await page.getByRole("menuitem", { name: "Ne plus laisser modifier mes recettes" }).click();
  await expectToast(page, `${tom.username} ne peut plus modifier tes recettes`);
  await expect(tomRow.getByText("Peut modifier tes recettes")).toHaveCount(0);
  await reread;

  // 6. L'enregistrement de Tom est refuse, son brouillon reste a l'ecran ; la
  // recette n'a plus de bouton Modifier.
  await tomPage.getByRole("button", { name: "Enregistrer" }).click();
  await expect(tomPage.getByRole("alert")).toContainText("Votre rôle ne permet pas cette action.");
  await expect(tomPage.getByRole("textbox", { name: "Étape 1" })).toHaveValue("Cuire 50 minutes.");
  await tomPage.goto(recipeUrl);
  await expect(tomPage.getByText("Cuire 40 minutes.")).toBeVisible();
  await expect(tomPage.getByRole("link", { name: "Modifier" })).toHaveCount(0);
});
