import { useConversation } from "@porcelain/client";
import { Spinner } from "@quintal/ui/shadcn/spinner";
import { Link } from "@tanstack/react-router";
import { useTwoPanes } from "@/features/topic/panes.ts";
import { type Place, usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { AskIcon } from "@/ui/icons.ts";

export function AskLink({ projectId, path }: { projectId: string; path: string | undefined }) {
  const { t } = useLanguage();
  const { topicId, place, kept } = usePlace();
  const beside = useTwoPanes();
  const { data } = useConversation(projectId, topicId);
  const isOpen = place.ask === "open";
  const isWorking = data?.questions.some(({ working }) => working);
  const under = beside || place.proof ? { ...place, path: path ?? place.path } : kept;
  const search: Place = isOpen
    ? { ...place, ask: undefined }
    : { ...under, ask: "open", proof: "open" };
  return (
    <Link
      to="/topics/$topicId/review"
      params={{ topicId }}
      search={search}
      aria-current={isOpen ? "true" : undefined}
      className="flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-edge px-3 text-xs font-medium transition-colors hover:bg-hover aria-[current=true]:border-celadon aria-[current=true]:bg-celadon-soft aria-[current=true]:text-celadon-ink"
    >
      {isWorking ? (
        <Spinner aria-label={t("ask.working")} className="size-3.5" />
      ) : (
        <AskIcon aria-hidden="true" className="size-3.5 @max-md:hidden" />
      )}
      {t("ask.title")}
    </Link>
  );
}
