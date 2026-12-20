import { createLocalCatalog } from "./local.pure.ts";
import { testMedicineCatalog, testUsCatalog, usEntries } from "./testing.ts";

testMedicineCatalog("local catalog", async (entries) => createLocalCatalog(entries).catalog);

testUsCatalog("US names in memory", async () => createLocalCatalog(usEntries).catalog);
