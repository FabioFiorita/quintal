import {
  legacyImportPayloadSchema,
  legacyImportResultSchema,
  legacyImportStatusSchema,
  normalizeLegacyImport,
  type LegacyImportPayload,
} from "@capshug/contracts";
import {
  awardReachedBadges,
  importLegacy,
  legacyImportReceipt,
  unlockReachedChapters,
} from "@capshug/server/domain";
import { stopIfAborted } from "@quintal/api/client/local";
import type { LocalSession } from "../../medicines/adapters/local.ts";
import { checked, parse, refusing } from "../../medicines/adapters/local-answers.ts";

export function localImports({
  achievementsContext,
  begin,
  importsContext,
  rhythmContext,
}: LocalSession) {
  return {
    async legacyImportReceipt(signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("legacyImportReceipt");
      const { receipt } = checked(legacyImportStatusSchema, {
        receipt: await legacyImportReceipt(importsContext),
      });
      return receipt;
    },
    async importLegacyData(input: LegacyImportPayload) {
      await begin("importLegacyData");
      const plan = normalizeLegacyImport(parse(legacyImportPayloadSchema, input));
      const result = await refusing(() => importLegacy(importsContext, plan));
      if (!result.alreadyImported) {
        await awardReachedBadges(achievementsContext, true);
        await unlockReachedChapters(rhythmContext);
      }
      return checked(legacyImportResultSchema, result);
    },
  };
}
