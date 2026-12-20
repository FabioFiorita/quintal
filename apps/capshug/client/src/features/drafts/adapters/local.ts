import {
  draftMedicinesSchema,
  medicineDraftsSchema,
  type DraftMedicines,
} from "@capshug/contracts";
import { matchCatalog } from "@capshug/server/domain";
import type { LocalSession } from "../../medicines/adapters/local.ts";
import { checked, parse } from "../../medicines/adapters/local-validation.ts";

export function localDrafts({ begin, catalog, drafts }: LocalSession) {
  return {
    async draftMedicines(input: DraftMedicines) {
      await begin("draftMedicines", "paid");
      const source = parse(draftMedicinesSchema, input);
      const { drafts: read } = drafts.draft();
      return checked(medicineDraftsSchema, {
        drafts: await matchCatalog(catalog.catalog, read, source.region),
      });
    },
  };
}
