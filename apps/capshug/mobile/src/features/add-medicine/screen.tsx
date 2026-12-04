import { useCreateMedicine, useIsOffline, useNewId } from "@capshug/client";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Button, FormScreen, OfflineNote, Text, useLanguage, useToday } from "../../ui/index.ts";
import { createInput, newMedicineDraft, unitOf, type Problems } from "../medicine-form/draft.ts";
import { CourseEndFields, MedicineFields, StockField } from "../medicine-form/fields.tsx";
import { problemText } from "../medicine-form/problems.ts";
import { problemMessage } from "../medicines/problems.ts";

export function AddMedicineScreen() {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const newId = useNewId();
  const today = useToday();
  const offline = useIsOffline();
  const createMedicine = useCreateMedicine();
  const [medicineId] = useState(newId);
  const [draft, setDraft] = useState(() => newMedicineDraft(newId(), newId(), today));
  const [problems, setProblems] = useState<Problems>({});
  const [saveProblem, setSaveProblem] = useState<string>();
  const [failedSaves, setFailedSaves] = useState(0);
  const problem = problemText(t, locale, today, problems);
  const unit = unitOf(draft.form);

  function save() {
    const checked = createInput(draft, medicineId, today);
    setSaveProblem(undefined);
    if (!checked.ok) {
      setProblems(checked.problems);
      setSaveProblem(t("medicineForm.checkFields"));
      setFailedSaves(failedSaves + 1);
      return;
    }
    setProblems({});
    createMedicine.mutate(checked.input, {
      onSuccess: () => router.back(),
      onError: (error) => setSaveProblem(problemMessage(t, error)),
    });
  }

  return (
    <FormScreen failedSaves={failedSaves}>
      {offline ? <OfflineNote>{t("medicineForm.offline")}</OfflineNote> : null}
      <MedicineFields
        draft={draft}
        problem={problem}
        onChange={(fields) => setDraft({ ...draft, ...fields })}
        newId={newId}
        today={today}
        autoFocus
        afterForm={
          <StockField
            value={draft.stock}
            unit={unit}
            problem={problem}
            onChange={(stock) => setDraft({ ...draft, stock })}
          />
        }
        afterSchedules={
          <CourseEndFields
            draft={draft.courseEnd}
            unit={unit}
            counting={draft.stock.trim() !== ""}
            problem={problem}
            onChange={(courseEnd) => setDraft({ ...draft, courseEnd })}
          />
        }
      />
      {saveProblem ? <Text variant="error">{saveProblem}</Text> : null}
      <Button label={t("medicineForm.create")} disabled={createMedicine.isPending} onPress={save} />
    </FormScreen>
  );
}
