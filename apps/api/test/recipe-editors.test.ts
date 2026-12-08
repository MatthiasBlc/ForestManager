// Droit d'edition donne a une personne [D235] : dans un espace commun, l'auteur
// laisse un membre modifier ses recettes visibles ici. Verifie a chaque acces.
import { NOT_FOUND_UUID } from "@fm/test-utils";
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

const editorsOf = (w: World, userId = w.paul.id) => `${recipesOf(w.famille.id)}/editors/${userId}`;

const grants = (w: World) => db.recipeEditGrant.count({ where: { spaceId: w.famille.id } });

describe("donner et retirer le droit (E-MEMBRES)", () => {
  it("l'auteur le donne puis le retire ; chacun ne voit que ce qui le concerne", async () => {
    const w = await world();
    expect((await w.asLea.put(editorsOf(w), {})).status).toBe(204);
    expect((await edit(w.asPaul, w.path)).status).toBe(200);

    const path = `${recipesOf(w.famille.id)}/editors`;
    expect((await w.asLea.get(path)).body).toEqual({ granted: [w.paul.id], grantedBy: [] });
    expect((await w.asPaul.get(path)).body).toEqual({ granted: [], grantedBy: [w.lea.id] });
    expect((await w.asNora.get(path)).body).toEqual({ granted: [], grantedBy: [] });
    const elsewhere = await w.asLea.get(`${recipesOf(w.colloc.id)}/editors`);
    expect(elsewhere.body).toEqual({ granted: [], grantedBy: [] });

    expect((await w.asLea.delete(editorsOf(w))).status).toBe(204);
    expect((await w.asLea.get(path)).body.granted).toEqual([]);
    expect((await edit(w.asPaul, w.path, "Encore", 2)).body.error.code).toBe("SPACE_002");
  });

  it("donner et retirer deux fois ne change rien de plus", async () => {
    const w = await world();
    await w.asLea.put(editorsOf(w), {});
    expect((await w.asLea.put(editorsOf(w), {})).status).toBe(204);
    expect(await grants(w)).toBe(1);
    await w.asLea.delete(editorsOf(w));
    expect((await w.asLea.delete(editorsOf(w))).status).toBe(204);
    expect(await grants(w)).toBe(0);
  });

  it("refuse soi-meme, un non-membre et l'espace perso", async () => {
    const w = await world();
    const personal = `${recipesOf(w.lea.personalSpaceId)}/editors/${w.paul.id}`;
    const outsider = await createUser();
    const cases: [string, string][] = [
      [editorsOf(w, w.lea.id), "SPACE_019"],
      [editorsOf(w, outsider.id), "SPACE_007"],
      [editorsOf(w, NOT_FOUND_UUID), "SPACE_007"],
      [personal, "SPACE_003"],
    ];
    for (const [path, code] of cases) {
      expect((await w.asLea.put(path, {})).body.error.code).toBe(code);
      expect((await w.asLea.delete(path)).body.error.code).toBe(code);
    }
    expect(await grants(w)).toBe(0);
  });

  it("retirer le droit que je donne laisse celui que je recois", async () => {
    const w = await world();
    await w.asLea.put(editorsOf(w), {});
    await w.asPaul.put(editorsOf(w, w.lea.id), {});
    await w.asLea.delete(editorsOf(w));
    expect((await w.asLea.get(`${recipesOf(w.famille.id)}/editors`)).body).toEqual({
      granted: [],
      grantedBy: [w.paul.id],
    });
  });
});

describe("fin du droit", () => {
  it("le depart de la personne l'efface ; revenir ne le rend pas", async () => {
    const w = await world();
    await w.asLea.put(editorsOf(w), {});
    expect((await w.asPaul.post(`/spaces/${w.famille.id}/leave`, {})).status).toBeLessThan(300);
    expect(await grants(w)).toBe(0);
    await db.membership.updateMany({
      where: { spaceId: w.famille.id, userId: w.paul.id },
      data: { leftAt: null },
    });
    expect((await edit(w.asPaul, w.path)).body.error.code).toBe("SPACE_002");
  });

  it("l'exclusion de l'auteur l'efface, sans toucher au droit donne dans un autre espace", async () => {
    const w = await world();
    await w.asLea.put(editorsOf(w), {});
    await w.asLea.put(`${recipesOf(w.colloc.id)}/editors/${w.paul.id}`, {});
    const excluded = await w.asOlga.delete(`/spaces/${w.famille.id}/members/${w.lea.id}`);
    expect(excluded.status).toBeLessThan(300);
    expect(await grants(w)).toBe(0);
    expect((await edit(w.asPaul, w.collocPath)).status).toBe(200);
  });

  it("la suppression du compte de la personne l'efface", async () => {
    const w = await world();
    await w.asLea.put(editorsOf(w), {});
    const res = await w.asPaul.delete("/me", { password: w.paul.password });
    expect(res.status).toBeLessThan(300);
    expect(await grants(w)).toBe(0);
  });
});

describe("donner le droit en acceptant une suggestion (E-SUGGESTION)", () => {
  async function suggest(w: World, client = w.asPaul) {
    const res = await client.post(
      `${w.path}/suggestions`,
      await recipeBody(client, { title: "Gratin de Paul", revision: 1 })
    );
    if (res.status !== 201) throw new Error(JSON.stringify(res.body));
    return `${w.path}/suggestions/${res.body.id as string}`;
  }

  it("propose la case a l'auteur, et donne le droit si elle est cochee", async () => {
    const w = await world();
    const path = await suggest(w);
    expect((await w.asLea.get(path)).body.trustSpace).toEqual({
      id: w.famille.id,
      name: "Famille",
    });
    const accepted = await w.asLea.post(`${path}/accept`, { revision: 1, trustProposer: true });
    expect(accepted.status).toBe(200);
    expect((await edit(w.asPaul, w.path, "Encore", 2)).status).toBe(200);
  });

  it("depuis l'espace perso, le droit est donne dans l'espace de la suggestion", async () => {
    const w = await world();
    const path = (await suggest(w)).replace(w.famille.id, w.lea.personalSpaceId);
    expect((await w.asLea.get(path)).body.trustSpace.id).toBe(w.famille.id);
    await w.asLea.post(`${path}/accept`, { revision: 1, trustProposer: true });
    expect(await grants(w)).toBe(1);
  });

  it("sans la case, accepter ne donne rien", async () => {
    const w = await world();
    const path = await suggest(w);
    expect((await w.asLea.post(`${path}/accept`, { revision: 1 })).status).toBe(200);
    expect(await grants(w)).toBe(0);
  });

  it("une acceptation refusee (version depassee) ne donne pas le droit", async () => {
    const w = await world();
    const path = await suggest(w);
    await edit(w.asLea, `${recipesOf(w.lea.personalSpaceId)}/${w.recipe.id}`);
    const res = await w.asLea.post(`${path}/accept`, { revision: 1, trustProposer: true });
    expect(res.body.error.code).toBe("RECIPE_004");
    expect(await grants(w)).toBe(0);
  });

  it("pas de case pour le suggereur, ni s'il a deja le droit, ni s'il est parti", async () => {
    const w = await world();
    const path = await suggest(w);
    expect((await w.asPaul.get(path)).body.trustSpace).toBeNull();
    await grant(w);
    expect((await w.asLea.get(path)).body.trustSpace).toBeNull();
    await db.recipeEditGrant.deleteMany({ where: { spaceId: w.famille.id } });
    await db.membership.updateMany({
      where: { spaceId: w.famille.id, userId: w.paul.id },
      data: { leftAt: new Date() },
    });
    expect((await w.asLea.get(path)).body.trustSpace).toBeNull();
    const accepted = await w.asLea.post(`${path}/accept`, { revision: 1, trustProposer: true });
    expect(accepted.status).toBe(200);
    expect(await grants(w)).toBe(0);
  });

  it("un moderateur qui tranche pour un auteur parti ne donne rien", async () => {
    const w = await world();
    const recipe = await createRecipe(w.asLea, w.famille.id);
    const path = await suggest({ ...w, path: `${recipesOf(w.famille.id)}/${recipe.id}` });
    await db.membership.updateMany({
      where: { spaceId: w.famille.id, userId: w.lea.id },
      data: { leftAt: new Date() },
    });
    expect((await w.asOlga.get(path)).body).toMatchObject({
      can: { decide: true },
      trustSpace: null,
    });
    const accepted = await w.asOlga.post(`${path}/accept`, { revision: 1, trustProposer: true });
    expect(accepted.status).toBe(200);
    expect(await grants(w)).toBe(0);
  });
});

describe("prevenir (D235)", () => {
  const sent = (userId: string, type: string) =>
    db.notification.findMany({ where: { userId, type }, orderBy: { createdAt: "asc" } });
  const EDITED = "recipes.recipe.edited";

  it("l'auteur est prevenu d'une modification, une fois par recette tant que non lue", async () => {
    const w = await world();
    await grant(w);
    await edit(w.asPaul, w.path);
    expect(await sent(w.lea.id, EDITED)).toMatchObject([
      {
        category: "recipes.sharing",
        spaceId: w.famille.id,
        moduleCode: "recipes",
        actorId: w.paul.id,
        targetType: "recipe",
        targetId: w.recipe.id,
        data: { recipeId: w.recipe.id, title: "Gratin de Paul", photo: false },
        count: 1,
      },
    ]);
    await edit(w.asPaul, w.path, "Gratin v3", 2);
    const again = await sent(w.lea.id, EDITED);
    expect(again).toHaveLength(1);
    expect(again[0]).toMatchObject({ count: 2, data: { title: "Gratin v3" } });

    const other = await createRecipe(w.asLea, w.famille.id);
    await edit(w.asPaul, `${recipesOf(w.famille.id)}/${other.id}`);
    expect(await sent(w.lea.id, EDITED)).toHaveLength(2);
  });

  it("tags d'espace, restauration et import previennent aussi", async () => {
    const w = await world();
    await grant(w);
    const tag = await w.asPaul.post(`${recipesOf(w.famille.id)}/tags`, { name: "Rapide" });
    await w.asPaul.put(`${w.path}/space-tags`, { tagIds: [tag.body.id] });
    expect(await sent(w.lea.id, EDITED)).toMatchObject([{ count: 1 }]);
    await w.asPaul.put(
      w.path,
      await recipeBody(w.asPaul, { title: "Importee", revision: 1, imported: true })
    );
    expect(await sent(w.lea.id, EDITED)).toMatchObject([{ count: 2 }]);
    await w.asPaul.post(`${w.path}/revisions/1/restore`, { revision: 2 });
    expect(await sent(w.lea.id, EDITED)).toMatchObject([
      { count: 3, data: { title: "Gratin de pates" } },
    ]);
  });

  it("une photo changee ou retiree le dit", async () => {
    const w = await world();
    await grant(w);
    await w.asPaul.put(`${w.path}/photo`, { uploadId: await upload(w.asPaul) });
    expect(await sent(w.lea.id, EDITED)).toMatchObject([{ count: 1, data: { photo: true } }]);
    await w.asPaul.delete(`${w.path}/photo`);
    expect(await sent(w.lea.id, EDITED)).toMatchObject([{ count: 2, data: { photo: true } }]);
  });

  it("un moderateur qui modifie previent aussi ; l'auteur ne se previent pas", async () => {
    const w = await world();
    const recipe = await createRecipe(w.asLea, w.famille.id);
    const path = `${recipesOf(w.famille.id)}/${recipe.id}`;
    await edit(w.asLea, path);
    expect(await sent(w.lea.id, EDITED)).toEqual([]);
    await edit(w.asOlga, path, "Vu par Olga", 2);
    expect(await sent(w.lea.id, EDITED)).toMatchObject([{ actorId: w.olga.id }]);
  });

  it("pas d'avis pour une suggestion acceptee, ni a un auteur parti de l'espace", async () => {
    const w = await world();
    const recipe = await createRecipe(w.asLea, w.famille.id);
    const path = `${recipesOf(w.famille.id)}/${recipe.id}`;
    const suggestion = await w.asPaul.post(
      `${path}/suggestions`,
      await recipeBody(w.asPaul, { title: "Gratin de Paul", revision: 1 })
    );
    await w.asLea.post(`${path}/suggestions/${suggestion.body.id as string}/accept`, {
      revision: 1,
    });
    await db.membership.updateMany({
      where: { spaceId: w.famille.id, userId: w.lea.id },
      data: { leftAt: new Date() },
    });
    expect((await edit(w.asOlga, path, "Reprise", 2)).status).toBe(200);
    expect(await sent(w.lea.id, EDITED)).toEqual([]);
  });

  it("la personne apprend qu'elle peut modifier, pas le retrait", async () => {
    const w = await world();
    await w.asLea.put(editorsOf(w), {});
    await w.asLea.put(editorsOf(w), {});
    const granted = await sent(w.paul.id, "recipes.editors.granted");
    expect(granted).toMatchObject([
      { category: "recipes.sharing", spaceId: w.famille.id, actorId: w.lea.id, count: 1 },
    ]);
    await w.asLea.delete(editorsOf(w));
    expect(await db.notification.count({ where: { userId: w.paul.id } })).toBe(1);
    // Redonne avant lecture : la meme notification.
    await w.asLea.put(editorsOf(w), {});
    expect(await sent(w.paul.id, "recipes.editors.granted")).toHaveLength(1);
  });

  it("en acceptant une suggestion avec la case, la personne l'apprend aussi", async () => {
    const w = await world();
    const suggestion = await w.asPaul.post(
      `${w.path}/suggestions`,
      await recipeBody(w.asPaul, { title: "Gratin de Paul", revision: 1 })
    );
    await w.asLea.post(`${w.path}/suggestions/${suggestion.body.id as string}/accept`, {
      revision: 1,
      trustProposer: true,
    });
    expect(await sent(w.paul.id, "recipes.suggestion.accepted")).toHaveLength(1);
    expect(await sent(w.paul.id, "recipes.editors.granted")).toHaveLength(1);
  });
});
