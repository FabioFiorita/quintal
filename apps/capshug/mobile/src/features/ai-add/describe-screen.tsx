import { useIsOffline } from "@capshug/client";
import { useDictation } from "@quintal/integrations/speech/dictation";
import { useState } from "react";
import { useIntegrations } from "../../integrations/provider.ts";
import { ActionScreen, OfflineNote, useLanguage } from "../../ui/index.ts";
import { DescribeStep } from "./describe-step.tsx";
import { useAiNotice } from "./notice.ts";
import { speechProblem } from "./problems.ts";
import { isBlocked, ReadingStatus, useDraftReading } from "./reading.tsx";

export function DescribeScreen() {
  const { t, locale } = useLanguage();
  const offline = useIsOffline();
  const { speech } = useIntegrations();
  const dictation = useDictation(speech, locale);
  const afterNotice = useAiNotice();
  const drafts = useDraftReading();
  const [sentence, setSentence] = useState("");
  const [spoken, setSpoken] = useState(false);
  const shown =
    drafts.notice ??
    drafts.problem?.message ??
    (dictation.problem && speechProblem(t, dictation.problem));

  function listen() {
    drafts.clear();
    dictation.start((text) => {
      setSentence(text);
      setSpoken(true);
    });
  }

  return (
    <ActionScreen>
      {offline ? <OfflineNote>{t("aiAdd.offline")}</OfflineNote> : null}
      <DescribeStep
        sentence={sentence}
        onChange={(typed) => {
          setSentence(typed);
          if (typed.trim() === "") setSpoken(false);
        }}
        dictation={dictation}
        onListen={listen}
        reading={drafts.reading}
        blocked={isBlocked(drafts.problem)}
        onContinue={(typed) =>
          void afterNotice(() => {
            dictation.stop();
            drafts.read({ text: typed }, spoken ? "voice" : "text");
          })
        }
      />
      <ReadingStatus
        reading={drafts.reading}
        shown={shown}
        problem={drafts.problem}
        onRetry={drafts.retry}
      />
    </ActionScreen>
  );
}
