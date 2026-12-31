import {
  changeWords,
  useAskForReview,
  useProjectAccount,
  useUnreviewed,
  useWhenToAsk,
} from "@porcelain/client";
import type { Unreviewed, UnreviewedChange } from "@porcelain/contracts";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState, type ComponentProps } from "react";
import { View } from "react-native";
import {
  Button,
  Choice,
  EmptyState,
  Menu,
  Notice,
  Pill,
  Scroll,
  Text,
  useLanguage,
} from "../../ui/index.ts";
import { useDates } from "../counts.ts";
import { Facts } from "../facts.tsx";
import { SidebarButton } from "../home/with-sidebar.tsx";
import { LiveNote } from "../live-note.tsx";
import { Failure, Loaded } from "../loaded.tsx";
import { ProjectChoice } from "../project-choice.tsx";
import { Titled } from "../settings/titled.tsx";

export function AskScreen() {
  const router = useRouter();
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  const unreviewed = useUnreviewed(projectId);
  return (
    <>
      <SidebarButton />
      <Scroll key={projectId} refresh={unreviewed.refetch}>
        <LiveNote />
        <ProjectChoice
          projectId={projectId}
          onChoose={(next) => router.setParams({ projectId: next })}
        />
        <ProjectSettings projectId={projectId} />
        <Loaded query={unreviewed}>
          {(found) => <Waiting projectId={projectId} found={found} />}
        </Loaded>
      </Scroll>
    </>
  );
}

function ProjectSettings({ projectId }: { projectId: string }) {
  const { t } = useLanguage();
  return (
    <>
      <Setting setting={useWhenToAsk(t, projectId)} />
      <Setting setting={useProjectAccount(t, projectId)} />
    </>
  );
}

function Setting<Value extends string>({
  setting,
}: {
  setting:
    | { choice: ComponentProps<typeof Choice<Value>>; body: string; error: unknown }
    | undefined;
}) {
  if (!setting) return null;
  const { choice, body, error } = setting;
  return (
    <>
      <Titled title={choice.label} note={body}>
        <Choice {...choice} />
      </Titled>
      {error ? <Failure error={error} /> : null}
    </>
  );
}

function Waiting({
  projectId,
  found: { changes, askedGitHub },
}: {
  projectId: string;
  found: Unreviewed;
}) {
  const { t } = useLanguage();
  return (
    <>
      {askedGitHub ? null : (
        <Notice>
          <Text>{t("ask.noGitHub")}</Text>
        </Notice>
      )}
      {changes.length === 0 ? (
        <EmptyState title={t("ask.empty")} hint={t("ask.empty.body")} />
      ) : (
        <View className="gap-3">
          <View className="px-3">
            <Text variant="quiet">{t("ask.body")}</Text>
          </View>
          {changes.map((change) => (
            <Change key={change.branch} projectId={projectId} change={change} />
          ))}
        </View>
      )}
    </>
  );
}

function Change({ projectId, change }: { projectId: string; change: UnreviewedChange }) {
  const { t } = useLanguage();
  const dates = useDates();
  const router = useRouter();
  const [chosen, choose] = useState<string>();
  const { mutateAsync, isPending, error } = useAskForReview(projectId);
  const { branch, title, prNumber, draft, createdAt } = change;
  const { threadId, builtBy, choices, action } = changeWords(t, change, chosen);
  const about = [
    prNumber ? `#${prNumber}` : branch,
    ...(draft ? [t("ask.draft")] : []),
    dates.day(createdAt),
  ];
  const ask = () =>
    void mutateAsync({ branch, threadId }).then(
      ({ topicId }) => router.navigate({ pathname: "/topics/[topicId]", params: { topicId } }),
      () => {},
    );
  const thread = `${t("ask.thread")}: ${builtBy}`;
  return (
    <View className="gap-3 rounded-2xl border border-border bg-card px-4 py-3">
      <View className="gap-1">
        <Text variant="label">{title}</Text>
        <Facts facts={about} />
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
              <Pill icon="down" label={builtBy} accessibilityLabel={thread} onPress={open} />
            </View>
          )}
        </Menu>
      ) : (
        <Text variant="quiet">{builtBy}</Text>
      )}
      {error ? <Failure error={error} /> : null}
      <Button kind="secondary" label={action} loading={isPending} onPress={ask} />
    </View>
  );
}
