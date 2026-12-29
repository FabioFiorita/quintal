import { nextToReview, useTopics } from "@porcelain/client";
import { Link } from "@tanstack/react-router";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { ChevronRightIcon } from "@/ui/icons.ts";

export function NextReview({ leads }: { leads: boolean }) {
  const { t } = useLanguage();
  const { topicId } = usePlace();
  const next = nextToReview(useTopics().data ?? [], topicId);
  if (!next) return null;
  return (
    <Button
      variant={leads ? "default" : "outline"}
      title={next.title}
      render={<Link to="/topics/$topicId/$view" params={{ topicId: next.id, view: "review" }} />}
    >
      {t("review.next")}
      <ChevronRightIcon aria-hidden="true" />
    </Button>
  );
}
