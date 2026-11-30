// Droit d'edition donne a une personne [D235] : dans un espace commun, l'auteur
// laisse un membre modifier ses recettes visibles ici. Verifie a chaque acces.
import { describe, expect, it } from "vitest";

import { createTestApp, loginAs, type Client } from "./helpers/app.ts";
import { db } from "./helpers/db.ts";
import { addMember, createSpace, createUser } from "./helpers/factories.ts";
import { createRecipe, recipeBody } from "./helpers/recipes.ts";
import { upload } from "./helpers/storage.ts";

const app = createTestApp();

const recipesOf = (spaceId: string) => `/spaces/${spaceId}/recipes`;

/**
 * Famille : Olga OWNER, Lea, Paul et Nora MEMBER. Colloc : Lea OWNER, Paul MEMBER.
 * Lea a une recette de son espace perso partagee dans Famille et Colloc.
 */
async function world() {
  const [olga, lea, paul, nora] = await Promise.all(Array.from({ length: 4 }, () => createUser()));
  if (!olga || !lea || !paul || !nora) throw new Error("users");
  const famille = await createSpace(olga.id, { name: "Famille" });
  for (const user of [lea, paul, nora]) await addMember(famille.id, user.id);
  const colloc = await createSpace(lea.id, { name: "Colloc" });
  await addMember(colloc.id, paul.id);
  const [asOlga, asLea, asPaul, asNora] = await Promise.all([
    loginAs(olga, app),
    loginAs(lea, app),
    loginAs(paul, app),
    loginAs(nora, app),
  ]);
  const recipe = await createRecipe(asLea, lea.personalSpaceId);
  const shared = await asLea.put(`${recipesOf(lea.personalSpaceId)}/${recipe.id}/shares`, {
    spaceIds: [famille.id, colloc.id],
  });
  if (shared.status !== 200) throw new Error(JSON.stringify(shared.body));
  const path = `${recipesOf(famille.id)}/${recipe.id}`;
  const collocPath = `${recipesOf(colloc.id)}/${recipe.id}`;
  return {
    olga,
    lea,
    paul,
    nora,
    famille,
    colloc,
    asOlga,
    asLea,
    asPaul,
    asNora,
    recipe,
    path,
    collocPath,
  };
}

type World = Awaited<ReturnType<typeof world>>;

/** Lea laisse Paul modifier ses recettes dans Famille. */
async function grant(w: World) {
  await db.recipeEditGrant.create({
    data: { spaceId: w.famille.id, authorId: w.lea.id, editorId: w.paul.id },
  });
}

async function edit(client: Client, path: string, title = "Gratin de Paul", revision = 1) {
  return client.put(path, await recipeBody(client, { title, revision }));
}

const READ_ONLY = { edit: false, delete: false, share: false, removeFromSpace: false };

describe("droit d'edition (D235)", () => {
  it("sans droit, un membre ne modifie pas la recette partagee ; avec, il la modifie partout", async () => {
    const w = await world();
    expect((await w.asPaul.get(w.path)).body.can).toEqual(READ_ONLY);
    expect((await edit(w.asPaul, w.path)).body.error.code).toBe("SPACE_002");

    await grant(w);
    expect((await w.asPaul.get(w.path)).body.can).toEqual({ ...READ_ONLY, edit: true });
    expect((await edit(w.asPaul, w.path)).status).toBe(200);
    expect((await w.asLea.get(w.collocPath)).body.title).toBe("Gratin de Paul");
    const revision = await db.recipeRevision.findFirstOrThrow({
      where: { recipeId: w.recipe.id, number: 2 },
    });
    expect(revision).toMatchObject({ source: "EDIT", authorId: w.paul.id });
  });

  it("couvre aussi la restauration, les tags d'espace, l'import et la photo", async () => {
    const w = await world();
    await grant(w);
    const imported = await w.asPaul.put(
      w.path,
      await recipeBody(w.asPaul, { title: "Importee", revision: 1, imported: true })
    );
    expect(imported.status).toBe(200);
    expect((await w.asPaul.post(`${w.path}/revisions/1/restore`, { revision: 2 })).status).toBe(
      200
    );
    const tag = await w.asPaul.post(`${recipesOf(w.famille.id)}/tags`, { name: "Rapide" });
    const tagged = await w.asPaul.put(`${w.path}/space-tags`, { tagIds: [tag.body.id] });
    expect(tagged.status).toBe(200);
    const photo = await w.asPaul.put(`${w.path}/photo`, { uploadId: await upload(w.asPaul) });
    expect(photo.status).toBe(200);
    expect((await w.asPaul.delete(`${w.path}/photo`)).status).toBe(200);
  });

  it("une recette nee dans l'espace commun est couverte ; une recette d'un autre auteur, non", async () => {
    const w = await world();
    await grant(w);
    const ofLea = await createRecipe(w.asLea, w.famille.id);
    const ofNora = await createRecipe(w.asNora, w.famille.id);
    expect((await edit(w.asPaul, `${recipesOf(w.famille.id)}/${ofLea.id}`)).status).toBe(200);
    const refused = await edit(w.asPaul, `${recipesOf(w.famille.id)}/${ofNora.id}`);
    expect(refused.body.error.code).toBe("SPACE_002");
  });

  it("ne vaut que depuis l'espace ou il est donne", async () => {
    const w = await world();
    await grant(w);
    expect((await w.asPaul.get(w.collocPath)).body.can).toEqual(READ_ONLY);
    expect((await edit(w.asPaul, w.collocPath)).body.error.code).toBe("SPACE_002");
  });

  it("n'est ni reciproque ni etendu aux autres membres", async () => {
    const w = await world();
    await grant(w);
    expect((await edit(w.asNora, w.path)).body.error.code).toBe("SPACE_002");
    const ofPaul = await createRecipe(w.asPaul, w.famille.id);
    const refused = await edit(w.asLea, `${recipesOf(w.famille.id)}/${ofPaul.id}`);
    expect(refused.body.error.code).toBe("SPACE_002");
  });

  it("ne permet ni de supprimer, ni de partager, ni de retirer de l'espace, ni de trancher", async () => {
    const w = await world();
    await grant(w);
    expect((await w.asPaul.delete(w.path)).body.error.code).toBe("SPACE_002");
    expect((await w.asPaul.delete(`${w.path}/share`)).body.error.code).toBe("SPACE_002");
    const shares = await w.asPaul.put(`${w.path}/shares`, { spaceIds: [] });
    expect(shares.body.error.code).toBe("SPACE_002");
    const suggestion = await w.asNora.post(
      `${w.path}/suggestions`,
      await recipeBody(w.asNora, { title: "Gratin de Nora", revision: 1 })
    );
    expect(suggestion.status).toBe(201);
    const suggestionPath = `${w.path}/suggestions/${suggestion.body.id as string}`;
    const accepted = await w.asPaul.post(`${suggestionPath}/accept`, { revision: 1 });
    expect(accepted.body.error.code).toBe("SPACE_002");
    const rejected = await w.asPaul.post(`${suggestionPath}/reject`, {});
    expect(rejected.body.error.code).toBe("SPACE_002");
  });

  it("une recette masquee par la moderation reste invisible", async () => {
    const w = await world();
    await grant(w);
    await db.recipe.update({
      where: { id: w.recipe.id },
      data: { hiddenAt: new Date(), hiddenReason: "Motif" },
    });
    expect((await w.asPaul.get(w.path)).body.error.code).toBe("RECIPE_001");
    expect((await edit(w.asPaul, w.path)).body.error.code).toBe("RECIPE_001");
  });

  it("s'arrete des que la recette n'est plus visible ici", async () => {
    const w = await world();
    await grant(w);
    await w.asLea.delete(`${w.path}/share`);
    expect((await edit(w.asPaul, w.path)).body.error.code).toBe("RECIPE_001");
  });

  it("s'arrete si l'auteur n'est plus membre de l'espace commun", async () => {
    const w = await world();
    await grant(w);
    await db.membership.updateMany({
      where: { spaceId: w.famille.id, userId: w.lea.id },
      data: { leftAt: new Date() },
    });
    // La recette reste partagee ici tant qu'on ne la retire pas.
    expect((await w.asPaul.get(w.path)).body.can).toEqual(READ_ONLY);
    expect((await edit(w.asPaul, w.path)).body.error.code).toBe("SPACE_002");
  });

  it("ne depasse pas celui de l'auteur : parti de l'espace d'origine, les moderateurs reprennent (D18)", async () => {
    const w = await world();
    await grant(w);
    const origin = await createSpace(w.nora.id, { name: "Origine" });
    await addMember(origin.id, w.lea.id);
    const recipe = await createRecipe(w.asLea, origin.id);
    await w.asLea.put(`${recipesOf(origin.id)}/${recipe.id}/shares`, { spaceIds: [w.famille.id] });
    const path = `${recipesOf(w.famille.id)}/${recipe.id}`;
    expect((await w.asPaul.get(path)).body.can.edit).toBe(true);
    await db.membership.updateMany({
      where: { spaceId: origin.id, userId: w.lea.id },
      data: { leftAt: new Date() },
    });
    expect((await w.asPaul.get(path)).body.can.edit).toBe(false);
    expect((await edit(w.asPaul, path)).body.error.code).toBe("SPACE_002");
  });

  it("enregistrer apres un retrait est refuse", async () => {
    const w = await world();
    await grant(w);
    expect((await edit(w.asPaul, w.path)).status).toBe(200);
    await db.recipeEditGrant.deleteMany({ where: { spaceId: w.famille.id } });
    expect((await edit(w.asPaul, w.path, "Encore", 2)).body.error.code).toBe("SPACE_002");
  });

  it("un moderateur de l'espace de partage qui recoit le droit garde aussi le sien", async () => {
    const w = await world();
    await db.recipeEditGrant.create({
      data: { spaceId: w.famille.id, authorId: w.lea.id, editorId: w.olga.id },
    });
    expect((await w.asOlga.get(w.path)).body.can).toEqual({
      ...READ_ONLY,
      edit: true,
      removeFromSpace: true,
    });
  });

  it("permet de marquer comme vu l'original d'une adaptation", async () => {
    const w = await world();
    const original = await createRecipe(w.asNora, w.famille.id);
    const adapted = await w.asLea.post(`${recipesOf(w.famille.id)}/${original.id}/adapt`, {
      targetSpaceId: w.famille.id,
    });
    const path = `${recipesOf(w.famille.id)}/${adapted.body.id as string}/compare`;
    expect((await w.asPaul.get(path)).body.canMarkSeen).toBe(false);
    await grant(w);
    expect((await w.asPaul.get(path)).body.canMarkSeen).toBe(true);
    expect((await w.asPaul.post(`${path}/seen`, {})).status).toBe(204);
  });
});
