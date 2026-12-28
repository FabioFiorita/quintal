import { useTopic } from "@porcelain/client";
import type { TopicDetail } from "@porcelain/contracts";
import { Stack } from "expo-router";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import { Badge, BesideProof, Pane, Tabs, View } from "../../ui/index.ts";
import { FilesPane } from "../files/files-pane.tsx";
import { HistoryPane } from "../history/history-pane.tsx";
import { LiveNote } from "../live-note.tsx";
import { Loaded } from "../loaded.tsx";
import { Proof } from "../proof/proof.tsx";
import { ReviewPane } from "../review/review-pane.tsx";
import { BranchNote } from "./branch-note.tsx";
import { usePlace } from "./place.ts";
import { TopicTitle } from "./topic-title.tsx";
import { viewNames, views, type TopicView } from "./views.ts";

export function TopicScreen() {
  const { t } = useLanguage();
  const { topicId, view, look, prove, beside } = usePlace();
  const topic = useTopic(topicId);
  const page = (
    <View fill>
      <View layout="row">
        <View fill>
          <Tabs
            label={t("view.review")}
            value={view}
            onChange={look}
            options={views.map((value) => ({ value, label: t(viewNames[value]) }))}
          />
        </View>
        {topic.data && topic.data.explainers.length > 0 ? (
          <View pad="tab">
            <Badge
              glyph="book"
              label={t("briefing.title")}
              onPress={() => prove({ briefing: "open" })}
            />
          </View>
        ) : null}
      </View>
      <Pane>
        <Loaded query={topic}>{(detail) => <Opened detail={detail} />}</Loaded>
      </Pane>
    </View>
  );
  return (
    <>
      <Stack.Screen
        options={{
          headerTitle: () => (topic.data ? <TopicTitle detail={topic.data} /> : null),
        }}
      />
      <LiveNote />
      {beside ? (
        <BesideProof
          proof={<Pane>{topic.data ? <Proof key={view} detail={topic.data} beside /> : null}</Pane>}
        >
          {page}
        </BesideProof>
      ) : (
        page
      )}
    </>
  );
}

const panes: Record<TopicView, (props: { detail: TopicDetail }) => React.ReactNode> = {
  review: ReviewPane,
  files: FilesPane,
  history: HistoryPane,
};

function Opened({ detail }: { detail: TopicDetail }) {
  const { view } = usePlace();
  const [visited, setVisited] = useState<readonly TopicView[]>([view]);
  if (!visited.includes(view)) setVisited([...visited, view]);
  return (
    <>
      <BranchNote topic={detail.topic} />
      {visited.map((one) => {
        const Shown = panes[one];
        return (
          <View key={one} fill shown={one === view}>
            <Shown detail={detail} />
          </View>
        );
      })}
    </>
  );
}
