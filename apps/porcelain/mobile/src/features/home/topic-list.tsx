import {
  distinctTitles,
  isArchived,
  newsMarks,
  reviewFirst,
  useJustArchived,
  useUnfolded,
} from "@porcelain/client";
import type { ListedTopic, Project } from "@porcelain/contracts";
import type { ReactNode } from "react";
import { claimMarks } from "./claim-marks.ts";
import { useLanguage } from "../../language.ts";
import { Badge, Card, Glyph, Groove, Quiet, SwipeRow, View, Words } from "../../ui/index.ts";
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
    return <Quiet title={t("home.none")} body={t("home.none.phone")} />;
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
      <View key={project.id} gap={compact ? "tight" : "regular"}>
        <Words
          size={compact ? "small" : "large"}
          face={compact ? "strong" : "heading"}
          lines={1}
          heading
        >
          {project.name}
        </Words>
        {inside.length === 0 ? (
          <Words size="small" tone="quiet">
            {t("home.none")}
          </Words>
        ) : null}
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
      <Card
        look="plain"
        row
        label={`${t("archive.title")}, ${count}`}
        open={shown}
        onPress={() => fold(key)}
      >
        <Glyph name="archive" tone="quiet" />
        <View fill>
          <Words size="small" tone="quiet">
            {t("archive.title")}
          </Words>
        </View>
        <Words size="small" tone="quiet">
          {count}
        </Words>
        <Glyph name={shown ? "down" : "next"} tone="quiet" />
      </Card>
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
  const marks = claimMarks(claims);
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
  return (
    <SwipeRow actions={[{ label: does, onPress: archive }]}>
      <Card
        look={compact ? (selected ? "chosen" : "plain") : "raised"}
        label={[title, ...words].join(", ")}
        selected={selected}
        onPress={onOpen}
        foot={
          news.length > 0 || unfinished || asks ? (
            <>
              {asks ? <ArchiveAgain topic={topic} archiving={archiving} onPress={archive} /> : null}
              {news.map(({ kind, words: said }) => (
                <Badge
                  key={kind}
                  glyph={kind === "answered" ? "comment" : "alert"}
                  tone="amber"
                  label={said}
                  accessibilityLabel={`${said}: ${title}`}
                  onPress={() => read(topic.id, topic.news[kind])}
                />
              ))}
              <Unfinished topicId={topic.id} />
            </>
          ) : null
        }
      >
        <View gap="tight">
          <Title compact={compact} {...(name ?? { shared: "", own: title })} />
          {compact ? null : <Branch branch={branch} prNumber={prNumber} />}
        </View>
        {marks.length > 0 && !compact ? <Groove marks={marks} label={words.join(", ")} /> : null}
        <Notes notes={notes} compact={compact} />
      </Card>
    </SwipeRow>
  );
}

function Title({ shared, own, compact }: { shared: string; own: string; compact: boolean }) {
  return (
    <Words
      size={compact ? "small" : "regular"}
      face={compact ? "strong" : "heading"}
      lines={compact ? 2 : 3}
    >
      {shared ? (
        <Words size={compact ? "small" : "regular"} tone="quiet">
          {`${shared} `}
        </Words>
      ) : null}
      {own}
    </Words>
  );
}

function Notes({ notes, compact }: { notes: readonly Note[]; compact: boolean }) {
  if (notes.length === 0) return null;
  return (
    <View layout="wrap" gap={compact ? "small" : "regular"}>
      {notes.map(({ text, tone }) => (
        <Words
          key={text}
          size={compact ? "tiny" : "small"}
          tone={tone}
          face={tone === "quiet" ? "plain" : "strong"}
        >
          {text}
        </Words>
      ))}
    </View>
  );
}

function ArchiveAgain({
  topic,
  archiving: { archived, working, failed, glyph, does },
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
        <Words size="small" tone="quiet" live>
          {t("archive.done")}
        </Words>
      ) : null}
      <Badge
        glyph={glyph}
        tone={failed ? "amber" : "quiet"}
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
  const merged =
    topic.merged && !isArchived(topic)
      ? [{ text: t("archive.merged"), tone: "quiet" } as const]
      : [];
  if (claimMarks(topic.claims).length === 0) return merged;
  if (doubts + waiting === 0) {
    return [{ text: t("sidebar.allProven"), tone: "celadon" }, ...merged];
  }
  return [
    ...(doubts > 0 ? [{ text: counts.marks("doubt", doubts), tone: "amber" } as const] : []),
    ...(waiting > 0 ? [{ text: counts.notChecked(waiting), tone: "quiet" } as const] : []),
    ...merged,
  ];
}

type Note = { text: string; tone: "amber" | "quiet" | "celadon" };

function Branch({ branch, prNumber }: { branch: string | null; prNumber: number | null }) {
  return (
    <View layout="row" gap="small">
      {branch ? (
        <>
          <Glyph name="branch" size={13} tone="quiet" />
          <View fill>
            <Words size="tiny" face="mono" tone="quiet" lines={1} cut="middle">
              {branch}
            </Words>
          </View>
        </>
      ) : null}
      {prNumber ? <Words size="tiny" face="mono" tone="quiet">{`#${prNumber}`}</Words> : null}
    </View>
  );
}
