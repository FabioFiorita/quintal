import { useIsOffline, useSetCourseEnd } from "@capshug/client";
import type { Medicine } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Button, FormScreen, OfflineNote, Text, useLanguage, useToday } from "../../ui/index.ts";
import { courseEndDraftOf, courseEndInput, type Problems } from "../medicine-form/draft.ts";
import { CourseEndFields } from "../medicine-form/fields.tsx";
import { problemText } from "../medicine-form/problems.ts";
import { WithMedicine } from "../medicines/medicine-form.tsx";
import { problemMessage } from "../medicines/problems.ts";

export function TreatmentLimitScreen({ medicineId }: { medicineId: string }) {
  const { t } = useLanguage();
  return (
    <WithMedicine medicineId={medicineId} title={t("courseEnd.title")}>
      {(medicine) => <TreatmentLimitForm medicine={medicine} />}
    </WithMedicine>
  );
}

function TreatmentLimitForm({ medicine }: { medicine: Medicine }) {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const today = useToday();
  const offline = useIsOffline();
  const setCourseEnd = useSetCourseEnd();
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
      { medicineId: medicine.id, end: checked.input },
      {
        onSuccess: () => router.back(),
        onError: (error) => setSaveProblem(problemMessage(t, error)),
      },
    );
  }

  return (
    <FormScreen>
      {offline ? <OfflineNote>{t("medicineForm.offline")}</OfflineNote> : null}
      <Text variant="heading">{medicine.name}</Text>
      <CourseEndFields
        draft={draft}
        unit={medicine.unit}
        counting={medicine.stock !== null}
        problem={problemText(t, locale, today, problems)}
        onChange={setDraft}
      />
      {saveProblem ? <Text variant="error">{saveProblem}</Text> : null}
      <Button label={t("courseEnd.save")} disabled={setCourseEnd.isPending} onPress={save} />
    </FormScreen>
  );
}
