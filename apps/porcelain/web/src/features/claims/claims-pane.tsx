import { useBeingChecked, useCheckProblem, useDecide, useRecheck } from "@porcelain/client";
import type { Claim, TopicDetail } from "@porcelain/contracts";
import { useMediaQuery } from "@quintal/ui/web";
import { useState } from "react";
import { countOf, useCounts } from "@/features/counts.ts";
import { Failure } from "@/features/loaded.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { Groove } from "@/ui/groove.tsx";
import { useKeys } from "@/ui/hooks/use-keys.ts";
import { KeyHint } from "@/ui/key-hint.tsx";
import { Notice, Quiet } from "@/ui/notice.tsx";
import { Segments } from "@/ui/segments.tsx";
import { ClaimCard, type Reply } from "./claim-card.tsx";
import { SendBar } from "./send-bar.tsx";
import { waitsForCheck } from "./status-words.ts";

type Filter = "all" | "open" | "doubts";

const kept: Record<Filter, (claim: Claim) => boolean> = {
  all: () => true,
  open: waitsForCheck,
  doubts: ({ status }) => status === "doubt",
};

export function ClaimsPane({ detail: { topic, claims } }: { detail: TopicDetail }) {
  const { t } = useLanguage();
  const { place, pick } = usePlace();
  const wide = useMediaQuery("(min-width: 900px)");
  const [filter, setFilter] = useState<Filter>("all");
  const [reply, setReply] = useState<{ claimId: string; choice: Reply }>();
  const checking = useBeingChecked(topic.id);
  const recheck = useRecheck(topic.id);
  const decide = useDecide(topic.id, topic.headSha);

  const openId = place.claim ?? (wide ? claims[0]?.id : undefined);
  const shown = claims.filter((claim) => kept[filter](claim) || claim.id === openId);
  const at = shown.findIndex(({ id }) => id === openId);
  const open = shown[at];

  const move = (by: number) => {
    const next = shown[Math.min(shown.length - 1, Math.max(0, at + by))];
    if (next) pick({ claim: next.id });
  };

  useKeys({
    j: () => move(1),
    k: () => move(-1),
    ...(open && !checking.has(open.id) ? { v: () => recheck.mutate([open.id]) } : {}),
    ...(open
      ? {
          a: () => decide.mutate({ claimId: open.id, decision: { choice: "approve", note: "" } }),
          x: () => setReply({ claimId: open.id, choice: "reject" }),
        }
      : {}),
  });

  if (claims.length === 0) {
    return (
      <Quiet title={t("claims.none.title")}>
        <p className="text-muted-foreground">{t("claims.none.body")}</p>
      </Quiet>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <Summary claims={claims} />
      <div className="flex min-h-12 shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b px-4 py-2 wide:px-5">
        <Segments
          label={t("claims.filter")}
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: t("claims.filter.all") },
            { value: "open", label: t("claims.filter.open") },
            { value: "doubts", label: t("claims.filter.doubts") },
          ]}
        />
        <p className="hidden items-center gap-2.5 desk:flex">
          <KeyHint keys={["J", "K"]} label={t("claims.keys.move")} />
          <KeyHint keys={["V"]} label={t("claims.keys.check")} />
          <KeyHint keys={["A"]} label={t("claims.keys.approve")} />
          <KeyHint keys={["X"]} label={t("claims.keys.reject")} />
        </p>
      </div>
      <Problems errors={[recheck.error, decide.error]} />
      <ol className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-2 pr-3 pl-1.5 wide:pr-4 wide:pl-3">
        {shown.map((claim, index) => (
          <ClaimCard
            key={claim.id}
            claim={claim}
            first={index === 0}
            last={index === shown.length - 1}
            open={claim.id === openId}
            checking={checking.has(claim.id)}
            deciding={decide.isPending && decide.variables.claimId === claim.id}
            reply={reply?.claimId === claim.id ? reply.choice : undefined}
            onOpen={() => pick({ claim: claim.id })}
            onCheck={() => recheck.mutate([claim.id])}
            onReply={(choice) => setReply(choice && { claimId: claim.id, choice })}
            onDecide={(decision) => {
              setReply(undefined);
              decide.mutate({ claimId: claim.id, decision });
            }}
          />
        ))}
      </ol>
      <SendBar detail={{ topic, claims }} />
    </div>
  );
}

function Problems({ errors }: { errors: readonly (Error | null)[] }) {
  const { t } = useLanguage();
  const { topicId } = usePlace();
  const unanswered = useCheckProblem(topicId);
  const error = errors.find((one) => one !== null);
  if (!error && !unanswered) return null;
  return (
    <div className="shrink-0 px-4 pt-3 wide:px-5">
      <Notice>{error ? <Failure error={error} /> : t("claims.noChecker")}</Notice>
    </div>
  );
}

function Summary({ claims }: { claims: readonly Claim[] }) {
  const { t } = useLanguage();
  const counts = useCounts();
  const { topicId } = usePlace();
  const recheck = useRecheck(topicId);
  const checking = useBeingChecked(topicId);
  const waiting = claims.filter(({ status }) => status === "unchecked");
  const left = claims.filter(waitsForCheck).length;
  const words = left === 0 ? t("claims.allChecked") : counts.notChecked(left);
  const marks = claims.map(({ status }) => status);
  const doubts = countOf(claims, "doubt");
  return (
    <div className="shrink-0 px-4 pt-4 pb-3 wide:px-5">
      <div className="flex h-7 items-center gap-3">
        <p className="font-heading text-xl font-semibold" data-testid="left">
          {words}
        </p>
        {doubts > 0 ? <p className="text-amber-ink">{counts.doubts(doubts)}</p> : null}
        {waiting.length > 1 ? (
          <Button
            compact
            loading={waiting.every(({ id }) => checking.has(id))}
            onClick={() => recheck.mutate(waiting.map(({ id }) => id))}
            className="ml-auto"
          >
            {t("claims.checkAll", { number: counts.format(waiting.length) })}
          </Button>
        ) : null}
      </div>
      <div className="mt-3">
        <Groove marks={marks} label={words} />
      </div>
    </div>
  );
}
