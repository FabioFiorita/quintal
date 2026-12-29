import { useTopic } from "@porcelain/client";
import type { Claim } from "@porcelain/contracts";
import type { TranslationKey } from "@porcelain/i18n";
import { use, type ReactNode } from "react";
import { Embedded } from "@/features/topic/panes.ts";
import { useLanguage } from "@/language.tsx";
import { StatusMark } from "@/ui/status-mark.tsx";
import { falseClaimId, sampleTopicId } from "@porcelain/client/sample";

type Moment = "read" | "doubt" | "approved" | "decided";

const words: Record<Moment, { title: TranslationKey; body: TranslationKey }> = {
  read: { title: "guide.read", body: "guide.read.body" },
  doubt: { title: "guide.doubt", body: "guide.doubt.body" },
  approved: { title: "guide.approved", body: "guide.approved.body" },
  decided: { title: "guide.decided", body: "guide.decided.body" },
};

const marks = {
  read: "unchecked",
  doubt: "doubt",
  approved: "doubt",
  decided: "proven",
} as const satisfies Record<Moment, Claim["status"]>;

export function Guide({ action }: { action: (done: boolean) => ReactNode }) {
  const { t } = useLanguage();
  const Heading = use(Embedded) ? "h2" : "h1";
  const { data: detail } = useTopic(sampleTopicId);
  const moment = momentOf(detail?.claims.find(({ id }) => id === falseClaimId));
  const { title, body } = words[moment];
  return (
    <section
      aria-label={t("guide.label")}
      className="mx-3 mb-2 flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border bg-raised px-4 py-3 shadow-key wide:mx-2"
    >
      <StatusMark
        key={moment}
        mark={marks[moment]}
        className="mt-0.5 size-5 animate-pop self-start"
      />
      <div role="status" key={title} className="min-w-0 flex-1 animate-arrive">
        <Heading className="font-heading text-base font-semibold">{t(title)}</Heading>
        <p className="text-sm text-pretty text-muted-foreground">{t(body)}</p>
      </div>
      {action(moment === "decided")}
    </section>
  );
}

function momentOf(claim: Claim | undefined): Moment {
  if (claim?.decision) return claim.decision.choice === "approve" ? "approved" : "decided";
  return claim?.status === "doubt" ? "doubt" : "read";
}
