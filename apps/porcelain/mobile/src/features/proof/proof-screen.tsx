import { useTopic } from "@porcelain/client";
import { Loaded } from "../loaded.tsx";
import { usePlace } from "../topic/place.ts";
import { Proof } from "./proof.tsx";

export function ProofScreen() {
  const { topicId } = usePlace();
  return (
    <Loaded query={useTopic(topicId)}>
      {(detail) => <Proof detail={detail} beside={false} />}
    </Loaded>
  );
}
