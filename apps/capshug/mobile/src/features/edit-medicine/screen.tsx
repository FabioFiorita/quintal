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
  useChanged,
  useDiscardChanges,
  useLanguage,
  useToday,
} from "../../ui/index.ts";
import { medicineDraftOf, updateInput } from "../medicine-form/draft.ts";
import { MedicineFields } from "../medicine-form/fields.tsx";
import { problemText } from "../medicine-form/problems.ts";
import { WithMedicine } from "../medicines/with-medicine.tsx";
import { problemMessage } from "../medicines/problems.ts";
import { useOtherPerson, useShownPeople } from "../people/people.ts";
import { PersonChoice } from "../people/person-choice.tsx";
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
  const people = useShownPeople();
  const [personId, setPersonId] = useState(medicine.personId);
  const [draft, setDraft] = useState(() => medicineDraftOf(medicine, locale));
  const [saveProblem, setSaveProblem] = useState<string>();
  const [failedSaves, setFailedSaves] = useState(0);
  const changed = useChanged({ ...draft, personId });
  const allowLeaving = useDiscardChanges(changed && !update.isPending);
  const owner = useOtherPerson(medicine.personId);
  const checked = updateInput(draft, medicine, startedOn, owner?.timeZone);
  const invalid = failedSaves > 0 && !checked.ok;
  const problem = problemText(t, locale, invalid ? checked.problems : {});

  function save() {
    setSaveProblem(undefined);
    if (!checked.ok) {
      setFailedSaves(failedSaves + 1);
      return;
    }
    update.mutate(
      {
        medicineId: medicine.id,
        changes: personId === medicine.personId ? checked.input : { ...checked.input, personId },
      },
      {
        onSuccess: () => {
          haptics.tap("success");
          allowLeaving();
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
      <PersonChoice people={people} value={personId} onChange={setPersonId} />
      <MedicineFields
        draft={draft}
        problem={problem}
        onChange={setDraft}
        newId={newId}
        today={today}
      />
      {invalid ? <Text variant="error">{t("medicineForm.checkFields")}</Text> : null}
      <MainAction
        label={t("medicineForm.save")}
        loading={update.isPending}
        problem={saveProblem}
        onPress={save}
      />
    </ActionScreen>
  );
}
