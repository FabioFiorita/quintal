import {
  achievementsSchema,
  personQuerySchema,
  reportPdfQuerySchema,
  reportQuerySchema,
  reportSchema,
  rhythmSchema,
  rhythmChapterSchema,
  rhythmProfileSchema,
  rhythmMonthSchema,
  type ChapterMilestone,
  type ReportPdfQuery,
  type ReportQuery,
} from "@capshug/contracts";
import {
  readAchievements,
  readReport,
  readReportPdf,
  readMonth,
  readProfile,
  readRhythm,
  summarizeMonth,
  writeChapter,
  writeMonth,
} from "@capshug/server/domain";
import { stopIfAborted } from "@quintal/api/client/local";
import { translator } from "@capshug/i18n";
import type { LocalSession } from "../../medicines/adapters/local.ts";
import { localAccountId } from "../../medicines/adapters/local-tables.ts";
import { checked, parse } from "../../medicines/adapters/local-validation.ts";

export function localReports({
  achievementsContext,
  begin,
  context,
  db,
  language,
  now,
  requirePaidReport,
  rhythmContext,
  writeFacts,
  refusing,
}: LocalSession) {
  return {
    async report(query: ReportQuery, signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("report");
      const parsed = parse(reportQuerySchema, query);
      return checked(reportSchema, await refusing(() => readReport(context, parsed)));
    },
    async reportPdf(query: ReportPdfQuery, signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("reportPdf");
      requirePaidReport();
      const parsed = parse(reportPdfQuerySchema, query);
      const pdf = await refusing(() =>
        readReportPdf(context, parsed, (key, values) => translator(parsed.language)(key, values)),
      );
      return pdf.bytes;
    },
    async achievements(signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("achievements");
      return checked(achievementsSchema, await readAchievements(achievementsContext));
    },
    async rhythm(signal?: AbortSignal, personId?: string) {
      stopIfAborted(signal);
      await begin("rhythm");
      const query = parse(personQuerySchema, { personId });
      return checked(rhythmSchema, await refusing(() => readRhythm(context, query.personId)));
    },
    async rhythmProfile(signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("rhythmProfile");
      return checked(rhythmProfileSchema, await readProfile(rhythmContext, language()));
    },
    async writeChapter(milestone: ChapterMilestone) {
      await begin("writeChapter");
      return checked(
        rhythmChapterSchema,
        await refusing(() => writeChapter(rhythmContext, milestone, language(), writeFacts)),
      );
    },
    async rhythmMonth(month: string, signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("rhythmMonth");
      return checked(
        rhythmMonthSchema,
        await refusing(() => readMonth(rhythmContext, month, language())),
      );
    },
    async writeMonth(month: string) {
      await begin("writeMonth");
      return checked(
        rhythmMonthSchema,
        await refusing(() => writeMonth(rhythmContext, month, language(), writeFacts)),
      );
    },
    async summarizeMonth(month: string) {
      const person = await context.store.selfPerson(localAccountId);
      if (!person) return null;
      const summary = await summarizeMonth(
        context,
        month,
        person,
        await db.achievementStore.earned(localAccountId),
      );
      if (summary !== null) await db.rhythmStore.keepMonth(localAccountId, summary, now());
      return summary;
    },
  };
}
