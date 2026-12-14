import type { CatalogEntry } from "@capshug/server/domain";
import { beforeEach, describe, expect, test } from "vitest";
import type { CapshugClient } from "../../../client.ts";

import { rejectsWith } from "./rejects-with.ts";

const dipirona = {
  name: "DIPIRONA SÓDICA",
  activeIngredient: "dipirona monoidratada",
  catalogCode: "105730313",
};

export const catalogForSuite: readonly CatalogEntry[] = [
  {
    name: "Tylenol (Oral Pill)",
    activeIngredient: "acetaminophen",
    catalogCode: "rxterms:1187315",
  },
  { ...dipirona, catalogCode: "183260015" },
  dipirona,
  { name: "NOVALGINA", activeIngredient: "dipirona monoidratada", catalogCode: "183260007" },
  { name: "OMEPRAZOL", activeIngredient: "omeprazol", catalogCode: "105730284" },
  { name: "Losartana Potássica", activeIngredient: "losartana", catalogCode: "105830828" },
  {
    name: "CLORIDRATO DE METFORMINA",
    activeIngredient: "cloridrato de metformina",
    catalogCode: "105830421",
  },
  {
    name: "CLORIDRATO DE SERTRALINA",
    activeIngredient: "cloridrato de sertralina",
    catalogCode: "105730471",
  },
];

export function testCapshugCatalog(
  name: string,
  freshClient: (entries: readonly CatalogEntry[]) => Promise<CapshugClient>,
) {
  describe(name, () => {
    let client: CapshugClient;

    beforeEach(async () => {
      client = await freshClient(catalogForSuite);
    });

    test("ADD-12: searches only the requested country", async () => {
      expect((await client.catalogMedicines("tyle", undefined, "US")).medicines).toMatchObject([
        { catalogCode: "rxterms:1187315" },
      ]);
      expect((await client.catalogMedicines("tyle", undefined, "BR")).medicines).toEqual([]);
      for (const region of ["CA", "AU", "NZ"])
        expect((await client.catalogMedicines("dipi", undefined, region)).medicines).toEqual([]);
      await rejectsWith(client.catalogMedicines("tyle", undefined, "USA"), 400, "invalid_input");
    });

    test("ADD-12: suggests catalog names as they are typed, once per name, written as on a box", async () => {
      const dipironaSuggested = {
        name: "Dipirona Sódica",
        activeIngredient: "dipirona monoidratada",
        catalogCode: dipirona.catalogCode,
      };
      expect(await client.catalogMedicines("dipi")).toEqual({ medicines: [dipironaSuggested] });
      expect(await client.catalogMedicines("  DIPÍRONA   s")).toEqual({
        medicines: [dipironaSuggested],
      });
      expect(await client.catalogMedicines("Lo")).toEqual({
        medicines: [
          { name: "Losartana Potássica", activeIngredient: "losartana", catalogCode: "105830828" },
        ],
      });
    });

    test("ADD-12: suggests names before signing in, as the first run asks before the account", async () => {
      await client.signOut();
      expect(await client.catalogMedicines("Lo")).toEqual({
        medicines: [
          { name: "Losartana Potássica", activeIngredient: "losartana", catalogCode: "105830828" },
        ],
      });
    });

    test("ADD-12: suggests a generic listed by its salt from the start of the medicine's name", async () => {
      expect(await client.catalogMedicines("metf")).toEqual({
        medicines: [
          {
            name: "Cloridrato de Metformina",
            activeIngredient: "cloridrato de metformina",
            catalogCode: "105830421",
          },
        ],
      });
      expect((await client.catalogMedicines("SERTRAL")).medicines.map(({ name }) => name)).toEqual([
        "Cloridrato de Sertralina",
      ]);
      expect(await client.catalogMedicines('"metf*" OR (sertral) -')).toEqual({ medicines: [] });
    });

    test("ADD-12: suggests nothing for one letter or a name the catalog doesn't know", async () => {
      expect(await client.catalogMedicines("o")).toEqual({ medicines: [] });
      expect(await client.catalogMedicines("")).toEqual({ medicines: [] });
      expect(await client.catalogMedicines("Chá de camomila")).toEqual({ medicines: [] });
    });

    test("refuses a search longer than any medicine name", async () => {
      await rejectsWith(client.catalogMedicines("a".repeat(121)), 400, "invalid_input");
    });
  });
}
