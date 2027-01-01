import {
  changeWords,
  useAskForReview,
  useProjects,
  useWithoutReview,
  type WithoutReview as Waiting,
} from "@porcelain/client";
import { useState } from "react";
import { View } from "react-native";
import { Button, FoldRow, Icon, Menu, Pill, Rows, Text, useLanguage } from "../../ui/index.ts";
import { useCounts } from "../counts.ts";
import { Failure } from "../loaded.tsx";

export function WithoutReview({ onOpen }: { onOpen: (topicId: string) => void }) {
  const { t } = useLanguage();
  const { format } = useCounts();
  const namesProject = (useProjects().data ?? []).length > 1;
  const { waiting, missesGitHub } = useWithoutReview();
  const [open, setOpen] = useState(false);
  if (waiting.length === 0) return null;
  const count = format(waiting.length);
  return (
    <Rows>
      <FoldRow label={`${t("ask.without")}, ${count}`} open={open} onPress={() => setOpen(!open)}>
        <Icon name="pullRequest" size={18} tone="quiet" />
        <View className="flex-1">
          <Text>{t("ask.without")}</Text>
        </View>
        <Text variant="quiet">{count}</Text>
      </FoldRow>
      {open && missesGitHub ? (
        <View className="border-b border-border py-3 pr-3 pl-10">
          <Text variant="quiet">{t("ask.noGitHub")}</Text>
        </View>
      ) : null}
      {open
        ? waiting.map((one) => (
            <Change
              key={`${one.project.id} ${one.change.branch}`}
              waiting={one}
              namesProject={namesProject}
              onOpen={onOpen}
            />
          ))
        : null}
    </Rows>
  );
}

function Change({
  waiting: { project, change },
  namesProject,
  onOpen,
}: {
  waiting: Waiting;
  namesProject: boolean;
  onOpen: (topicId: string) => void;
}) {
  const { t } = useLanguage();
  const [chosen, choose] = useState<string>();
  const { mutateAsync, isPending, error } = useAskForReview(project.id);
  const { branch, title, prNumber, draft } = change;
  const { threadId, builtBy, choices, action } = changeWords(t, change, chosen);
  const ask = () =>
    void mutateAsync({ branch, threadId }).then(
      ({ topicId }) => onOpen(topicId),
      () => {},
    );
  const thread = `${t("ask.thread")}: ${builtBy}`;
  return (
    <View className="gap-2 border-b border-border py-3 pr-3 pl-10">
      <View className="gap-0.5">
        <View className="flex-row items-center justify-between gap-3">
          {namesProject ? (
            <View className="shrink">
              <Text variant="quiet" lines={1}>
                {project.name}
              </Text>
            </View>
          ) : null}
          <View className={prNumber ? "" : "shrink"}>
            <Text variant="code" lines={1} cut="middle">
              {prNumber ? `#${prNumber}` : branch}
            </Text>
          </View>
        </View>
        <Text lines={3}>{title}</Text>
        {draft ? <Text variant="quiet">{t("ask.draft")}</Text> : null}
      </View>
      {choices.length > 1 ? (
        <Menu
          label={thread}
          title={t("ask.thread")}
          sections={[
            {
              key: "threads",
              options: choices.map(({ id, name }) => ({
                label: name,
                selected: id === threadId,
                onPress: () => choose(id),
              })),
            },
          ]}
        >
          {(open) => (
            <View className="self-start">
              <Pill icon="down" label={builtBy ?? ""} accessibilityLabel={thread} onPress={open} />
            </View>
          )}
        </Menu>
      ) : null}
      {error ? <Failure error={error} /> : null}
      <View className="self-start">
        <Button
          kind="secondary"
          size="compact"
          label={action}
          accessibilityLabel={`${action}: ${title}`}
          loading={isPending}
          onPress={ask}
        />
      </View>
    </View>
  );
}
