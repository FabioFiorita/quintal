import { useCreateMedicine, useIsOffline, useNewId } from "@capshug/client";
import type { CatalogMedicine } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Button, FormScreen, OfflineNote, Text, useLanguage, useToday } from "../../ui/index.ts";
import { createInput, newMedicineDraft, type Problems } from "../medicine-form/draft.ts";
import { NewMedicineFields } from "../medicine-form/fields.tsx";
import { problemText } from "../medicine-form/problems.ts";
import { problemMessage } from "../medicines/problems.ts";
import { useAskForReminders } from "../reminders/permission.ts";
import { NameSuggestions } from "./name-suggestions.tsx";

export function AddMedicineScreen() {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const newId = useNewId();
  const today = useToday();
  const offline = useIsOffline();
  const createMedicine = useCreateMedicine();
  const askForReminders = useAskForReminders();
  const [medicineId] = useState(newId);
  const [draft, setDraft] = useState(() => newMedicineDraft(newId(), newId(), today));
  const [problems, setProblems] = useState<Problems>({});
  const [saveProblem, setSaveProblem] = useState<string>();
  const [failedSaves, setFailedSaves] = useState(0);
  const [picked, setPicked] = useState<CatalogMedicine | null>(null);
  const problem = problemText(t, locale, problems);
  const chosen = picked?.name === draft.name ? picked : null;

  function pick(medicine: CatalogMedicine) {
    setPicked(medicine);
    setDraft({ ...draft, name: medicine.name });
  }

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
    const input = chosen
      ? {
          ...checked.input,
          activeIngredient: chosen.activeIngredient,
          catalogCode: chosen.catalogCode,
        }
      : checked.input;
    createMedicine.mutate(input, {
      onSuccess: () => {
        router.back();
        void askForReminders(input.schedules);
      },
      onError: (error) => setSaveProblem(problemMessage(t, error)),
    });
  }

  return (
    <FormScreen failedSaves={failedSaves}>
      {offline ? <OfflineNote>{t("medicineForm.offline")}</OfflineNote> : null}
      <NewMedicineFields
        draft={draft}
        problem={problem}
        onChange={setDraft}
        newId={newId}
        today={today}
        autoFocus
        afterName={<NameSuggestions typed={draft.name} chosen={chosen} onPick={pick} />}
      />
      {saveProblem ? <Text variant="error">{saveProblem}</Text> : null}
      <Button label={t("medicineForm.create")} disabled={createMedicine.isPending} onPress={save} />
    </FormScreen>
  );
}
