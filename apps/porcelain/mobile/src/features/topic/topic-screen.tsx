import { useTopic } from "@porcelain/client";
import type { TopicDetail } from "@porcelain/contracts";
import { Stack } from "expo-router";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import { BesideProof, Pane, Tabs, View } from "../../ui/index.ts";
import { ChangesPane } from "../changes/changes-pane.tsx";
import { ClaimsPane } from "../claims/claims-pane.tsx";
import { EvidencePane } from "../evidence/evidence-pane.tsx";
import { ExplainerPane } from "../explainer/explainer-pane.tsx";
import { HistoryPane } from "../history/history-pane.tsx";
import { LiveNote } from "../live-note.tsx";
import { Loaded } from "../loaded.tsx";
import { Proof } from "../proof/proof.tsx";
import { BranchNote } from "./branch-note.tsx";
import { usePlace } from "./place.ts";
import { TopicTitle } from "./topic-title.tsx";
import { viewNames, views, type TopicView } from "./views.ts";

export function TopicScreen() {
  const { t } = useLanguage();
  const { topicId, view, look, beside } = usePlace();
  const topic = useTopic(topicId);
  const page = (
    <View fill>
      <Tabs
        label={t("view.review")}
        value={view}
        onChange={look}
        options={views.map((value) => ({ value, label: t(viewNames[value]) }))}
      />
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
  explainer: ExplainerPane,
  claims: ClaimsPane,
  evidence: EvidencePane,
  changes: ChangesPane,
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
