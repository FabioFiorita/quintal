import { useTopic } from "@porcelain/client";
import type { TopicDetail } from "@porcelain/contracts";
import { use, type ReactNode } from "react";
import { ChangesPane } from "@/features/changes/changes-pane.tsx";
import { ClaimsPane } from "@/features/claims/claims-pane.tsx";
import { EvidencePane } from "@/features/evidence/evidence-pane.tsx";
import { ExplainerPane } from "@/features/explainer/explainer-pane.tsx";
import { FilesPane } from "@/features/files/files-pane.tsx";
import { HistoryPane } from "@/features/history/history-pane.tsx";
import { Loaded } from "@/features/loaded.tsx";
import { ProofPane } from "@/features/proof/proof-pane.tsx";
import { sampleTopicId } from "@/features/sample/sample-client.ts";
import { useLanguage } from "@/language.tsx";
import { Split } from "@/ui/split.tsx";
import { BranchNotice } from "./branch-notice.tsx";
import { Embedded, useTwoPanes } from "./panes.ts";
import { usePlace } from "./place.ts";
import { TopicHeader } from "./topic-header.tsx";
import { ViewTabs } from "./view-tabs.tsx";
import type { View } from "./views.ts";

const panes: Record<View, (props: { detail: TopicDetail }) => ReactNode> = {
  explainer: ExplainerPane,
  claims: ClaimsPane,
  evidence: EvidencePane,
  changes: ChangesPane,
  files: FilesPane,
  history: HistoryPane,
};

export function TopicPage() {
  const { topicId } = usePlace();
  return <Loaded query={useTopic(topicId)}>{(detail) => <Workspace detail={detail} />}</Loaded>;
}

function Workspace({ detail }: { detail: TopicDetail }) {
  const { t } = useLanguage();
  const { topicId, view, place } = usePlace();
  const wide = useTwoPanes();
  const embedded = use(Embedded);
  const Main = embedded ? "div" : "main";
  const Pane = panes[view];

  if (!wide && place.proof) {
    return (
      <Main className="h-full bg-paper">
        <ProofPane detail={detail} />
      </Main>
    );
  }
  if (embedded === "pane") {
    return (
      <div className="h-full bg-paper">
        <Pane detail={detail} />
      </div>
    );
  }

  const page = (
    <Main className="flex h-full flex-col overflow-hidden border-t bg-paper wide:rounded-xl wide:border wide:shadow-pane">
      <ViewTabs detail={detail} />
      <div key={`${topicId} ${view}`} className="min-h-0 flex-1">
        <Pane detail={detail} />
      </div>
    </Main>
  );

  return (
    <div className="flex h-full flex-col">
      {topicId === sampleTopicId ? null : <TopicHeader detail={detail} />}
      <BranchNotice topic={detail.topic} />
      <div className="min-h-0 flex-1 wide:pr-2 wide:pb-2">
        {wide ? (
          <Split
            label={t("topic.resize")}
            left={page}
            right={
              <aside
                aria-label={t("proof.title")}
                className="h-full overflow-hidden rounded-xl border bg-paper shadow-pane"
              >
                <ProofPane detail={detail} />
              </aside>
            }
          />
        ) : (
          page
        )}
      </div>
    </div>
  );
}
