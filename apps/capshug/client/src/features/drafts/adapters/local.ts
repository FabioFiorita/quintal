import {
  draftMedicinesSchema,
  medicineDraftsSchema,
  type DraftMedicines,
} from "@capshug/contracts";
import { matchCatalog } from "@capshug/server/domain";
import type { LocalSession } from "../../medicines/adapters/local.ts";
import { checked, parse } from "../../medicines/adapters/local-answers.ts";

export function localDrafts({ begin, catalog, drafts }: LocalSession) {
  return {
    async draftMedicines(input: DraftMedicines) {
      await begin("draftMedicines", "change");
      const source = parse(draftMedicinesSchema, input);
      const read = drafts.draft(source);
      return checked(medicineDraftsSchema, {
        ...read,
        drafts: await matchCatalog(catalog.catalog, read.drafts, source.region),
      });
    },
  };
}
