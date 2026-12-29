import { isArchived, useTopic } from "@porcelain/client";
import { Stack } from "expo-router";
import { BesideProof, Pane } from "../../ui/index.ts";
import { LiveNote } from "../live-note.tsx";
import { Loaded } from "../loaded.tsx";
import { Proof } from "../proof/proof.tsx";
import { ReviewPane } from "../review/review-pane.tsx";
import { ArchivedNote, ArchiveIcon } from "./archived-note.tsx";
import { BranchNote } from "./branch-note.tsx";
import { usePlace } from "./place.ts";
import { TopicTitle } from "./topic-title.tsx";

export function TopicScreen() {
  const { topicId, beside } = usePlace();
  const topic = useTopic(topicId);
  const shown = topic.data?.topic;
  const page = (
    <Pane>
      <Loaded query={topic}>
        {(detail) => (
          <>
            <ArchivedNote topic={detail.topic} />
            <BranchNote topic={detail.topic} />
            <ReviewPane detail={detail} />
          </>
        )}
      </Loaded>
    </Pane>
  );
  return (
    <>
      <Stack.Screen
        options={{
          headerTitle: () => (topic.data ? <TopicTitle detail={topic.data} /> : null),
          headerRight:
            shown && !isArchived(shown) ? () => <ArchiveIcon topic={shown} /> : undefined,
        }}
      />
      <LiveNote />
      {beside ? (
        <BesideProof
          proof={<Pane>{topic.data ? <Proof detail={topic.data} beside /> : null}</Pane>}
        >
          {page}
        </BesideProof>
      ) : (
        page
      )}
    </>
  );
}
