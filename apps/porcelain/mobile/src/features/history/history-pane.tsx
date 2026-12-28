import { useAskHistory, useHistory, useIsAsking, useLog } from "@porcelain/client";
import {
  askHistorySchema,
  type AskHistory,
  type HistoryAnswer,
  type TopicDetail,
} from "@porcelain/contracts";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import {
  Button,
  Card,
  Glyph,
  Note,
  Scroll,
  Segments,
  TextField,
  View,
  Words,
} from "../../ui/index.ts";
import { useDates } from "../counts.ts";
import { Failure, Loaded } from "../loaded.tsx";
import { usePlace } from "../topic/place.ts";
import { Answer } from "./answer.tsx";

export function HistoryPane({ detail: { topic } }: { detail: TopicDetail }) {
  return (
    <Scroll paper>
      <Ask topicId={topic.id} />
      <Answers topicId={topic.id} />
      <Commits topicId={topic.id} />
    </Scroll>
  );
}

function Ask({ topicId }: { topicId: string }) {
  const { t } = useLanguage();
  const ask = useAskHistory(topicId);
  const asking = useIsAsking(topicId);
  const { choose } = usePlace();
  const [mode, setMode] = useState<AskHistory["mode"]>("why");
  const [question, setQuestion] = useState("");
  const { data: ready } = askHistorySchema.safeParse({ mode, question });
  return (
    <View gap="regular">
      <Segments
        tall
        label={t("history.mode")}
        value={mode}
        onChange={setMode}
        options={[
          { value: "why", label: t("history.why") },
          { value: "how", label: t("history.how") },
        ]}
      />
      <TextField
        label={t("history.question")}
        placeholder={t(`history.example.${mode}`)}
        lines="wrap"
        value={question}
        onChange={setQuestion}
      />
      {ask.isError ? (
        <Note>
          <Failure error={ask.error} />
        </Note>
      ) : null}
      <Button
        label={t("history.askButton")}
        disabled={!ready}
        loading={asking}
        onPress={() => {
          if (!ready) return;
          ask.mutate(ready, {
            onSuccess: ({ id }) => {
              setQuestion("");
              choose({ answer: id });
            },
          });
        }}
      />
      {asking ? (
        <Words size="small" tone="quiet" center live>
          {t("history.asking")}
        </Words>
      ) : null}
    </View>
  );
}

function Answers({ topicId }: { topicId: string }) {
  const { t } = useLanguage();
  const { target, choose } = usePlace();
  const { data: history } = useHistory(topicId);
  if (!history || history.length === 0) return null;
  return (
    <View gap="small">
      <Words size="large" face="heading" heading>
        {t("phone.questions")}
      </Words>
      {history.map((answer: HistoryAnswer) => {
        const open = answer.id === target.answer;
        return (
          <View key={answer.id}>
            <Card
              look="plain"
              label={answer.question}
              open={open}
              onPress={() => choose(open ? {} : { answer: answer.id })}
            >
              <View layout="top" gap="regular">
                <View fill>
                  <Words face={open ? "strong" : "plain"}>{answer.question}</Words>
                </View>
                <Glyph name={open ? "down" : "next"} size={18} tone="quiet" />
              </View>
            </Card>
            {open ? <Answer answer={answer} /> : null}
          </View>
        );
      })}
    </View>
  );
}

function Commits({ topicId }: { topicId: string }) {
  const { t } = useLanguage();
  const { target, prove, beside } = usePlace();
  const dates = useDates();
  const log = useLog(topicId);
  return (
    <View gap="small">
      <Words size="large" face="heading" heading>
        {t("history.commits")}
      </Words>
      <Loaded query={log}>
        {({ pages }) => (
          <>
            {pages
              .flatMap(({ commits }) => commits)
              .map(({ sha, subject, author, authoredAt }) => (
                <Card
                  key={sha}
                  look={beside && target.commit === sha ? "chosen" : "plain"}
                  label={subject}
                  onPress={() => prove({ commit: sha })}
                >
                  <Words face="strong" lines={2}>
                    {subject}
                  </Words>
                  <View layout="row" gap="regular">
                    <Words size="tiny" face="mono" tone="quiet">
                      {sha.slice(0, 7)}
                    </Words>
                    <View fill>
                      <Words size="tiny" tone="quiet" lines={1}>
                        {author}
                      </Words>
                    </View>
                    <Words size="tiny" tone="quiet">
                      {dates.day(authoredAt)}
                    </Words>
                  </View>
                </Card>
              ))}
            {log.hasNextPage ? (
              <Button
                kind="secondary"
                label={t("history.more")}
                loading={log.isFetchingNextPage}
                onPress={() => void log.fetchNextPage()}
              />
            ) : null}
          </>
        )}
      </Loaded>
    </View>
  );
}
