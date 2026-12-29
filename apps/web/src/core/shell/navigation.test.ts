import { describe, expect, it } from "vitest";

import { buildPersonalSpace, buildMe, buildSpaceDetail } from "../../test/fixtures.ts";
import { WEB_MODULES } from "../../modules/index.ts";
import { buildNavigation } from "./navigation.ts";

describe("buildNavigation", () => {
  const fake = (code: string) => ({
    code,
    nav: () => [{ id: code, label: code, icon: "puzzle" as const, path: code }],
    Routes: WEB_MODULES[0]!.Routes,
  });
  const active = (codes: string[]) => codes.map((code, sortOrder) => ({ code, sortOrder }));
  const ids = (items: { id: string }[]) => items.map((item) => item.id);

  it("espace perso (D95, D207, D240) : Accueil et Mes recettes en onglets, Reglages en page de l'espace", () => {
    const space = buildPersonalSpace(buildMe());
    const nav = buildNavigation(space, WEB_MODULES);
    expect(ids(nav.items)).toEqual(["home", "recipes", "settings"]);
    expect(ids(nav.tabs)).toEqual(["home", "recipes"]);
    expect(nav.more).toEqual([]);
    expect(ids(nav.pages)).toEqual(["settings"]);
    const recipes = nav.items.find((i) => i.id === "recipes");
    expect(recipes?.label).toBe("Mes recettes");
    expect(recipes?.to).toBe(`/s/${space.id}/recipes`);
  });

  it("groupe : modules actifs dans l'ordre, puis Membres, Activite et Reglages hors des onglets ; modules sans code web ignores", () => {
    const space = buildSpaceDetail({ modules: active(["inconnu", "recipes"]) });
    const nav = buildNavigation(space, WEB_MODULES);
    expect(ids(nav.items)).toEqual(["recipes", "members", "activity", "settings"]);
    expect(ids(nav.tabs)).toEqual(["recipes"]);
    expect(nav.more).toEqual([]);
    expect(ids(nav.pages)).toEqual(["members", "activity", "settings"]);
  });

  it("groupe avec l'accueil (D236) : Accueil suit son rang comme un module", () => {
    const space = buildSpaceDetail({ modules: active(["recipes", "home"]) });
    const nav = buildNavigation(space, WEB_MODULES);
    expect(ids(nav.items)).toEqual(["recipes", "home", "members", "activity", "settings"]);
    const home = nav.items.find((i) => i.id === "home");
    expect(home).toMatchObject({ label: "Accueil", icon: "home", to: `/s/${space.id}/home` });
  });

  it("5 modules tiennent dans la barre, sans Plus (D240)", () => {
    const codes = ["m1", "m2", "m3", "m4", "m5"];
    const nav = buildNavigation(buildSpaceDetail({ modules: active(codes) }), codes.map(fake));
    expect(ids(nav.tabs)).toEqual(codes);
    expect(nav.more).toEqual([]);
  });

  it("a partir de 6 modules, 4 onglets et le reste dans Plus, modules seulement (D240)", () => {
    const codes = ["m1", "m2", "m3", "m4", "m5", "m6"];
    const nav = buildNavigation(buildSpaceDetail({ modules: active(codes) }), codes.map(fake));
    expect(ids(nav.tabs)).toEqual(["m1", "m2", "m3", "m4"]);
    expect(ids(nav.more)).toEqual(["m5", "m6"]);
    expect(ids(nav.pages)).toEqual(["members", "activity", "settings"]);
  });

  it("espace perso : l'accueil compte parmi les 5 onglets (D240)", () => {
    const codes = ["m1", "m2", "m3", "m4"];
    const space = { ...buildPersonalSpace(buildMe()), modules: active(codes) };
    const nav = buildNavigation(space, codes.map(fake));
    expect(ids(nav.tabs)).toEqual(["home", ...codes]);
    expect(nav.more).toEqual([]);
  });
});
