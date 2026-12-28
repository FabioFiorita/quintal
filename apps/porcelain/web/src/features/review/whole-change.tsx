import { type Attached, useUnfolded } from "@porcelain/client";
import { ClaimList } from "@/features/claims/claim-list.tsx";
import type { Claims } from "@/features/claims/use-claims.ts";
import { useCounts } from "@/features/counts.ts";
import { EvidenceTiles } from "@/features/evidence/evidence-tiles.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";

const atFirst = 4;

export function WholeChange({
  attached: { claims, evidence },
  desk,
}: {
  attached: Attached;
  desk: Claims;
}) {
  const { t } = useLanguage();
  const { topicId, place } = usePlace();
  const { unfolded, fold } = useUnfolded();
  if (claims.length + evidence.length === 0) return null;
  const listed = <Item extends { id: string }>(
    what: "claims" | "evidence",
    items: readonly Item[],
    open: string | undefined,
  ) => {
    const key = `${topicId} ${what}`;
    const showsAll = unfolded.has(key) || items.length <= atFirst + 1;
    const shown = showsAll ? items : items.filter(({ id }, at) => at < atFirst || id === open);
    return {
      items: shown,
      more: items.length > shown.length && (
        <More number={items.length - shown.length} onOpen={() => fold(key)} />
      ),
    };
  };
  const shownClaims = listed("claims", claims, place.claim);
  const shownEvidence = listed("evidence", evidence, place.evidence);
  return (
    <section aria-label={t("whole.title")} className="rounded-xl border bg-raised p-1.5 shadow-key">
      <h2 className="px-3 pt-2 pb-1.5 text-base/6 font-semibold">{t("whole.title")}</h2>
      <div className="flex flex-col gap-1.5">
        <ClaimList claims={shownClaims.items} desk={desk} />
        {shownClaims.more}
        <EvidenceTiles evidence={shownEvidence.items} />
        {shownEvidence.more}
      </div>
    </section>
  );
}

function More({ number, onOpen }: { number: number; onOpen: () => void }) {
  const { t } = useLanguage();
  const { format } = useCounts();
  return (
    <Button compact variant="ghost" onClick={onOpen} className="self-start">
      {t("whole.more", { number: format(number) })}
    </Button>
  );
}
