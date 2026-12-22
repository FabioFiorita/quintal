import {
  doseChangesSchema,
  doseVersionsSchema,
  editDoseSchema,
  historyQuerySchema,
  historySchema,
  snoozeDosesSchema,
  takeAsNeededSchema,
  takeDosesSchema,
  todayQuerySchema,
  todaySchema,
  widgetSnapshotSchema,
  type DoseVersions,
  type EditDose,
  type SnoozeDoses,
  type TakeAsNeeded,
  type TakeDoses,
} from "@capshug/contracts";
import {
  deleteDoses,
  editDose,
  readHistory,
  readToday,
  readUpcoming,
  readWidgetMedicines,
  localDateOf,
  skipDoses,
  snoozeDoses,
  takeAsNeeded,
  takeDoses,
  undoDoses,
} from "@capshug/server/domain";
import { stopIfAborted } from "@quintal/api/client/local";
import type { LocalSession } from "../../medicines/adapters/local.ts";
import { checked, parse } from "../../medicines/adapters/local-validation.ts";

export function localDoses({
  awarding,
  begin,
  canTrack,
  context,
  reminderStop,
  refusing,
}: LocalSession) {
  return {
    async day(date: string, signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("day");
      const query = parse(todayQuerySchema, { date });
      const today = await refusing(() => readToday(context, query.date));
      const stop = reminderStop();
      return checked(todaySchema, {
        ...today,
        remindersStopOn: stop && localDateOf(stop.at, today.timeZone ?? "UTC"),
        remindersStopAt: stop?.at ?? null,
        remindersStopReason: stop?.reason ?? null,
      });
    },
    async widgetSnapshot(signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("widgetSnapshot");
      return checked(widgetSnapshotSchema, {
        ...(await refusing(() => readUpcoming(context))),
        medicines: await refusing(() => readWidgetMedicines(context)),
        subscriptionRequired: !canTrack(),
      });
    },
    async takeDoses(input: TakeDoses) {
      await begin("takeDoses", "track");
      const { doses, takenAt } = parse(takeDosesSchema, input);
      return checked(
        doseChangesSchema,
        await refusing(async () => awarding(await takeDoses(context, doses, takenAt))),
      );
    },
    async skipDoses(input: DoseVersions) {
      await begin("skipDoses", "track");
      const { doses } = parse(doseVersionsSchema, input);
      return checked(doseChangesSchema, await refusing(() => skipDoses(context, doses)));
    },
    async undoDoses(input: DoseVersions) {
      await begin("undoDoses", "track");
      const { doses } = parse(doseVersionsSchema, input);
      return checked(doseChangesSchema, await refusing(() => undoDoses(context, doses)));
    },
    async snoozeDoses(input: SnoozeDoses) {
      await begin("snoozeDoses", "track");
      const { doses, minutes, snoozedAt } = parse(snoozeDosesSchema, input);
      return checked(
        doseChangesSchema,
        await refusing(() => snoozeDoses(context, doses, minutes, snoozedAt)),
      );
    },
    async takeAsNeeded(medicineId: string, input: TakeAsNeeded) {
      await begin("takeAsNeeded", "track");
      const dose = parse(takeAsNeededSchema, input);
      return checked(
        doseChangesSchema,
        await refusing(async () => awarding(await takeAsNeeded(context, medicineId, dose))),
      );
    },
    async history(date: string, signal?: AbortSignal, personId?: string) {
      stopIfAborted(signal);
      await begin("history");
      const query = parse(historyQuerySchema, { date, personId });
      return checked(
        historySchema,
        await refusing(() => readHistory(context, query.date, query.personId)),
      );
    },
    async editDose(doseId: string, input: EditDose) {
      await begin("editDose", "track");
      const edit = parse(editDoseSchema, input);
      return checked(
        doseChangesSchema,
        await refusing(async () => awarding(await editDose(context, doseId, edit))),
      );
    },
    async deleteDoses(input: DoseVersions) {
      await begin("deleteDoses", "track");
      const { doses } = parse(doseVersionsSchema, input);
      return checked(doseChangesSchema, await refusing(() => deleteDoses(context, doses)));
    },
  };
}
