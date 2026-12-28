import { useCheckProblem } from "@porcelain/client";
import { Failure } from "@/features/loaded.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Notice } from "@/ui/notice.tsx";
import type { Claims } from "./use-claims.ts";

export function CheckProblem({ desk: { problem } }: { desk: Claims }) {
  const { t } = useLanguage();
  const { topicId } = usePlace();
  const unanswered = useCheckProblem(topicId);
  if (!problem && !unanswered) return null;
  return <Notice>{problem ? <Failure error={problem} /> : t("claims.noChecker")}</Notice>;
}
