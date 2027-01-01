import {
  inbox,
  isArchived,
  newsMarks,
  topicTitle,
  useArchiveAll,
  useJustArchived,
} from "@porcelain/client";
import type { ListedTopic, Project } from "@porcelain/contracts";
import { useState, type ReactNode } from "react";
import { useRouter } from "expo-router";
import { Pressable, View } from "react-native";
import {
  Button,
  EmptyState,
  FoldRow,
  Icon,
  Pill,
  Rows,
  StatusMark,
  StatusText,
  SwipeRow,
  Text,
  useLanguage,
} from "../../ui/index.ts";
import { useArchiving } from "../archive.ts";
import { useDeleting } from "../delete-review.ts";
import { useUnfinished } from "../comments/drafts.ts";
import { useCommentSheet } from "../comments/open-comment.ts";
import { Unfinished } from "../comments/unfinished.tsx";
import { useCounts } from "../counts.ts";
import { Failure } from "../loaded.tsx";
import { usePullRequestLook } from "../pull-request.ts";

export function TopicList({
  projects,
  topics,
  open,
  onOpen,
}: {
  projects: readonly Project[];
  topics: readonly ListedTopic[];
  open?: string | undefined;
  onOpen: (topicId: string) => void;
}) {
  const { t } = useLanguage();
  const [justArchived, setJustArchived] = useJustArchived();
  if (topics.length === 0) {
    return <EmptyState title={t("home.none")} hint={t("home.none.phone")} />;
  }
  const names = new Map(projects.map(({ id, name }) => [id, name]));
  const { open: unmerged, merged, archived } = inbox(topics, justArchived);
  const rows = (shown: readonly ListedTopic[]) =>
    shown.map((topic) => (
      <TopicRow
        key={topic.id}
        topic={topic}
        project={names.size > 1 ? names.get(topic.projectId) : undefined}
        selected={topic.id === open}
        justArchived={topic.id === justArchived}
        onArchive={() => setJustArchived(topic.id)}
        onOpen={() => onOpen(topic.id)}
      />
    ));
  return (
    <>
      {unmerged.length > 0 ? <Rows>{rows(unmerged)}</Rows> : null}
      {merged.length > 0 ? <Merged topics={merged}>{rows(merged)}</Merged> : null}
      {archived.length > 0 ? <Archived topics={archived} open={open} rows={rows} /> : null}
    </>
  );
}

function Merged({ topics, children }: { topics: readonly ListedTopic[]; children: ReactNode }) {
  const { t } = useLanguage();
  const { mutate, isPending, error } = useArchiveAll();
  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between pl-3">
        <Text variant="section">{t("sidebar.merged")}</Text>
        <Button
          kind="secondary"
          size="compact"
          label={t("archive.all")}
          loading={isPending}
          onPress={() => mutate(topics.map(({ id }) => id))}
        />
      </View>
      {error ? <Failure error={error} /> : null}
      <Rows>{children}</Rows>
    </View>
  );
}

function Archived({
  topics,
  open,
  rows,
}: {
  topics: readonly ListedTopic[];
  open: string | undefined;
  rows: (shown: readonly ListedTopic[]) => ReactNode;
}) {
  const { t } = useLanguage();
  const { format } = useCounts();
  const [shown, setShown] = useState(false);
  const count = format(topics.length);
  return (
    <Rows>
      <FoldRow
        label={`${t("archive.title")}, ${count}`}
        open={shown}
        onPress={() => setShown(!shown)}
      >
        <Icon name="archive" size={18} tone="quiet" />
        <View className="flex-1">
          <Text variant="quiet">{t("archive.title")}</Text>
        </View>
        <Text variant="quiet">{count}</Text>
      </FoldRow>
      {rows(shown ? topics : topics.filter(({ id }) => id === open))}
    </Rows>
  );
}

const isBeingPrepared = (topic: ListedTopic) => topic.draft && !topic.merged && !isArchived(topic);

function TopicRow({
  topic,
  project,
  selected,
  justArchived,
  onArchive,
  onOpen,
}: {
  topic: ListedTopic;
  project: string | undefined;
  selected: boolean;
  justArchived: boolean;
  onArchive: () => void;
  onOpen: () => void;
}) {
  const { t } = useLanguage();
  const router = useRouter();
  const { title, branch, prNumber, labels } = topic;
  const { tone, says } = usePullRequestLook(topic, topic.merged);
  const counts = useCounts();
  const alerts = topic.alerts > 0 ? counts.alerts(topic.alerts) : undefined;
  const { read } = useCommentSheet();
  const news = newsMarks(useLanguage(), [topic]);
  const unfinished = useUnfinished(topic.id).length > 0;
  const archiving = useArchiving(topic);
  const { archived, working, failed, does } = archiving;
  const remove = useDeleting(topic);
  const archive = () => {
    if (!archived) onArchive();
    archiving.change();
  };
  const draft = isBeingPrepared(topic) ? t("sidebar.draft") : undefined;
  const asks = working || failed || (archived && justArchived);
  const reference = prNumber ? `#${prNumber}` : branch;
  return (
    <SwipeRow
      actions={[
        {
          label: t("labels.title"),
          onPress: () =>
            router.navigate({
              pathname: "/topics/[topicId]/labels",
              params: { topicId: topic.id },
            }),
        },
        { label: does, onPress: archive },
        ...(archived ? [{ label: t("delete.open"), danger: true, onPress: remove }] : []),
      ]}
    >
      <View className="border-b border-border bg-card">
        <View className={selected ? "bg-selected/10 dark:bg-selected/15" : ""}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={[title, project, says, alerts, draft, ...labels]
              .filter(Boolean)
              .join(", ")}
            accessibilityState={{ selected }}
            onPress={onOpen}
            className="min-h-14 flex-row gap-2.5 px-3 py-3 active:bg-muted"
          >
            <View className="w-4.5 pt-0.5">{alerts ? <StatusMark mark="alert" /> : null}</View>
            <View className="flex-1 gap-0.5">
              <View className="flex-row items-center justify-between gap-3">
                {project ? (
                  <View className="shrink">
                    <Text variant="quiet" lines={1}>
                      {project}
                    </Text>
                  </View>
                ) : null}
                {reference ? (
                  <View className="shrink">
                    {tone ? (
                      <StatusText tone={tone} lines={1}>
                        {reference}
                      </StatusText>
                    ) : (
                      <Text variant="code" lines={1} cut="middle">
                        {reference}
                      </Text>
                    )}
                  </View>
                ) : null}
              </View>
              <Text lines={3}>{topicTitle(topic)}</Text>
              {alerts ? <StatusText tone="amber">{alerts}</StatusText> : null}
              {draft ? <Text variant="quiet">{draft}</Text> : null}
              <Labels labels={labels} />
            </View>
          </Pressable>
          {news.length > 0 || unfinished || asks ? (
            <View className="flex-row flex-wrap items-center gap-2 pr-3 pb-3 pl-10">
              {asks ? <ArchiveAgain topic={topic} archiving={archiving} onPress={archive} /> : null}
              {news.map(({ kind, words }) => (
                <Pill
                  key={kind}
                  icon={kind === "answered" ? "comment" : "alert"}
                  iconTone="amber"
                  label={words}
                  accessibilityLabel={`${words}: ${title}`}
                  onPress={() => read(topic.id, topic.news[kind])}
                />
              ))}
              <Unfinished topicId={topic.id} />
            </View>
          ) : null}
        </View>
      </View>
    </SwipeRow>
  );
}

function Labels({ labels }: { labels: readonly string[] }) {
  if (labels.length === 0) return null;
  return (
    <View className="flex-row flex-wrap gap-1.5 pt-1">
      {labels.map((label) => (
        <View key={label} className="max-w-full rounded-md bg-pick px-2 py-0.5">
          <Text variant="label" lines={1}>
            {label}
          </Text>
        </View>
      ))}
    </View>
  );
}

function ArchiveAgain({
  topic,
  archiving: { archived, working, failed, icon, does },
  onPress,
}: {
  topic: ListedTopic;
  archiving: ReturnType<typeof useArchiving>;
  onPress: () => void;
}) {
  const { t } = useLanguage();
  const words = failed ? t("app.retry") : archived ? t("archive.undo") : does;
  return (
    <>
      {archived ? (
        <Text variant="quiet" live>
          {t("archive.done")}
        </Text>
      ) : null}
      <Pill
        icon={icon}
        iconTone={failed ? "amber" : undefined}
        label={words}
        accessibilityLabel={`${words}: ${topic.title}`}
        loading={working}
        onPress={onPress}
      />
    </>
  );
}
