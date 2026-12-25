import {
  refusedWith,
  useDeleteDoses,
  useEditConflict,
  useEditDose,
  useHistory,
  useIsOffline,
  useRecordingDose,
  type EditConflict,
} from "@capshug/client";
import { doseVerb, limits, type Dose, type Medicine } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useIntegrations } from "../../integrations/provider.ts";
import {
  Button,
  Choice,
  DateField,
  EmptyState,
  ErrorState,
  ActionScreen,
  Loading,
  NotLoaded,
  MainAction,
  OfflineNote,
  Text,
  NumberField,
  TimeField,
  useFreshAnswer,
  useLanguage,
  useNow,
  useSaveForm,
} from "../../ui/index.ts";
import { readNumber, writeNumber } from "../../ui/numbers.ts";
import { loadProblem, problemMessage } from "../history/problems.ts";
import { doseLabel } from "../medicines/wording.ts";
import { useNamedMedicines, useOtherPerson } from "../people/people.ts";
import { useAskToDelete } from "./ask-to-delete.ts";
import { doseEdit, draftOf, statusChoices, takenAtOf } from "./dose-edit.ts";
import { DoseHeading } from "./dose-heading.tsx";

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
  const router = useRouter();
  const history = useFreshAnswer(useHistory(date));
  const medicines = useNamedMedicines();
  const conflict = useEditConflict((error) => refusedWith(error, "dose_changed"));
  const [closing, setClosing] = useState(false);
  const close = () => {
    setClosing(true);
    router.back();
  };
  if (closing || !history.data || !medicines.data) {
    return (
      <NotLoaded
        loads={[history, medicines]}
        waiting={closing}
        label={t("editDose.title")}
        notSaved={t("history.notSaved")}
        problem={(error) => loadProblem(t, error)}
      />
    );
  }
  const dose = history.data.doses.find(({ id }) => id === doseId);
  const medicine = medicines.data.find(({ id }) => id === dose?.medicineId);
  if (!dose || !medicine) {
    return (
      <ErrorState
        title={t("history.doseGone")}
        action={{ label: t("app.close"), onPress: () => router.back() }}
      />
    );
  }
  return (
    <EditDoseForm
      key={conflict.formKey(dose.version)}
      dose={dose}
      medicine={medicine}
      conflict={conflict}
      onDone={close}
    />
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
  const offline = useIsOffline();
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
  const typed = readNumber(draft.amount, locale);
  const badAmount = taken && (typed === null || typed <= 0 || typed > limits.amount);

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
      {offline ? <OfflineNote>{t("history.offline")}</OfflineNote> : null}
      <DoseHeading dose={dose} medicine={medicine} />
      {choices.length > 0 ? (
        <Choice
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
            error={
              form.failedSaves > 0 && badAmount
                ? t("schedule.invalidDose", { max: limits.amount })
                : undefined
            }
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
