import { expect, test } from "vitest";
import { catalogKey, readableName, suggestedStart } from "./catalog.pure.ts";

test("writes Anvisa's capitalized names the way a box reads", () => {
  expect(readableName("DIPIRONA SÓDICA")).toBe("Dipirona Sódica");
  expect(readableName("LOSARTANA POTÁSSICA + HIDROCLOROTIAZIDA")).toBe(
    "Losartana Potássica + Hidroclorotiazida",
  );
  expect(readableName("VITAMINA B12")).toBe("Vitamina B12");
  expect(readableName("VICK PYRENA GRIP – 7")).toBe("Vick Pyrena Grip – 7");
  expect(readableName("SAL DE FRUTA ENO")).toBe("Sal de Fruta Eno");
  expect(readableName("VITAMINA A E D")).toBe("Vitamina A e D");
  expect(readableName("VITAMINA E")).toBe("Vitamina E");
  expect(readableName("CLORIDRATO DE DI-HIDRATADO")).toBe("Cloridrato de Di-hidratado");
});

test("keeps a name that already has its own capitals", () => {
  expect(readableName("Losartana Potássica")).toBe("Losartana Potássica");
  expect(readableName("eno")).toBe("eno");
});

test("compares names without case, accents or extra spaces", () => {
  expect(catalogKey("  LOSARTANA   Potássica ")).toBe("losartana potassica");
  expect(catalogKey("Dipirona\tSódica")).toBe("dipirona sodica");
});

test("searches the catalog only from two letters on", () => {
  expect(suggestedStart("")).toBeNull();
  expect(suggestedStart("  d  ")).toBeNull();
  expect(suggestedStart("é")).toBeNull();
  expect(suggestedStart("Dí")).toBe("di");
  expect(suggestedStart("  LOSARTANA   Potás ")).toBe("losartana potas");
});
