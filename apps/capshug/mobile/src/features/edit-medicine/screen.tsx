import {
  CapshugApiError,
  useEditConflict,
  useIsOffline,
  useNewId,
  useUpdateMedicine,
} from "@capshug/client";
import type { Medicine } from "@capshug/contracts";
import { useRouter } from "expo-router";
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
import { medicineDraftOf, updateInput, type Problems } from "../medicine-form/draft.ts";
import { MedicineFields } from "../medicine-form/fields.tsx";
import { problemText } from "../medicine-form/problems.ts";
import { WithMedicine } from "../medicines/with-medicine.tsx";
import { problemMessage } from "../medicines/problems.ts";
import { useAskForReminders } from "../reminders/permission.ts";

type Update = ReturnType<typeof useUpdateMedicine>;

export function EditMedicineScreen({ medicineId }: { medicineId: string }) {
  const { t } = useLanguage();
  const router = useRouter();
  const update = useUpdateMedicine();
  const conflict = useEditConflict();
  return (
    <WithMedicine medicineId={medicineId} title={t("medicineForm.editTitle")}>
      {(medicine) => (
        <EditMedicineForm
          key={conflict.formKey(medicine.version)}
          medicine={medicine}
          update={update}
          changedElsewhere={conflict.changedElsewhere}
          onChangedElsewhere={conflict.reload}
          onSaved={() => router.back()}
        />
      )}
    </WithMedicine>
  );
}

function EditMedicineForm({
  medicine,
  update,
  changedElsewhere,
  onChangedElsewhere,
  onSaved,
}: {
  medicine: Medicine;
  update: Update;
  changedElsewhere: boolean;
  onChangedElsewhere: () => void;
  onSaved: () => void;
}) {
  const { t, locale } = useLanguage();
  const { haptics } = useIntegrations();
  const newId = useNewId();
  const today = useToday();
  const offline = useIsOffline();
  const [startedOn] = useState(medicine.version);
  const askForReminders = useAskForReminders();
  const [draft, setDraft] = useState(() => medicineDraftOf(medicine, locale));
  const [problems, setProblems] = useState<Problems>({});
  const [saveProblem, setSaveProblem] = useState<string>();
  const [failedSaves, setFailedSaves] = useState(0);
  const problem = problemText(t, locale, problems);

  function save() {
    const checked = updateInput(draft, medicine, startedOn);
    setSaveProblem(undefined);
    if (!checked.ok) {
      setProblems(checked.problems);
      setSaveProblem(t("medicineForm.checkFields"));
      setFailedSaves(failedSaves + 1);
      return;
    }
    setProblems({});
    update.mutate(
      { medicineId: medicine.id, changes: checked.input },
      {
        onSuccess: () => {
          haptics.tap("success");
          onSaved();
          void askForReminders([
            {
              schedules: checked.input.schedules ?? medicine.schedules,
              alert: checked.input.alert ?? medicine.alert,
            },
          ]);
        },
        onError: (error) => {
          if (error instanceof CapshugApiError && error.body.error === "medicine_changed") {
            onChangedElsewhere();
            return;
          }
          setSaveProblem(problemMessage(t, error));
        },
      },
    );
  }

  return (
    <ActionScreen failedSaves={failedSaves}>
      {changedElsewhere ? <Text variant="error">{t("medicines.changed")}</Text> : null}
      {offline ? <OfflineNote>{t("medicineForm.offline")}</OfflineNote> : null}
      <MedicineFields
        draft={draft}
        problem={problem}
        onChange={setDraft}
        newId={newId}
        today={today}
      />
      {saveProblem ? <Text variant="error">{saveProblem}</Text> : null}
      <MainAction label={t("medicineForm.save")} loading={update.isPending} onPress={save} />
    </ActionScreen>
  );
}
