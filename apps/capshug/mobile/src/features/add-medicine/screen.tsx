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
import { createInput, newMedicineDraft, withCatalogMatch } from "../medicine-form/draft.ts";
import { NewMedicineFields } from "../medicine-form/fields.tsx";
import { problemText } from "../medicine-form/problems.ts";
import { problemMessage } from "../medicines/problems.ts";
import { useAddMedicineFlow } from "../ai-add/flow.tsx";
import { ForWhom, useForWhom } from "../people/person-choice.tsx";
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
  const { person } = useForWhom();
  const askForReminders = useAskForReminders();
  const [medicineId] = useState(newId);
  const [draft, setDraft] = useState(() => newMedicineDraft(newId(), newId(), today));
  const [saveProblem, setSaveProblem] = useState<string>();
  const [failedSaves, setFailedSaves] = useState(0);
  const [picked, setPicked] = useState<CatalogMedicine | null>(null);
  const checked = createInput(draft, medicineId, today);
  const invalid = failedSaves > 0 && !checked.ok;
  const problem = problemText(t, locale, invalid ? checked.problems : {});
  const chosen = picked?.name === draft.name ? picked : null;

  function pick(medicine: CatalogMedicine) {
    setPicked(medicine);
    setDraft({ ...draft, name: medicine.name });
  }

  function save() {
    setSaveProblem(undefined);
    if (!checked.ok) {
      setFailedSaves(failedSaves + 1);
      return;
    }
    const input = { ...withCatalogMatch(checked.input, chosen), personId: person?.id };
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
      <ForWhom />
      <NewMedicineFields
        draft={draft}
        problem={problem}
        onChange={setDraft}
        newId={newId}
        today={today}
        afterName={<NameSuggestions typed={draft.name} chosen={chosen} onPick={pick} />}
      />
      {invalid ? <Text variant="error">{t("medicineForm.checkFields")}</Text> : null}
      <MainAction
        label={t("medicineForm.create")}
        loading={createMedicine.isPending}
        problem={saveProblem}
        onPress={save}
      />
    </ActionScreen>
  );
}
