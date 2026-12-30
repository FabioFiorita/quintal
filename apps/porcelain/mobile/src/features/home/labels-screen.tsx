import { labelsIn, useLabel, useTopics } from "@porcelain/client";
import type { ListedTopic } from "@porcelain/contracts";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import { FormScreen, IconButton, MultiChoice, Text, TextField } from "../../ui/index.ts";
import { Failure, Loaded, NothingHere } from "../loaded.tsx";

export function LabelsScreen() {
  const { t } = useLanguage();
  const { topicId } = useLocalSearchParams<{ topicId: string }>();
  return (
    <Loaded query={useTopics()}>
      {(topics) => {
        const topic = topics.find(({ id }) => id === topicId);
        if (!topic) return <NothingHere title={t("failure.notFound")} />;
        return <Labels topic={topic} known={labelsIn(topics)} />;
      }}
    </Loaded>
  );
}

const longest = 40;

function Labels({ topic, known }: { topic: ListedTopic; known: readonly string[] }) {
  const { t } = useLanguage();
  const { mutate, isPending, variables, error } = useLabel(topic.id);
  const [words, setWords] = useState("");
  const labels = isPending ? variables : topic.labels;
  const wanted = words.trim();
  const add = () => {
    if (wanted === "") return;
    setWords("");
    mutate([...labels, wanted]);
  };
  const options = [...new Set([...known, ...labels])];
  return (
    <FormScreen>
      <Text variant="name">{topic.title}</Text>
      {options.length > 0 ? (
        <MultiChoice
          label={t("labels.title")}
          options={options.map((value) => ({ value, label: value }))}
          value={labels}
          onChange={(next) => mutate(next)}
        />
      ) : null}
      <TextField
        label={t("labels.name")}
        value={words}
        onChange={(next) => setWords(next.slice(0, longest))}
        onSubmit={add}
        trailing={
          <IconButton
            icon="submit"
            size="inset"
            kind="primary"
            label={t("labels.add")}
            disabled={wanted === ""}
            onPress={add}
          />
        }
      />
      <Text variant="quiet">{t("labels.body")}</Text>
      {error ? <Failure error={error} /> : null}
    </FormScreen>
  );
}
