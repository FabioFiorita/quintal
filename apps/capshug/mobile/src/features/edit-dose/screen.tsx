import {
  CapshugApiError,
  useDeleteDoses,
  useEditConflict,
  useEditDose,
  useHistory,
  useIsOffline,
  useRecordingDose,
} from "@capshug/client";
import { deleteReopens, doseVerb, limits, type Dose, type Medicine } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, View } from "react-native";
import { readNumber, writeNumber } from "@quintal/ui/numbers";
import { useIntegrations } from "../../integrations/provider.ts";
import {
  Button,
  Choice,
  DateField,
  EmptyState,
  ErrorState,
  Facts,
  ActionScreen,
  Loading,
  MainAction,
  OfflineNote,
  Text,
  NumberField,
  TimeField,
  useClock,
  useLanguage,
  useNow,
  useToday,
  detailList,
} from "../../ui/index.ts";
import { localDate, writeDay } from "../../ui/dates.ts";
import { loadProblem, problemMessage } from "../history/problems.ts";
import { doseLabel } from "../medicines/wording.ts";
import { doseFacts, dueTime } from "../today/wording.ts";
import { useNamedMedicines, useOtherPerson } from "../people/people.ts";
import {
  doseEdit,
  draftOf,
  statusChoices,
  takenAtOf,
  type DoseDraft,
  type StatusChoice,
} from "./dose-edit.ts";

const isChanged = (error: unknown) =>
  error instanceof CapshugApiError && error.body.error === "dose_changed";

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
  const history = useHistory(date);
  const medicines = useNamedMedicines();
  const conflict = useEditConflict();
  const [closing, setClosing] = useState(false);
  const close = () => {
    setClosing(true);
    router.back();
  };
  const [opened, setOpened] = useState(false);
  const opening = !opened && history.isFetching;
  if (!opened && history.isSuccess && !history.isFetching) setOpened(true);
  if (closing || opening || history.isPending || medicines.isPending) {
    return <Loading label={t("editDose.title")} />;
  }
  if ((!opened && history.isError) || !history.data || !medicines.data) {
    return (
      <ErrorState
        title={loadProblem(t, history.error ?? medicines.error)}
        retryLabel={t("app.retry")}
        onRetry={() => {
          if (history.isError) void history.refetch();
          if (medicines.isError) medicines.refetch();
        }}
      />
    );
  }
  const dose = history.data.doses.find(({ id }) => id === doseId);
  const medicine = medicines.data.find(({ id }) => id === dose?.medicineId);
  if (!dose || !medicine) {
    return (
      <ErrorState
        title={t("history.doseGone")}
        retryLabel={t("medicines.close")}
        onRetry={() => router.back()}
      />
    );
  }
  return (
    <EditDoseForm
      key={conflict.formKey(dose.version)}
      dose={dose}
      medicine={medicine}
      changedElsewhere={conflict.changedElsewhere}
      onChangedElsewhere={conflict.reload}
      onDone={close}
    />
  );
}

interface Problems {
  time?: string;
  save?: string;
}

function EditDoseForm({
  dose: opened,
  medicine,
  changedElsewhere,
  onChangedElsewhere,
  onDone,
}: {
  dose: Dose;
  medicine: Medicine;
  changedElsewhere: boolean;
  onChangedElsewhere: () => void;
  onDone: () => void;
}) {
  const { t, locale } = useLanguage();
  const { haptics } = useIntegrations();
  const clock = useClock();
  const now = useNow();
  const today = useToday();
  const offline = useIsOffline();
  const edit = useEditDose();
  const remove = useDeleteDoses();
  const [dose] = useState(opened);
  const [started] = useState(() => draftOf(dose));
  const [status, setStatus] = useState<StatusChoice>(started.status);
  const [date, setDate] = useState(started.date);
  const [time, setTime] = useState(started.time);
  const [amount, setAmount] = useState(() => writeNumber(dose.amount, locale));
  const [problems, setProblems] = useState<Problems>({});
  const [failedSaves, setFailedSaves] = useState(0);
  const choices = statusChoices(dose, now);
  const other = useOtherPerson(medicine.personId);
  const scheduled = dose.source === "schedule";
  const taken = status === "taken";
  const typed = readNumber(amount, locale);
  const badAmount = taken && (typed === null || typed <= 0 || typed > limits.amount);
  const failed = (error: unknown) => {
    if (isChanged(error)) onChangedElsewhere();
    else setProblems({ save: problemMessage(t, error) });
  };

  function save() {
    const draft: DoseDraft = { status, date, time, amount: typed ?? dose.amount };
    const takenAt = takenAtOf(dose, draft);
    const found: Problems = {
      time:
        takenAt !== null && Date.parse(takenAt) > Date.parse(now)
          ? t("tookIt.afterNow")
          : undefined,
    };
    setProblems(found);
    if (found.time || badAmount) {
      setFailedSaves(failedSaves + 1);
      return;
    }
    const change = doseEdit(dose, draft);
    if (change === null) {
      onDone();
      return;
    }
    edit.mutate(
      { doseId: dose.id, edit: change },
      {
        onSuccess: () => {
          haptics.tap("success");
          onDone();
        },
        onError: failed,
      },
    );
  }

  function confirmDelete() {
    const reopens = deleteReopens(dose, other ? localDate(Date.parse(now), other.timeZone) : today);
    const givesStock = dose.status === "taken" && medicine.stock !== null;
    Alert.alert(
      t("editDose.deleteConfirm", { name: medicine.name }),
      [
        reopens
          ? t("editDose.deleteReopens", { context: doseVerb(medicine.form) })
          : t("editDose.deleteGone"),
        givesStock ? t("editDose.deleteStock") : null,
        t("history.cannotUndo"),
      ]
        .filter(Boolean)
        .join(" "),
      [
        { text: t("medicines.cancel"), style: "cancel" },
        {
          text: t("medicines.delete"),
          style: "destructive",
          onPress: () =>
            remove.mutate(
              { doses: [{ id: dose.id, version: dose.version }] },
              {
                onSuccess: () => {
                  haptics.tap("tick");
                  onDone();
                },
                onError: failed,
              },
            ),
        },
      ],
    );
  }

  return (
    <ActionScreen failedSaves={failedSaves}>
      {changedElsewhere ? <Text variant="error">{t("today.doseChanged")}</Text> : null}
      {offline ? <OfflineNote>{t("history.offline")}</OfflineNote> : null}
      <View className="gap-0.5">
        <Text variant="name">{medicine.name}</Text>
        <Facts
          facts={[
            medicine.strength,
            other ? t("people.for", { name: other.label }) : null,
            ...detailList(
              doseFacts(
                t,
                locale,
                dose,
                medicine,
                scheduled
                  ? t("editDose.dueOn", {
                      day: writeDay(dose.localDue.slice(0, 10), locale),
                      time: dueTime(clock, dose),
                    })
                  : null,
              ),
            ),
          ].filter((fact): fact is string => Boolean(fact))}
        />
      </View>
      {choices.length > 0 ? (
        <Choice
          label={t("editDose.status")}
          options={choices.map((value) => ({
            value,
            label: t(`editDose.status.${value}`, { context: doseVerb(medicine.form) }),
          }))}
          value={status}
          onChange={(next) => {
            haptics.tap("select");
            setStatus(next);
          }}
        />
      ) : null}
      {status === "taken" ? (
        <>
          <DateField
            label={t("editDose.takenOn", { context: doseVerb(medicine.form) })}
            value={date}
            onChange={setDate}
          />
          <TimeField
            label={
              other
                ? t("tookIt.whenFor", { person: other.label, context: doseVerb(medicine.form) })
                : t("tookIt.when", { context: doseVerb(medicine.form) })
            }
            value={time}
            onChange={setTime}
            error={problems.time}
          />
          <NumberField
            label={doseLabel(t, medicine.unit)}
            value={amount}
            onChange={setAmount}
            error={
              failedSaves > 0 && badAmount
                ? t("schedule.invalidDose", { max: limits.amount })
                : undefined
            }
          />
        </>
      ) : null}
      <MainAction
        label={t("editDose.save")}
        disabled={remove.isPending}
        loading={edit.isPending}
        problem={problems.save}
        onPress={save}
      />
      <Button
        kind="danger"
        label={t("editDose.delete")}
        disabled={edit.isPending}
        loading={remove.isPending}
        onPress={confirmDelete}
      />
    </ActionScreen>
  );
}
