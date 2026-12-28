import { useTopic } from "@porcelain/client";
import { Pane } from "../../ui/index.ts";
import { LiveNote } from "../live-note.tsx";
import { Loaded } from "../loaded.tsx";
import { usePlace } from "../topic/place.ts";
import { Proof } from "./proof.tsx";

export function ProofScreen() {
  const { topicId } = usePlace();
  return (
    <>
      <LiveNote />
      <Pane>
        <Loaded query={useTopic(topicId)}>
          {(detail) => <Proof detail={detail} beside={false} />}
        </Loaded>
      </Pane>
    </>
  );
}
