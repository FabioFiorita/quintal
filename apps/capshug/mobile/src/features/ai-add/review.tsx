import { useNewId } from "@capshug/client";
import type { Translate } from "@capshug/i18n";
import { useState } from "react";
import { View } from "react-native";
import {
  Button,
  Facts,
  IconButton,
  MainAction,
  Text,
  useDiscardChanges,
  useLanguage,
  useShowProblems,
  useToday,
} from "../../ui/index.ts";
import type { NewMedicineDraft } from "../medicine-form/draft.ts";
import { NewMedicineFields } from "../medicine-form/fields.tsx";
import { problemText } from "../medicine-form/problems.ts";
import { shortFacts } from "./chat-wording.ts";
import { reviewedInput, type Review, type ReviewedMedicine } from "./drafts.ts";
import { useAddMedicineFlow } from "./flow.tsx";
import { useSaveMedicines } from "./save.ts";
import { useFacts } from "./use-facts.ts";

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
  const { close } = useAddMedicineFlow();
  const today = useToday();
  const { saving, problem, save, clearProblem } = useSaveMedicines();
  const showProblems = useShowProblems();
  const [marked, setMarked] = useState<readonly string[]>([]);
  const { medicines, via } = review;
  const several = medicines.length > 1;
  const allowLeaving = useDiscardChanges(medicines.length > 0 && saving === undefined);
  const checked = medicines.map((medicine) => ({
    key: medicine.key,
    input: reviewedInput(medicine, today),
  }));
  const unfinished = checked.flatMap(({ key, input }) => (input.ok ? [] : [key]));
  const invalid = unfinished.some((key) => marked.includes(key));

  async function confirm(keys: readonly string[]) {
    clearProblem();
    if (unfinished.some((key) => keys.includes(key))) {
      setMarked([...marked, ...keys]);
      void showProblems();
      return;
    }
    const chosen = checked.flatMap(({ key, input }) =>
      keys.includes(key) && input.ok ? [{ key, input: { ...input.input, createdVia: via } }] : [],
    );
    const saved = await save(chosen);
    if (saved.length === medicines.length) {
      allowLeaving();
      close();
    } else if (saved.length > 0) onRemove(saved.map(({ key }) => key));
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
        problem={problem}
        onPress={() => void confirm(medicines.map(({ key }) => key))}
      />
    </>
  );
}

function titleOf(t: Translate, draft: NewMedicineDraft, number: number) {
  return draft.name.trim() || t("aiAdd.untitled", { number });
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
  const facts = useFacts();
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
              <Facts facts={shortFacts(t, facts(medicine))} />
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
