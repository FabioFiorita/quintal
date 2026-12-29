import {
  distinctTitles,
  isArchived,
  newsMarks,
  reviewFirst,
  topicMark,
  useJustArchived,
  useUnfolded,
} from "@porcelain/client";
import type { ListedTopic, Project } from "@porcelain/contracts";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { claimMarks } from "./claim-marks.ts";
import { useLanguage } from "../../language.ts";
import {
  Card,
  EmptyState,
  Groove,
  Icon,
  Pill,
  SideRow,
  StatusText,
  SwipeRow,
  Text,
} from "../../ui/index.ts";
import { useArchiving } from "../archive.ts";
import { useUnfinished } from "../comments/drafts.ts";
import { useCommentSheet } from "../comments/open-comment.ts";
import { Unfinished } from "../comments/unfinished.tsx";
import { useCounts } from "../counts.ts";
import { waitingIn } from "./order.ts";

export function TopicList({
  projects,
  topics,
  open,
  compact = false,
  onOpen,
}: {
  projects: readonly Project[];
  topics: readonly ListedTopic[];
  open?: string | undefined;
  compact?: boolean;
  onOpen: (topicId: string) => void;
}) {
  const { t } = useLanguage();
  const [justArchived, setJustArchived] = useJustArchived();
  if (projects.length === 0) {
    return <EmptyState title={t("home.none")} hint={t("home.none.phone")} />;
  }
  return projects.map((project) => {
    const inside = reviewFirst(topics.filter(({ projectId }) => projectId === project.id));
    const current = inside.filter((topic) => !isArchived(topic) || topic.id === justArchived);
    const cards = (shown: readonly ListedTopic[]) => {
      const titles = distinctTitles(shown);
      return shown.map((topic) => (
        <TopicCard
          key={topic.id}
          topic={topic}
          name={titles.get(topic.id)}
          compact={compact}
          selected={topic.id === open}
          justArchived={topic.id === justArchived}
          onArchive={() => setJustArchived(topic.id)}
          onOpen={() => onOpen(topic.id)}
        />
      ));
    };
    return (
      <View key={project.id} className={compact ? "gap-0.5" : "gap-2.5"}>
        <View className={compact ? "px-2 pt-2" : ""}>
          <Text variant={compact ? "section" : "heading"} lines={1}>
            {project.name}
          </Text>
          {inside.length === 0 ? <Text variant="quiet">{t("home.none")}</Text> : null}
        </View>
        {cards(current)}
        <Archived
          projectId={project.id}
          topics={inside.filter((topic) => !current.includes(topic))}
          open={open}
          cards={cards}
        />
      </View>
    );
  });
}

function Archived({
  projectId,
  topics,
  open,
  cards,
}: {
  projectId: string;
  topics: readonly ListedTopic[];
  open: string | undefined;
  cards: (shown: readonly ListedTopic[]) => ReactNode;
}) {
  const { t } = useLanguage();
  const { format } = useCounts();
  const { unfolded, fold } = useUnfolded();
  if (topics.length === 0) return null;
  const key = `archive ${projectId}`;
  const shown = unfolded.has(key);
  const count = format(topics.length);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t("archive.title")}, ${count}`}
        accessibilityState={{ expanded: shown }}
        onPress={() => fold(key)}
        className="min-h-12 flex-row items-center gap-3 rounded-2xl px-2 py-1.5 active:bg-muted"
      >
        <Icon name="archive" tone="quiet" />
        <View className="flex-1">
          <Text variant="quiet">{t("archive.title")}</Text>
        </View>
        <Text variant="quiet">{count}</Text>
        <Icon name={shown ? "down" : "next"} size={18} tone="quiet" />
      </Pressable>
      {cards(shown ? topics : topics.filter(({ id }) => id === open))}
    </>
  );
}

function TopicCard({
  topic,
  name,
  compact,
  selected,
  justArchived,
  onArchive,
  onOpen,
}: {
  topic: ListedTopic;
  name: { shared: string; own: string } | undefined;
  compact: boolean;
  selected: boolean;
  justArchived: boolean;
  onArchive: () => void;
  onOpen: () => void;
}) {
  const { title, branch, prNumber, claims } = topic;
  const marks = topicMark(topic) ? claimMarks(claims) : [];
  const notes = useNotes(topic);
  const words = notes.map(({ text }) => text);
  const { read } = useCommentSheet();
  const news = newsMarks(useLanguage(), [topic]);
  const unfinished = useUnfinished(topic.id).length > 0;
  const archiving = useArchiving(topic);
  const { archived, working, failed, does } = archiving;
  const archive = () => {
    if (!archived) onArchive();
    archiving.change();
  };
  const asks = working || failed || (archived && justArchived);
  const label = [title, ...words].join(", ");
  const { shared, own } = name ?? { shared: "", own: title };
  const foot =
    news.length > 0 || unfinished || asks ? (
      <>
        {asks ? <ArchiveAgain topic={topic} archiving={archiving} onPress={archive} /> : null}
        {news.map(({ kind, words: said }) => (
          <Pill
            key={kind}
            icon={kind === "answered" ? "comment" : "alert"}
            iconColor="accent-amber-ink"
            label={said}
            accessibilityLabel={`${said}: ${title}`}
            onPress={() => read(topic.id, topic.news[kind])}
          />
        ))}
        <Unfinished topicId={topic.id} />
      </>
    ) : null;
  return (
    <SwipeRow actions={[{ label: does, onPress: archive }]}>
      {compact ? (
        <View className="bg-background">
          <SideRow
            title={title}
            titleLines={2}
            detail={<Notes notes={notes} />}
            label={label}
            selected={selected}
            onPress={onOpen}
          />
          {foot ? <View className="flex-row flex-wrap gap-2 px-2 pb-2">{foot}</View> : null}
        </View>
      ) : (
        <Card label={label} onPress={onOpen} foot={foot}>
          <Text variant="heading" lines={3}>
            {shared ? <Text variant="quiet">{`${shared} `}</Text> : null}
            {own}
          </Text>
          <Branch branch={branch} prNumber={prNumber} />
          {marks.length > 0 ? <Groove marks={marks} label={words.join(", ")} /> : null}
          <Notes notes={notes} />
        </Card>
      )}
    </SwipeRow>
  );
}

function Notes({ notes }: { notes: readonly Note[] }) {
  if (notes.length === 0) return null;
  return (
    <View className="flex-row flex-wrap items-center gap-x-3">
      {notes.map(({ text, tone }) =>
        tone ? (
          <StatusText key={text} tone={tone}>
            {text}
          </StatusText>
        ) : (
          <Text key={text} variant="quiet">
            {text}
          </Text>
        ),
      )}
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
        iconColor={failed ? "accent-amber-ink" : undefined}
        label={words}
        accessibilityLabel={`${words}: ${topic.title}`}
        loading={working}
        onPress={onPress}
      />
    </>
  );
}

function useNotes(topic: ListedTopic): readonly Note[] {
  const { t } = useLanguage();
  const counts = useCounts();
  const doubts = topic.claims.doubt;
  const waiting = waitingIn(topic);
  const merged = topic.merged && !isArchived(topic) ? [{ text: t("archive.merged") }] : [];
  if (!topicMark(topic)) return merged;
  if (doubts + waiting === 0) {
    return [{ text: t("sidebar.allProven"), tone: "celadon" }, ...merged];
  }
  return [
    ...(doubts > 0 ? [{ text: counts.marks("doubt", doubts), tone: "amber" } as const] : []),
    ...(waiting > 0 ? [{ text: counts.notChecked(waiting) }] : []),
    ...merged,
  ];
}

type Note = { text: string; tone?: "amber" | "celadon" };

function Branch({ branch, prNumber }: { branch: string | null; prNumber: number | null }) {
  return (
    <View className="flex-row items-center gap-2">
      {branch ? (
        <>
          <Icon name="branch" size={14} tone="quiet" />
          <View className="flex-1">
            <Text variant="code" lines={1} cut="middle">
              {branch}
            </Text>
          </View>
        </>
      ) : null}
      {prNumber ? <Text variant="code">{`#${prNumber}`}</Text> : null}
    </View>
  );
}
