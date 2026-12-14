import { useCreateMedicine, useIsOffline, useNewId } from "@capshug/client";
import type { CatalogMedicine } from "@capshug/contracts";
import { useState } from "react";
import { useIntegrations } from "../../integrations/provider.ts";
import {
  ActionScreen,
  MainAction,
  OfflineNote,
  Text,
  useLanguage,
  useToday,
} from "../../ui/index.ts";
import {
  createInput,
  newMedicineDraft,
  withCatalogMatch,
  type Problems,
} from "../medicine-form/draft.ts";
import { NewMedicineFields } from "../medicine-form/fields.tsx";
import { problemText } from "../medicine-form/problems.ts";
import { problemMessage } from "../medicines/problems.ts";
import { useAddMedicineFlow } from "../ai-add/flow.tsx";
import { useAskForReminders } from "../reminders/permission.ts";
import { NameSuggestions } from "../medicine-form/name-suggestions.tsx";

export function AddMedicineScreen() {
  const { t, locale } = useLanguage();
  const { haptics } = useIntegrations();
  const { close } = useAddMedicineFlow();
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
    const input = withCatalogMatch(checked.input, chosen);
    createMedicine.mutate(input, {
      onSuccess: () => {
        haptics.tap("success");
        close();
        void askForReminders([input]);
      },
      onError: (error) => setSaveProblem(problemMessage(t, error)),
    });
  }

  return (
    <ActionScreen failedSaves={failedSaves}>
      {offline ? <OfflineNote>{t("medicineForm.offline")}</OfflineNote> : null}
      <NewMedicineFields
        draft={draft}
        problem={problem}
        onChange={setDraft}
        newId={newId}
        today={today}
        afterName={<NameSuggestions typed={draft.name} chosen={chosen} onPick={pick} />}
      />
      {saveProblem ? <Text variant="error">{saveProblem}</Text> : null}
      <MainAction
        label={t("medicineForm.create")}
        loading={createMedicine.isPending}
        onPress={save}
      />
    </ActionScreen>
  );
}
