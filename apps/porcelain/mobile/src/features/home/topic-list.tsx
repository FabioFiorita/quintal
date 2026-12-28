import { distinctTitles, reviewFirst } from "@porcelain/client";
import type { ListedTopic, Project } from "@porcelain/contracts";
import { claimMarks } from "./claim-marks.ts";
import { useLanguage } from "../../language.ts";
import { Card, Glyph, Groove, Quiet, View, Words } from "../../ui/index.ts";
import { useCounts } from "../counts.ts";
import { SyncBadge } from "../projects/sync-badge.tsx";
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
  if (projects.length === 0) {
    return <Quiet title={t("home.noProjects.title")} body={t("home.noProjects.body")} />;
  }
  return projects.map((project) => {
    const inside = reviewFirst(topics.filter(({ projectId }) => projectId === project.id));
    const titles = distinctTitles(inside);
    return (
      <View key={project.id} gap={compact ? "tight" : "regular"}>
        <View layout="row" gap="small">
          <View fill>
            <Words
              size={compact ? "small" : "large"}
              face={compact ? "strong" : "heading"}
              lines={1}
              heading
            >
              {project.name}
            </Words>
          </View>
          <SyncBadge project={project} />
        </View>
        {inside.length === 0 ? (
          <Words size="small" tone="quiet">
            {t("home.noTopics.title")}
          </Words>
        ) : null}
        {inside.map((topic) => (
          <TopicCard
            key={topic.id}
            topic={topic}
            name={titles.get(topic.id)}
            compact={compact}
            selected={topic.id === open}
            onOpen={() => onOpen(topic.id)}
          />
        ))}
      </View>
    );
  });
}

function TopicCard({
  topic,
  name,
  compact,
  selected,
  onOpen,
}: {
  topic: ListedTopic;
  name: { shared: string; own: string } | undefined;
  compact: boolean;
  selected: boolean;
  onOpen: () => void;
}) {
  const { title, branch, prNumber, claims } = topic;
  const marks = claimMarks(claims);
  const notes = useNotes(topic);
  const words = notes.map(({ text }) => text);
  return (
    <Card
      look={compact ? (selected ? "chosen" : "plain") : "raised"}
      label={[title, ...words].join(", ")}
      selected={selected}
      onPress={onOpen}
    >
      <View gap="tight">
        <Words
          size={compact ? "small" : "regular"}
          face={compact ? "strong" : "heading"}
          lines={compact ? 2 : 3}
        >
          {name?.shared ? (
            <Words size={compact ? "small" : "regular"} tone="quiet">
              {`${name.shared} `}
            </Words>
          ) : null}
          {name?.own ?? title}
        </Words>
        {compact ? null : <Branch branch={branch} prNumber={prNumber} />}
      </View>
      {marks.length > 0 && !compact ? <Groove marks={marks} label={words.join(", ")} /> : null}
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
    </Card>
  );
}

function useNotes(topic: ListedTopic): readonly Note[] {
  const { t } = useLanguage();
  const counts = useCounts();
  const doubts = topic.claims.doubt;
  const waiting = waitingIn(topic);
  if (claimMarks(topic.claims).length === 0) return [];
  if (doubts + waiting === 0) return [{ text: t("sidebar.allProven"), tone: "celadon" }];
  return [
    ...(doubts > 0 ? [{ text: counts.marks("doubt", doubts), tone: "amber" } as const] : []),
    ...(waiting > 0 ? [{ text: counts.notChecked(waiting), tone: "quiet" } as const] : []),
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
