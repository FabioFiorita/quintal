import { expect, test } from "vitest";
import { createLocalCatalog, losartanaInCatalog } from "./local.pure.ts";
import { testMedicineCatalog } from "./testing.ts";

testMedicineCatalog("local catalog", () => ({
  catalog: createLocalCatalog().catalog,
  registered: losartanaInCatalog.catalogCode,
}));

test("matches a name with its strength, whatever its case and accents", async () => {
  const { catalog } = createLocalCatalog();
  const losartana = { activeIngredient: "losartana", catalogCode: losartanaInCatalog.catalogCode };
  expect(await catalog.match("Losartana Potássica 50 mg")).toEqual(losartana);
  expect(await catalog.match("  LOSARTANA   potassica ")).toEqual(losartana);
  expect(await catalog.match("Losartanas 50 mg")).toBeNull();
});

test("answers nothing while the catalog is unreachable", async () => {
  const local = createLocalCatalog();
  local.unreachable = true;
  expect(await local.catalog.match("Losartana Potássica 50 mg")).toBeNull();
  expect(await local.catalog.leaflet(losartanaInCatalog.catalogCode)).toBeNull();
});

test("knows medicines added to it until reset", async () => {
  const local = createLocalCatalog();
  local.add({ name: "Metformina", activeIngredient: "metformina", catalogCode: "100430611" });
  expect(await local.catalog.match("Metformina 850 mg")).toEqual({
    activeIngredient: "metformina",
    catalogCode: "100430611",
  });
  local.reset();
  expect(await local.catalog.match("Metformina 850 mg")).toBeNull();
});
