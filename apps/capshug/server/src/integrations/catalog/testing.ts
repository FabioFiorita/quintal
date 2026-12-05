import { describe, expect, test } from "vitest";
import type { MedicineCatalog } from "./catalog.pure.ts";

export interface CatalogSetup {
  catalog: MedicineCatalog;
  registered: string;
}

export function testMedicineCatalog(name: string, setup: () => CatalogSetup) {
  describe(name, () => {
    test("links a registered medicine to its leaflet in Anvisa's public search", async () => {
      const { catalog, registered } = setup();
      const leaflet = await catalog.leaflet(registered);
      expect(leaflet?.leafletUrl).toBe(
        `https://consultas.anvisa.gov.br/#/bulario/q/?numeroRegistro=${registered}`,
      );
    });

    test("gives no link for a code that isn't an Anvisa registration it knows", async () => {
      const { catalog } = setup();
      expect(await catalog.leaflet("not-a-registration")).toBeNull();
      expect(await catalog.leaflet("")).toBeNull();
    });

    test("matches nothing for a medicine it doesn't know", async () => {
      const { catalog } = setup();
      expect(await catalog.match("Remédio Inventado 10 mg")).toBeNull();
    });
  });
}
