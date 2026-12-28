import { reasonFor, statusWords } from "@porcelain/client";
import { type Claim, isOutdated } from "@porcelain/contracts";
import { useLanguage } from "@/language.tsx";
import { RefreshCwIcon } from "@/ui/icons.ts";
import { reveal } from "@/ui/reveal.ts";
import { StatusMark } from "@/ui/status-mark.tsx";
import { type Answering, Citations, ClaimAnswer } from "./claim-answer.tsx";
import { statusColors } from "./status-words.ts";

export function ClaimCard({
  open,
  onOpen,
  ...answering
}: Answering & { open: boolean; onOpen: () => void }) {
  const { t } = useLanguage();
  const { claim, checking } = answering;
  const { id, title, status } = claim;
  const reason = open ? undefined : reasonFor(t, claim);
  return (
    <li
      ref={open ? reveal : undefined}
      data-claim={id}
      className={`scroll-my-2 rounded-lg ${open ? "bg-raised shadow-key ring-1 ring-edge" : ""}`}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={onOpen}
        className="flex w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left transition-colors hover:bg-hover"
      >
        <StatusMark mark={status} className="mt-0.5" />
        <span className="min-w-0 flex-1">
          <span className={`block text-pretty ${open ? "font-semibold" : "font-medium"}`}>
            {title}
          </span>
          {reason ? (
            <span className="line-clamp-2 text-pretty text-muted-foreground">{reason}</span>
          ) : null}
        </span>
        <Verdict claim={claim} checking={checking} />
      </button>
      {open ? (
        <div className="flex flex-col gap-3 pt-0.5 pr-3 pb-3 pl-9.5">
          <ClaimAnswer {...answering}>
            <Citations claim={claim} />
          </ClaimAnswer>
        </div>
      ) : null}
    </li>
  );
}

function Verdict({ claim, checking }: { claim: Claim; checking: boolean }) {
  const { t } = useLanguage();
  const { status, decision } = claim;
  if (checking) {
    return (
      <span className="flex shrink-0 items-center gap-1.5 pt-0.5 text-xs text-muted-foreground">
        <RefreshCwIcon aria-hidden="true" className="size-3.5 animate-spin" />
        {t("claim.checking")}
      </span>
    );
  }
  return (
    <span className="flex shrink-0 flex-col items-end pt-0.5 text-xs">
      <span className={`font-medium ${statusColors[status]}`}>{t(statusWords[status])}</span>
      {decision ? (
        <span className="text-xs text-muted-foreground">
          {t(isOutdated(claim) ? "decision.again" : `decision.${decision.choice}`)}
        </span>
      ) : null}
    </span>
  );
}
