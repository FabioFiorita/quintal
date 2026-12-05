import { anvisaCatalog } from "./anvisa.ts";
import { testMedicineCatalog } from "./testing.ts";

testMedicineCatalog("Anvisa's public search", () => ({
  catalog: anvisaCatalog(),
  registered: "105830828",
}));
