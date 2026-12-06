import { useDraftMedicines, useIsOffline, useNewId } from "@capshug/client";
import type { DraftMedicines } from "@capshug/contracts";
import { useDictation } from "@quintal/integrations/speech/dictation";
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import type { PhotoSource } from "../../integrations/photo-picker/photos.ts";
import {
  Button,
  FormScreen,
  OfflineNote,
  Text,
  TextLink,
  useLanguage,
  useToday,
} from "../../ui/index.ts";
import { DescribeStep } from "./describe-step.tsx";
import { MethodChoice, type Method } from "./method-choice.tsx";
import { useAiNotice } from "./notice.ts";
import { startReview, type Review, type ReviewedMedicine } from "./drafts.ts";
import { readingProblem, speechProblem } from "./problems.ts";
import { DraftReview } from "./review.tsx";

export function AiAddScreen() {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const newId = useNewId();
  const today = useToday();
  const offline = useIsOffline();
  const { speech, photos } = useIntegrations();
  const dictation = useDictation(speech, locale);
  const draftMedicines = useDraftMedicines();
  const afterNotice = useAiNotice();
  const [sentence, setSentence] = useState("");
  const [notice, setNotice] = useState<string>();
  const [review, setReview] = useState<Review | null>(null);
  const [method, setMethod] = useState<Method>("photo");
  const [step, setStep] = useState<"choose" | Exclude<Method, "byHand">>("choose");
  const reading = draftMedicines.isPending;
  const problem =
    draftMedicines.error === null ? null : readingProblem(t, locale, draftMedicines.error);
  const shown =
    notice ?? problem?.message ?? (dictation.problem && speechProblem(t, dictation.problem));

  function read(input: DraftMedicines) {
    setNotice(undefined);
    dictation.stop();
    draftMedicines.mutate(input, {
      onSuccess: ({ drafts }) => {
        if (drafts.length === 0) setNotice(t("aiAdd.nothingFound"));
        else
          setReview(startReview(drafts, "photo" in input ? "photo" : "text", newId, today, locale));
      },
    });
  }

  async function pickPhoto(source: PhotoSource) {
    setNotice(undefined);
    draftMedicines.reset();
    dictation.stop();
    try {
      const picked = await photos.pick(source);
      if ("photo" in picked) read({ photo: picked.photo });
      else if ("denied" in picked) setNotice(t("aiAdd.cameraDenied"));
      else if ("unusable" in picked) setNotice(t("aiAdd.photoUnusable"));
    } catch {
      setNotice(t("app.unexpectedError"));
    }
  }

  function chooseAgain() {
    dictation.cancel();
    dictation.dismiss();
    draftMedicines.reset();
    setNotice(undefined);
    setStep("choose");
  }

  function listen() {
    setNotice(undefined);
    draftMedicines.reset();
    dictation.start(setSentence);
  }

  if (review !== null) {
    return (
      <FormScreen>
        {offline ? <OfflineNote>{t("medicineForm.offline")}</OfflineNote> : null}
        <DraftReview
          review={review}
          onChange={(changed: ReviewedMedicine) =>
            setReview((current) =>
              current === null
                ? null
                : {
                    ...current,
                    medicines: current.medicines.map((medicine) =>
                      medicine.key === changed.key ? changed : medicine,
                    ),
                  },
            )
          }
          onRemove={(keys) =>
            setReview((current) => {
              const left = current?.medicines.filter(({ key }) => !keys.includes(key)) ?? [];
              return current === null || left.length === 0 ? null : { ...current, medicines: left };
            })
          }
        />
      </FormScreen>
    );
  }

  const blocked = problem?.kind === "limit" || problem?.kind === "offline";

  if (step === "choose") {
    return (
      <FormScreen key={step}>
        {offline ? <OfflineNote>{t("aiAdd.offline")}</OfflineNote> : null}
        <MethodChoice
          method={method}
          onChange={setMethod}
          onContinue={() => {
            if (method === "byHand") router.replace("/medicines/new");
            else setStep(method);
          }}
        />
      </FormScreen>
    );
  }

  return (
    <FormScreen key={step}>
      {offline ? <OfflineNote>{t("aiAdd.offline")}</OfflineNote> : null}
      <TextLink inline label={t("aiAdd.otherMethod")} onPress={chooseAgain} />
      <Text variant="heading">{t(step === "photo" ? "aiAdd.photo" : "aiAdd.describe")}</Text>
      {step === "photo" ? (
        <View className="gap-3">
          <Button
            kind={blocked ? "secondary" : "primary"}
            label={t("aiAdd.takePhoto")}
            disabled={reading}
            onPress={() => void afterNotice(() => void pickPhoto("camera"))}
          />
          <Button
            kind="secondary"
            label={t("aiAdd.choosePhoto")}
            disabled={reading}
            onPress={() => void afterNotice(() => void pickPhoto("library"))}
          />
        </View>
      ) : (
        <DescribeStep
          sentence={sentence}
          onChange={setSentence}
          dictation={dictation}
          onListen={listen}
          reading={reading}
          onContinue={(typed) => void afterNotice(() => read({ text: typed }))}
        />
      )}
      {reading ? <Text variant="quiet">{t("aiAdd.reading")}</Text> : null}
      {shown ? <Text variant="error">{shown}</Text> : null}
      {problem?.kind === "failed" && draftMedicines.variables ? (
        <Button
          kind="secondary"
          label={t("app.retry")}
          disabled={reading}
          onPress={() => draftMedicines.variables && read(draftMedicines.variables)}
        />
      ) : null}
      {problem === null ? null : (
        <Button
          kind={blocked ? "primary" : "secondary"}
          label={t("aiAdd.addManually")}
          onPress={() => router.replace("/medicines/new")}
        />
      )}
    </FormScreen>
  );
}
