import { useIsOffline } from "@capshug/client";
import { useDictation } from "@quintal/integrations/speech/dictation";
import { useState } from "react";
import { useIntegrations } from "../../integrations/provider.ts";
import { ActionScreen, OfflineNote, useLanguage } from "../../ui/index.ts";
import { DescribeStep } from "./describe-step.tsx";
import { useAiNotice } from "./notice.ts";
import { speechProblem } from "./problems.ts";
import { ReadingPanel } from "./reading-panel.tsx";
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

  if (drafts.showsReading && drafts.source !== undefined) {
    return (
      <ActionScreen>
        <ReadingPanel source={drafts.source} done={drafts.done} />
      </ActionScreen>
    );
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
        blocked={isBlocked(drafts.problem)}
        onContinue={(typed) =>
          void afterNotice(() => {
            dictation.stop();
            drafts.read({ text: typed }, spoken ? "voice" : "text");
          })
        }
      />
      <ReadingStatus shown={shown} problem={drafts.problem} onRetry={drafts.retry} />
    </ActionScreen>
  );
}
