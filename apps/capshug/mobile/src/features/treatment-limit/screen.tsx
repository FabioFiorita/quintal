import {
  refusedWith,
  useEditConflict,
  useIsOffline,
  useSetCourseEnd,
  type EditConflict,
} from "@capshug/client";
import type { Medicine } from "@capshug/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActionScreen,
  MainAction,
  OfflineNote,
  Text,
  useLanguage,
  useSaveForm,
  useToday,
} from "../../ui/index.ts";
import { courseEndDraftOf, courseEndInput } from "../medicine-form/draft.ts";
import { CourseEndFields } from "../medicine-form/fields.tsx";
import { problemText } from "../medicine-form/problems.ts";
import { WithMedicine } from "../medicines/with-medicine.tsx";
import { problemMessage } from "../medicines/problems.ts";
import { useShownPeople } from "../people/people.ts";

export function TreatmentLimitScreen({ medicineId }: { medicineId: string }) {
  const { t } = useLanguage();
  const conflict = useEditConflict((error) => refusedWith(error, "medicine_changed"));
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
  conflict: EditConflict;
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
  const [submitted, setSubmitted] = useState(false);
  const form = useSaveForm({ conflict, problemText: (error) => problemMessage(t, error) });

  const checked = courseEndInput(draft, medicine, today, locale, timeZone);

  function save() {
    setSubmitted(true);
    if (!checked.ok) return form.invalid();
    const end = { ...checked.input, expected };
    form.save(setCourseEnd, { medicineId: medicine.id, end }, () => router.back());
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
        problem={problemText(t, locale, submitted && !checked.ok ? checked.problems : {})}
        onChange={setDraft}
      />
      <MainAction
        label={t("courseEnd.save")}
        loading={setCourseEnd.isPending}
        problem={form.problem}
        onPress={save}
      />
    </ActionScreen>
  );
}
