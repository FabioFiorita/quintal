import {
  refusedWith,
  useDeleteDoses,
  useEditConflict,
  useEditDose,
  useIsOffline,
  useRecordingDose,
  type EditConflict,
} from "@capshug/client";
import { doseVerb, type Dose, type Medicine } from "@capshug/contracts";
import { useState } from "react";
import { useIntegrations } from "../../integrations/provider.ts";
import {
  Button,
  Segments,
  DateField,
  EmptyState,
  ActionScreen,
  Loading,
  MainAction,
  OfflineNote,
  Text,
  NumberField,
  TimeField,
  useLanguage,
  useNow,
  useSaveForm,
} from "../../ui/index.ts";
import { writeDay } from "../../ui/dates.ts";
import { writeNumber } from "../../ui/numbers.ts";
import { problemMessage } from "../history/problems.ts";
import { WithRecord } from "../history/with-record.tsx";
import { invalidDose } from "../medicine-form/problems.ts";
import { readDose } from "../medicines/amounts.ts";
import { doseLabel } from "../medicines/wording.ts";
import { useOtherPerson } from "../people/people.ts";
import { DoseHeading } from "../today/dose-heading.tsx";
import { useAskToDelete } from "./ask-to-delete.ts";
import { doseEdit, draftOf, statusChoices, takenAtOf } from "./dose-edit.ts";

export function EditDoseScreen({ date, doseId }: { date: string; doseId: string }) {
  const { t } = useLanguage();
  const recording = useRecordingDose(doseId);
  const offline = useIsOffline();
  if (recording) {
    return offline ? (
      <EmptyState title={t("history.offline")} />
    ) : (
      <Loading label={t("editDose.title")} />
    );
  }
  return <RecordedDose date={date} doseId={doseId} />;
}

function RecordedDose({ date, doseId }: { date: string; doseId: string }) {
  const { t } = useLanguage();
  const conflict = useEditConflict((error) => refusedWith(error, "dose_changed"));
  return (
    <WithRecord
      date={date}
      find={({ doses }) => doses.find(({ id }) => id === doseId)}
      title={t("editDose.title")}
      gone={t("history.doseGone")}
    >
      {({ record, medicine, close }) => (
        <EditDoseForm
          key={conflict.formKey(record.version)}
          dose={record}
          medicine={medicine}
          conflict={conflict}
          onDone={close}
        />
      )}
    </WithRecord>
  );
}

function EditDoseForm({
  dose: opened,
  medicine,
  conflict,
  onDone,
}: {
  dose: Dose;
  medicine: Medicine;
  conflict: EditConflict;
  onDone: () => void;
}) {
  const { t, locale } = useLanguage();
  const { haptics } = useIntegrations();
  const now = useNow();
  const edit = useEditDose();
  const removal = useDeleteDoses();
  const [dose] = useState(opened);
  const [draft, setDraft] = useState(() => ({
    ...draftOf(dose),
    amount: writeNumber(dose.amount, locale),
  }));
  const [afterNow, setAfterNow] = useState(false);
  const form = useSaveForm({ conflict, problemText: (error) => problemMessage(t, error) });
  const choices = statusChoices(dose, now);
  const other = useOtherPerson(medicine.personId);
  const askToDelete = useAskToDelete(dose, medicine);
  const taken = draft.status === "taken";
  const typed = readDose(draft.amount, locale);
  const badAmount = taken && typed === null;

  function save() {
    const edited = { ...draft, amount: typed ?? dose.amount };
    const takenAt = takenAtOf(dose, edited);
    const tooLate = takenAt !== null && Date.parse(takenAt) > Date.parse(now);
    setAfterNow(tooLate);
    if (tooLate || badAmount) return form.invalid();
    const change = doseEdit(dose, edited);
    if (change === null) {
      onDone();
      return;
    }
    form.save(edit, { doseId: dose.id, edit: change }, () => {
      haptics.tap("success");
      onDone();
    });
  }

  function remove() {
    form.save(removal, { doses: [{ id: dose.id, version: dose.version }] }, () => {
      haptics.tap("tick");
      onDone();
    });
  }

  return (
    <ActionScreen failedSaves={form.failedSaves}>
      {conflict.changedElsewhere ? <Text variant="error">{t("today.doseChanged")}</Text> : null}
      <OfflineNote>{t("history.offline")}</OfflineNote>
      <DoseHeading
        dose={dose}
        medicine={medicine}
        person={other && t("people.for", { name: other.label })}
        due={(time) =>
          dose.source === "schedule"
            ? t("editDose.dueOn", { day: writeDay(dose.localDue.slice(0, 10), locale), time })
            : null
        }
      />
      {choices.length > 0 ? (
        <Segments
          label={t("editDose.status")}
          options={choices.map((value) => ({
            value,
            label: t(`editDose.status.${value}`, { context: doseVerb(medicine.form) }),
          }))}
          value={draft.status}
          onChange={(status) => {
            haptics.tap("select");
            setDraft({ ...draft, status });
          }}
        />
      ) : null}
      {taken ? (
        <>
          <DateField
            label={t("editDose.takenOn", { context: doseVerb(medicine.form) })}
            value={draft.date}
            onChange={(date) => setDraft({ ...draft, date })}
          />
          <TimeField
            label={
              other
                ? t("tookIt.whenFor", { person: other.label, context: doseVerb(medicine.form) })
                : t("tookIt.when", { context: doseVerb(medicine.form) })
            }
            value={draft.time}
            onChange={(time) => setDraft({ ...draft, time })}
            error={afterNow ? t("tookIt.afterNow") : undefined}
          />
          <NumberField
            label={doseLabel(t, medicine.unit)}
            value={draft.amount}
            onChange={(amount) => setDraft({ ...draft, amount })}
            error={form.failedSaves > 0 && badAmount ? invalidDose(t, locale) : undefined}
          />
        </>
      ) : null}
      <MainAction
        label={t("editDose.save")}
        disabled={removal.isPending}
        loading={edit.isPending}
        problem={form.problem}
        onPress={save}
      />
      <Button
        kind="danger"
        label={t("editDose.delete")}
        disabled={edit.isPending}
        loading={removal.isPending}
        onPress={() => askToDelete(remove)}
      />
    </ActionScreen>
  );
}
