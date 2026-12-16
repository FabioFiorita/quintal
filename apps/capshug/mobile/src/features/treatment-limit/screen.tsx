import { CapshugApiError, useEditConflict, useIsOffline, useSetCourseEnd } from "@capshug/client";
import type { Medicine } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActionScreen,
  MainAction,
  OfflineNote,
  Text,
  useLanguage,
  useToday,
} from "../../ui/index.ts";
import { courseEndDraftOf, courseEndInput, type Problems } from "../medicine-form/draft.ts";
import { CourseEndFields } from "../medicine-form/fields.tsx";
import { problemText } from "../medicine-form/problems.ts";
import { WithMedicine } from "../medicines/with-medicine.tsx";
import { problemMessage } from "../medicines/problems.ts";

export function TreatmentLimitScreen({ medicineId }: { medicineId: string }) {
  const { t } = useLanguage();
  const conflict = useEditConflict();
  return (
    <WithMedicine waitForRefresh medicineId={medicineId} title={t("courseEnd.title")}>
      {(medicine) => (
        <TreatmentLimitForm
          key={conflict.formKey(medicine.version)}
          medicine={medicine}
          conflict={conflict}
        />
      )}
    </WithMedicine>
  );
}

function TreatmentLimitForm({
  medicine,
  conflict,
}: {
  medicine: Medicine;
  conflict: ReturnType<typeof useEditConflict>;
}) {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const today = useToday();
  const offline = useIsOffline();
  const setCourseEnd = useSetCourseEnd();
  const [expected] = useState({
    courseEndsAt: medicine.courseEndsAt,
    courseEndsAtStock: medicine.courseEndsAtStock,
  });
  const [draft, setDraft] = useState(() => courseEndDraftOf(medicine, locale));
  const [problems, setProblems] = useState<Problems>({});
  const [saveProblem, setSaveProblem] = useState<string>();

  function save() {
    const checked = courseEndInput(draft, medicine, today);
    setSaveProblem(undefined);
    if (!checked.ok) {
      setProblems(checked.problems);
      return;
    }
    setProblems({});
    setCourseEnd.mutate(
      { medicineId: medicine.id, end: { ...checked.input, expected } },
      {
        onSuccess: () => router.back(),
        onError: (error) =>
          error instanceof CapshugApiError && error.body.error === "medicine_changed"
            ? conflict.reload()
            : setSaveProblem(problemMessage(t, error)),
      },
    );
  }

  return (
    <ActionScreen>
      {conflict.changedElsewhere ? <Text variant="error">{t("medicines.changed")}</Text> : null}
      {offline ? <OfflineNote>{t("medicineForm.offline")}</OfflineNote> : null}
      <Text variant="name">{medicine.name}</Text>
      <CourseEndFields
        draft={draft}
        unit={medicine.unit}
        counting={medicine.stock !== null}
        problem={problemText(t, locale, problems)}
        onChange={setDraft}
      />
      {saveProblem ? <Text variant="error">{saveProblem}</Text> : null}
      <MainAction label={t("courseEnd.save")} loading={setCourseEnd.isPending} onPress={save} />
    </ActionScreen>
  );
}
