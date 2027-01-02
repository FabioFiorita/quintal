import {
  canFollow,
  comparisonOf,
  type Goal,
  starterWords,
  threadFor,
  useStartThread,
  useThreadStarter,
} from "@porcelain/client";
import type { Pattern, Reading, ThreadStarter } from "@porcelain/contracts";
import { useState } from "react";
import { ActionScreen, Choice, MainAction, Text, TextField, useLanguage } from "../../ui/index.ts";
import { Failure, Loaded, NothingHere } from "../loaded.tsx";
import { usePatternHere, usePatternsPlace } from "./place.ts";

export function StartThreadScreen() {
  const { t } = useLanguage();
  const { projectId } = usePatternsPlace();
  const { shown } = usePatternHere();
  return (
    <Loaded query={useThreadStarter(projectId)}>
      {(starter) =>
        shown && starter ? (
          <StartThread {...shown} starter={starter} />
        ) : (
          <NothingHere title={t("failure.notFound")} />
        )
      }
    </Loaded>
  );
}

function StartThread({
  reading,
  pattern,
  starter,
}: {
  reading: Reading;
  pattern: Pattern;
  starter: NonNullable<ThreadStarter>;
}) {
  const language = useLanguage();
  const { t } = language;
  const { projectId, way, path, besidePath, back } = usePatternsPlace();
  const [goal, setGoal] = useState<Goal>("look");
  const [written, write] = useState<Partial<Record<Goal, string>>>({});
  const { mutate, data: started, error, isPending } = useStartThread(projectId);
  const { side, beside } = comparisonOf(t, pattern, way);
  const thread = threadFor(language, reading, pattern, goal, {
    side: { ...side, path: path ?? side.path },
    beside: beside && { ...beside, path: besidePath ?? beside.path },
  });
  const text = written[goal] ?? thread.text;
  if (started) {
    return (
      <ActionScreen>
        <Text live>{t("patterns.thread.started")}</Text>
        <MainAction label={t("app.close")} onPress={back} />
      </ActionScreen>
    );
  }
  return (
    <ActionScreen>
      <Text variant="quiet">{starterWords(t, starter)}</Text>
      {canFollow(pattern, side.way) ? (
        <Choice
          label={t("patterns.goal")}
          value={goal}
          options={[
            { value: "look", label: t("patterns.goal.look") },
            { value: "match", label: t("patterns.goal.match") },
          ]}
          onChange={setGoal}
        />
      ) : null}
      <TextField
        label={t("patterns.thread.message")}
        lines="paragraph"
        value={text}
        onChange={(next) => write({ ...written, [goal]: next })}
      />
      {error ? <Failure error={error} /> : null}
      <MainAction
        label={t("patterns.thread.start")}
        problem={started === false ? t("patterns.thread.failed") : undefined}
        disabled={text.trim() === ""}
        loading={isPending}
        onPress={() => mutate({ ...thread, text: text.trim() })}
      />
    </ActionScreen>
  );
}
