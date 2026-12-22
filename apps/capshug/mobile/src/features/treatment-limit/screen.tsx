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
import { useShownPeople } from "../people/people.ts";

export function TreatmentLimitScreen({ medicineId }: { medicineId: string }) {
  const { t } = useLanguage();
  const conflict = useEditConflict();
  const people = useShownPeople();
  return (
    <WithMedicine waitForRefresh medicineId={medicineId} title={t("courseEnd.title")}>
      {(medicine) => {
        const timeZone = people.find(
          ({ id, isSelf }) => id === medicine.personId && !isSelf,
        )?.timeZone;
        return (
          <TreatmentLimitForm
            key={`${conflict.formKey(medicine.version)} ${timeZone}`}
            medicine={medicine}
            timeZone={timeZone}
            conflict={conflict}
          />
        );
      }}
    </WithMedicine>
  );
}

function TreatmentLimitForm({
  medicine,
  timeZone,
  conflict,
}: {
  medicine: Medicine;
  timeZone: string | undefined;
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
  const [draft, setDraft] = useState(() => courseEndDraftOf(medicine, locale, timeZone));
  const [problems, setProblems] = useState<Problems>({});
  const [saveProblem, setSaveProblem] = useState<string>();

  function save() {
    const checked = courseEndInput(draft, medicine, today, timeZone);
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
      <MainAction
        label={t("courseEnd.save")}
        loading={setCourseEnd.isPending}
        problem={saveProblem}
        onPress={save}
      />
    </ActionScreen>
  );
}
