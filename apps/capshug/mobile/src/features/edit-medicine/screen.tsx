import {
  CapshugApiError,
  useEditedVersion,
  useIsOffline,
  useNewId,
  useUpdateMedicine,
} from "@capshug/client";
import type { Medicine } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  Button,
  FormScreen,
  Loading,
  OfflineNote,
  Text,
  useLanguage,
  useToday,
} from "../../ui/index.ts";
import { medicineDraftOf, updateInput, type Problems } from "../medicine-form/draft.ts";
import { MedicineFields } from "../medicine-form/fields.tsx";
import { problemText } from "../medicine-form/problems.ts";
import { useMedicineActions } from "../medicines/actions.ts";
import { WithMedicine } from "../medicines/with-medicine.tsx";
import { problemMessage } from "../medicines/problems.ts";

type Update = ReturnType<typeof useUpdateMedicine>;

export function EditMedicineScreen({ medicineId }: { medicineId: string }) {
  const { t } = useLanguage();
  const router = useRouter();
  const update = useUpdateMedicine();
  const actions = useMedicineActions();
  const [deleted, setDeleted] = useState(false);
  if (actions.deleting || deleted) return <Loading label={t("medicineForm.editTitle")} />;
  return (
    <WithMedicine medicineId={medicineId} title={t("medicineForm.editTitle")}>
      {(medicine) => (
        <EditMedicineForm
          medicine={medicine}
          update={update}
          onSaved={() => router.back()}
          onDelete={() =>
            actions.remove(medicine, () => {
              setDeleted(true);
              router.back();
            })
          }
        />
      )}
    </WithMedicine>
  );
}

function EditMedicineForm({
  medicine,
  update,
  onSaved,
  onDelete,
}: {
  medicine: Medicine;
  update: Update;
  onSaved: () => void;
  onDelete: () => void;
}) {
  const { t, locale } = useLanguage();
  const newId = useNewId();
  const today = useToday();
  const offline = useIsOffline();
  const edited = useEditedVersion(medicine.version);
  const [draft, setDraft] = useState(() => medicineDraftOf(medicine, locale));
  const [problems, setProblems] = useState<Problems>({});
  const [saveProblem, setSaveProblem] = useState<string>();
  const [failedSaves, setFailedSaves] = useState(0);
  const problem = problemText(t, locale, today, problems);

  function save() {
    const checked = updateInput(draft, medicine, edited.version);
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
        onSuccess: onSaved,
        onError: (error) => {
          if (error instanceof CapshugApiError && error.body.error === "medicine_changed") {
            edited.toldChangedElsewhere();
          }
          setSaveProblem(problemMessage(t, error));
        },
      },
    );
  }

  return (
    <FormScreen failedSaves={failedSaves}>
      {offline ? <OfflineNote>{t("medicineForm.offline")}</OfflineNote> : null}
      <MedicineFields
        draft={draft}
        problem={problem}
        onChange={setDraft}
        newId={newId}
        today={today}
      />
      {saveProblem ? <Text variant="error">{saveProblem}</Text> : null}
      <Button label={t("medicineForm.save")} disabled={update.isPending} onPress={save} />
      <Button kind="danger" label={t("medicineForm.delete")} onPress={onDelete} />
    </FormScreen>
  );
}
