import { useIsOffline, useNewId } from "@capshug/client";
import type { CatalogMedicine } from "@capshug/contracts";
import { useState } from "react";
import {
  ActionScreen,
  MainAction,
  OfflineNote,
  Text,
  useChanged,
  useDiscardChanges,
  useLanguage,
  useToday,
} from "../../ui/index.ts";
import { createInput, newMedicineDraft, withCatalogMatch } from "../medicine-form/draft.ts";
import { NewMedicineFields } from "../medicine-form/fields.tsx";
import { problemText } from "../medicine-form/problems.ts";
import { useAddMedicineFlow } from "../ai-add/flow.tsx";
import { useSaveMedicines } from "../ai-add/save.ts";
import { ForWhom } from "../people/person-choice.tsx";
import { NameSuggestions } from "../medicine-form/name-suggestions.tsx";

export function AddMedicineScreen() {
  const { t, locale } = useLanguage();
  const { close } = useAddMedicineFlow();
  const newId = useNewId();
  const today = useToday();
  const offline = useIsOffline();
  const { saving, problem: saveProblem, save: saveMedicines, clearProblem } = useSaveMedicines();
  const [medicineId] = useState(newId);
  const [draft, setDraft] = useState(() => newMedicineDraft(newId(), newId(), today, locale));
  const [failedSaves, setFailedSaves] = useState(0);
  const [picked, setPicked] = useState<CatalogMedicine | null>(null);
  const allowLeaving = useDiscardChanges(useChanged(draft) && saving === undefined);
  const checked = createInput(draft, medicineId, today);
  const invalid = failedSaves > 0 && !checked.ok;
  const problem = problemText(t, locale, invalid ? checked.problems : {});
  const chosen = picked?.name === draft.name ? picked : null;

  function pick(medicine: CatalogMedicine) {
    setPicked(medicine);
    setDraft({ ...draft, name: medicine.name });
  }

  async function save() {
    clearProblem();
    if (!checked.ok) {
      setFailedSaves(failedSaves + 1);
      return;
    }
    const input = withCatalogMatch(checked.input, chosen);
    const saved = await saveMedicines([{ key: medicineId, input }]);
    if (saved.length === 0) return;
    allowLeaving();
    close();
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
        loading={saving !== undefined}
        problem={saveProblem}
        onPress={() => void save()}
      />
    </ActionScreen>
  );
}
