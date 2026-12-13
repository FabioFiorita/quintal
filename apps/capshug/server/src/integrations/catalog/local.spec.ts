import { expect, test } from "vitest";
import { createLocalCatalog, losartanaInCatalog } from "./local.pure.ts";
import { testMedicineCatalog, testUsCatalog, usEntries } from "./testing.ts";

testMedicineCatalog("local catalog", async (entries) => createLocalCatalog(entries).catalog);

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
testUsCatalog("US names in memory", async () => createLocalCatalog(usEntries).catalog);
