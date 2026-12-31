import { sampleRound, sampleRoundLasts } from "@porcelain/client";
import { useBeats, useLoop } from "@quintal/ui/web";
import { SampleReview } from "./sample-review.tsx";

const SampleRound = sampleRound(SampleReview, useBeats);

export function PromiseLoop() {
  const round = useLoop(sampleRoundLasts);
  return (
    <div aria-hidden inert>
      <SampleRound key={round} />
    </div>
  );
}
