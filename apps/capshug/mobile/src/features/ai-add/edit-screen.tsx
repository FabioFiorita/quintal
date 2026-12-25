import { useNewId } from "@capshug/client";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActionScreen,
  MainAction,
  Text,
  useChanged,
  useDiscardChanges,
  useLanguage,
  useToday,
} from "../../ui/index.ts";
import { createInput } from "../medicine-form/draft.ts";
import { NewMedicineFields } from "../medicine-form/fields.tsx";
import { problemText } from "../medicine-form/problems.ts";
import { useAddMedicineFlow, type EditedDraft } from "./flow.tsx";

export function EditDraftScreen() {
  const { editing } = useAddMedicineFlow();
  return editing === null ? null : <EditDraft editing={editing} />;
}

function EditDraft({ editing }: { editing: EditedDraft }) {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const newId = useNewId();
  const today = useToday();
  const [draft, setDraft] = useState(editing.draft);
  const [failedSaves, setFailedSaves] = useState(editing.marked ? 1 : 0);
  const allowLeaving = useDiscardChanges(useChanged(draft));
  const checked = createInput(draft, "", today);
  const invalid = failedSaves > 0 && !checked.ok;

  function finish() {
    if (!checked.ok) {
      setFailedSaves(failedSaves + 1);
      return;
    }
    editing.onDone(draft);
    allowLeaving();
    router.back();
  }

  return (
    <ActionScreen failedSaves={failedSaves}>
      <NewMedicineFields
        draft={draft}
        problem={problemText(t, locale, invalid ? checked.problems : {})}
        onChange={setDraft}
        newId={newId}
        today={today}
      />
      {invalid ? <Text variant="error">{t("medicineForm.checkFields")}</Text> : null}
      <MainAction label={t("medicineChat.ready")} onPress={finish} />
    </ActionScreen>
  );
}
