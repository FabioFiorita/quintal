import { wholeChange } from "@porcelain/client";
import type { TopicDetail } from "@porcelain/contracts";
import { GroupMarks } from "@/features/changes/group-marks.tsx";
import type { Review } from "@/features/changes/use-review.ts";
import { useLanguage } from "@/language.tsx";

export function WholeChange({ detail, review }: { detail: TopicDetail; review: Review }) {
  const { t } = useLanguage();
  const whole = wholeChange(detail, review.attachedTo(undefined));
  if (!whole) return null;
  return (
    <section
      aria-label={t("whole.title")}
      className="rounded-xl border border-dashed border-edge px-4 py-3"
    >
      <h2 className="font-sans text-sm font-semibold">{t("whole.title")}</h2>
      {whole.summary ? (
        <p className="mt-0.5 text-pretty text-muted-foreground">{whole.summary}</p>
      ) : null}
      <GroupMarks attached={whole.attached} />
    </section>
  );
}
