// Planning : textes du rapport de generation qui nomment un tag ou les idees de repas [D237].
import { describe, expect, it } from "vitest";

import { reasonText, warningText } from "./format.ts";

describe("sujets du rapport (D237)", () => {
  it("un minimum non atteint nomme les idees de repas", () => {
    expect(
      warningText({
        code: "MIN_NOT_MET",
        subject: { kind: "IDEAS" },
        required: 2,
        actual: 1,
        from: "2026-11-09",
        to: "2026-11-15",
      })
    ).toBe("« Idées de repas » : 1 fois au lieu de 2 au moins, semaine du 9 novembre.");
  });

  it("un maximum atteint nomme un tag et les idees", () => {
    expect(
      reasonText({
        code: "FREQUENCY_MAX",
        subjects: [
          { kind: "TAG", id: "00000000-0000-4000-8000-0000000000a1", name: "Poisson" },
          { kind: "IDEAS" },
        ],
      })
    ).toBe(
      "« Poisson », « Idées de repas » a déjà atteint son maximum et les autres recettes sont écartées."
    );
  });
});
