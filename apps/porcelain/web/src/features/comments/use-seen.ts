import { useSeeComment } from "@porcelain/client";
import type { Comment } from "@porcelain/contracts";
import { use } from "react";
import { Covered } from "@/features/topic/panes.ts";
import { usePlace } from "@/features/topic/place.ts";
import { useLooking } from "@/ui/hooks/use-looking.ts";
import { useRead } from "@/ui/hooks/use-read.ts";

export function useSeen({ id, unseen }: Comment) {
  const { topicId } = usePlace();
  const see = useSeeComment(topicId);
  const covered = use(Covered);
  const looking = useLooking();
  return useRead(unseen === true && looking && !covered, () => see.mutate(id));
}
