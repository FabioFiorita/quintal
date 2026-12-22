import { useCreateMedicine, useNewId } from "@capshug/client";
import type { CreateMedicine } from "@capshug/contracts";
import type { Translate } from "@capshug/i18n";
import { useState } from "react";
import { View } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import {
  Button,
  Facts,
  IconButton,
  MainAction,
  Text,
  useClock,
  useLanguage,
  useShowProblems,
  useToday,
} from "../../ui/index.ts";
import type { NewMedicineDraft, ScheduleDraft } from "../medicine-form/draft.ts";
import { NewMedicineFields } from "../medicine-form/fields.tsx";
import { problemText } from "../medicine-form/problems.ts";
import { problemMessage } from "../medicines/problems.ts";
import { useAskForReminders } from "../reminders/permission.ts";
import { reviewedInput, type Review, type ReviewedMedicine } from "./drafts.ts";
import { useAddMedicineFlow } from "./flow.tsx";

async function saveInOrder(
  chosen: readonly { key: string; input: CreateMedicine }[],
  save: (input: CreateMedicine) => Promise<unknown>,
) {
  const saved: string[] = [];
  for (const { key, input } of chosen) {
    try {
      await save(input);
    } catch (error) {
      return { saved, error };
    }
    saved.push(key);
  }
  return { saved, error: undefined };
}

function titleOf(t: Translate, draft: NewMedicineDraft, number: number) {
  return draft.name.trim() || t("aiAdd.untitled", { number });
}

function useSummary() {
  const { t } = useLanguage();
  const clock = useClock();
  function scheduleText(schedule: ScheduleDraft) {
    const times = schedule.times.flatMap(({ time }) =>
      time === null ? [] : [clock.writeTime(time)],
    );
    const [first] = times;
    if (schedule.kind === "times" || first === undefined) return times.join(", ");
    const hours = Number(schedule.everyHours);
    return hours === 1
      ? t("reportPdf.intervalOne", { first })
      : t("reportPdf.intervalMany", { hours, first });
  }
  return (draft: NewMedicineDraft) =>
    [draft.strength.trim(), ...draft.schedules.map(scheduleText)].filter(Boolean);
}

function ReviewedFields({
  medicine,
  number,
  several,
  marked,
  saving,
  confirming,
  onChange,
  onRemove,
  onConfirm,
}: {
  medicine: ReviewedMedicine;
  number: number;
  several: boolean;
  marked: boolean;
  saving: boolean;
  confirming: boolean;
  onChange: (medicine: ReviewedMedicine) => void;
  onRemove: () => void;
  onConfirm: () => void;
}) {
  const { t, locale } = useLanguage();
  const newId = useNewId();
  const today = useToday();
  const summary = useSummary();
  const checked = reviewedInput(medicine, today);
  const problem = problemText(t, locale, marked && !checked.ok ? checked.problems : {});
  const title = titleOf(t, medicine.draft, number);
  const heading =
    several || !medicine.open ? (
      <View className="flex-row items-center gap-2">
        <View className="flex-1">
          <Text variant="name">{title}</Text>
        </View>
        {several ? (
          <IconButton icon="close" label={t("aiAdd.remove", { name: title })} onPress={onRemove} />
        ) : null}
      </View>
    ) : null;
  return (
    <View className={`gap-5 ${number > 1 ? "border-t border-border pt-5" : ""}`}>
      {medicine.open ? (
        <>
          {heading}
          <NewMedicineFields
            draft={medicine.draft}
            problem={problem}
            onChange={(draft) => onChange({ ...medicine, draft })}
            newId={newId}
            today={today}
          />
        </>
      ) : (
        <>
          <View className="gap-1">
            {heading}
            <View className="gap-0.5">
              <Facts facts={summary(medicine.draft)} />
            </View>
          </View>
          <Button
            kind="secondary"
            label={t("medicines.edit")}
            accessibilityLabel={t("aiAdd.edit", { name: title })}
            onPress={() => onChange({ ...medicine, open: true })}
          />
        </>
      )}
      {several ? (
        <Button
          kind="secondary"
          label={t("aiAdd.confirm")}
          accessibilityLabel={t("aiAdd.confirmName", { name: title })}
          disabled={saving}
          loading={confirming}
          onPress={onConfirm}
        />
      ) : null}
    </View>
  );
}

export function DraftReview({
  review,
  onChange,
  onRemove,
}: {
  review: Review;
  onChange: (medicine: ReviewedMedicine) => void;
  onRemove: (keys: readonly string[]) => void;
}) {
  const { t } = useLanguage();
  const { haptics } = useIntegrations();
  const { close } = useAddMedicineFlow();
  const today = useToday();
  const createMedicine = useCreateMedicine();
  const askForReminders = useAskForReminders();
  const showProblems = useShowProblems();
  const [marked, setMarked] = useState<readonly string[]>([]);
  const [saving, setSaving] = useState<readonly string[]>();
  const [saveProblem, setSaveProblem] = useState<string>();
  const { medicines, via } = review;
  const several = medicines.length > 1;
  const checked = medicines.map((medicine) => ({
    key: medicine.key,
    input: reviewedInput(medicine, today),
  }));
  const unfinished = checked.flatMap(({ key, input }) => (input.ok ? [] : [key]));
  const invalid = unfinished.some((key) => marked.includes(key));

  async function confirm(keys: readonly string[]) {
    setSaveProblem(undefined);
    if (unfinished.some((key) => keys.includes(key))) {
      setMarked([...marked, ...keys]);
      void showProblems();
      return;
    }
    setSaving(keys);
    const chosen = checked.flatMap(({ key, input }) =>
      keys.includes(key) && input.ok ? [{ key, input: { ...input.input, createdVia: via } }] : [],
    );
    const { saved, error } = await saveInOrder(chosen, (input) =>
      createMedicine.mutateAsync(input),
    );
    setSaving(undefined);
    if (error !== undefined) setSaveProblem(problemMessage(t, error));
    if (saved.length > 0) haptics.tap("success");
    if (saved.length === medicines.length) close();
    else if (saved.length > 0) onRemove(saved);
    void askForReminders(chosen.filter(({ key }) => saved.includes(key)).map(({ input }) => input));
  }

  return (
    <>
      {medicines.map((medicine, index) => (
        <ReviewedFields
          key={medicine.key}
          medicine={medicine}
          number={index + 1}
          several={several}
          marked={marked.includes(medicine.key)}
          saving={saving !== undefined}
          confirming={several && saving?.length === 1 && saving[0] === medicine.key}
          onChange={onChange}
          onRemove={() => onRemove([medicine.key])}
          onConfirm={() => void confirm([medicine.key])}
        />
      ))}
      {invalid ? <Text variant="error">{t("medicineForm.checkFields")}</Text> : null}
      <MainAction
        label={several ? t("aiAdd.confirmAll") : t("aiAdd.confirm")}
        disabled={saving !== undefined}
        loading={saving?.length === medicines.length}
        problem={saveProblem}
        onPress={() => void confirm(medicines.map(({ key }) => key))}
      />
    </>
  );
}
