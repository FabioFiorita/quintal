import { catalogRegion } from "../medicine-form/catalog-region.ts";
import { useDraftMedicines, useNewId } from "@capshug/client";
import type { AiPermission } from "@quintal/ai/client";
import { useIsFocused, useRouter } from "expo-router";
import { useState } from "react";
import type { Photo } from "../../integrations/photo-picker/photos.ts";
import { Button, MainAction, Text, useLanguage, useToday } from "../../ui/index.ts";
import { startReview } from "./drafts.ts";
import { useAddMedicineFlow } from "./flow.tsx";
import { readingProblem, type ReadingProblem } from "./problems.ts";

export function useDraftReading() {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const newId = useNewId();
  const today = useToday();
  const draftMedicines = useDraftMedicines(catalogRegion());
  const { setReview } = useAddMedicineFlow();
  const [notice, setNotice] = useState<string>();
  const problem =
    draftMedicines.error === null ? null : readingProblem(t, locale, draftMedicines.error);

  function read(photo: Photo, permission: AiPermission) {
    setNotice(undefined);
    draftMedicines.mutate(
      { photo, permission },
      {
        onSuccess: ({ drafts }) => {
          if (drafts.length === 0) {
            setNotice(t("aiAdd.nothingFound"));
            return;
          }
          setReview(startReview(drafts, "photo", newId, today, locale));
          router.navigate("/medicines/add/review");
        },
      },
    );
  }

  function clear() {
    setNotice(undefined);
    draftMedicines.reset();
  }

  const sent = draftMedicines.variables;
  const last = sent && "photo" in sent ? sent : undefined;
  const inFront = useIsFocused();
  const found = draftMedicines.isSuccess && draftMedicines.data.drafts.length > 0;
  const reading = draftMedicines.isPending;
  return {
    read,
    clear,
    notice,
    setNotice,
    problem,
    done: found,
    photo: last?.photo,
    showsReading: reading || (found && !inFront),
    retry: last === undefined ? undefined : () => read(last.photo, last.permission),
  };
}

export function ReadingStatus({
  shown,
  problem,
  onRetry,
}: {
  shown: string | undefined;
  problem: ReadingProblem | null;
  onRetry: (() => void) | undefined;
}) {
  const { t } = useLanguage();
  const router = useRouter();
  const blocked = isBlocked(problem);
  return (
    <>
      {shown ? <Text variant="error">{shown}</Text> : null}
      {problem?.kind === "failed" && onRetry ? (
        <Button kind="secondary" label={t("app.retry")} onPress={onRetry} />
      ) : null}
      {problem === null ? null : blocked ? (
        <MainAction
          label={t("aiAdd.addManually")}
          onPress={() => router.navigate("/medicines/add/manual")}
        />
      ) : (
        <Button
          kind="secondary"
          label={t("aiAdd.addManually")}
          onPress={() => router.navigate("/medicines/add/manual")}
        />
      )}
    </>
  );
}

export function isBlocked(problem: ReadingProblem | null) {
  return problem?.kind === "limit" || problem?.kind === "offline";
}
