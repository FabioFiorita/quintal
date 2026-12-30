import { linesAt, requestFor, useProjects } from "@porcelain/client";
import { nameOf, type SampleComment } from "@porcelain/contracts";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { useLanguage } from "../../language.ts";
import {
  Bar,
  Button,
  copyToPhone,
  Even,
  IconButton,
  Row,
  Rows,
  Text,
  useAskFirst,
} from "../../ui/index.ts";
import { useCounts } from "../counts.ts";
import { useSampleComments } from "./kept-comments.ts";
import { useSamplesPlace } from "./place.ts";
import { useReachWords } from "./reach.tsx";

export function useSampleNote() {
  const reachOf = useReachWords();
  return (comment: SampleComment) => `${nameOf(linesAt(comment))}, ${reachOf(comment.alike)}`;
}

export function YourComments() {
  const { t } = useLanguage();
  const { projectId, openFile } = useSamplesPlace();
  const { comments, remove } = useSampleComments(projectId);
  const noteOf = useSampleNote();
  if (comments.length === 0) return null;
  return (
    <Rows title={t("samples.comments.title")}>
      {comments.map((comment) => {
        const { id, area, part, path, body } = comment;
        return (
          <Row key={id}>
            <Pressable
              accessibilityRole="button"
              onPress={() => openFile({ area, part, path, comment: id })}
              className="flex-1 py-2"
            >
              <Text>{body}</Text>
              <Text variant="quiet">{noteOf(comment)}</Text>
            </Pressable>
            <IconButton
              icon="close"
              tone="quiet"
              label={`${t("samples.comments.remove")}: ${body}`}
              onPress={() => remove(id)}
            />
          </Row>
        );
      })}
    </Rows>
  );
}

export function CopyComments() {
  const { t } = useLanguage();
  const counts = useCounts();
  const ask = useAskFirst();
  const { projectId } = useSamplesPlace();
  const { comments, clear } = useSampleComments(projectId);
  const project = useProjects().data?.find(({ id }) => id === projectId)?.name ?? "";
  const [copied, setCopied] = useState("");
  if (comments.length === 0) return null;
  const words = requestFor(t, project, comments);
  const count = counts.sampleComments(comments.length);
  return (
    <Bar>
      <View>
        <Text variant="label">{count}</Text>
        <Text variant="quiet">{t("samples.comments.how")}</Text>
      </View>
      <Even>
        <Button
          kind="secondary"
          size="compact"
          label={t("samples.comments.clear")}
          onPress={() =>
            ask(count, undefined, {
              label: t("samples.comments.clear"),
              danger: true,
              onPress: clear,
            })
          }
        />
        <Button
          size="compact"
          label={t(copied === words ? "send.copied" : "samples.comments.copy")}
          onPress={() => void copyToPhone(words).then((done) => setCopied(done ? words : ""))}
        />
      </Even>
    </Bar>
  );
}
