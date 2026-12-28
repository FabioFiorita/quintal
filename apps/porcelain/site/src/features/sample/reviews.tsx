import { translator } from "@porcelain/i18n";
import type { Locale } from "@quintal/i18n/locales";
import { lazy, Suspense, useState, type ReactNode } from "react";
import { smallButton } from "../../ui/buttons.ts";
import { Frame } from "../../ui/frame.tsx";
import { useHydrated } from "../../ui/hooks/use-hydrated.ts";
import { answerId, recordingId, sampleAdditions } from "./additions.ts";

const embeds = () => import("@porcelain/web/sample");
const Workspace = lazy(async () => ({ default: (await embeds()).SampleWorkspace }));
const Pane = lazy(async () => ({ default: (await embeds()).SamplePane }));
const Keeping = lazy(async () => ({ default: (await embeds()).SampleKeeping }));

const views = {
  explainer: { start: "review?briefing=open&proof=open", size: "tall" },
  evidence: { start: `review?evidence=${recordingId}&proof=open`, size: "recording" },
  changes: { start: "review", size: "short" },
  history: { start: `history?answer=${answerId}`, size: "tall" },
} as const;

export function LiveReview({ locale }: { locale: Locale }) {
  const [additions] = useState(() => sampleAdditions(locale));
  const t = translator(locale);
  return (
    <Frame size="workspace">
      <Live locale={locale}>
        <Workspace
          locale={locale}
          additions={additions}
          action={(done) =>
            done ? (
              <a href="#start" className={smallButton}>
                {t("landing.run")}
              </a>
            ) : null
          }
        />
      </Live>
    </Frame>
  );
}

export function LivePane({ locale, view }: { locale: Locale; view: keyof typeof views }) {
  const { start, size } = views[view];
  const [additions] = useState(() => sampleAdditions(locale));
  return (
    <Frame size={size}>
      <Live locale={locale}>
        <Pane locale={locale} additions={additions} start={start} />
      </Live>
    </Frame>
  );
}

export function LiveKeeping({ locale }: { locale: Locale }) {
  const [additions] = useState(() => sampleAdditions(locale));
  return (
    <div className="min-h-96 xl:min-h-72">
      <Live locale={locale}>
        <Keeping locale={locale} additions={additions} />
      </Live>
    </div>
  );
}

function Live({ locale, children }: { locale: Locale; children: ReactNode }) {
  const hydrated = useHydrated();
  const waiting = (
    <p className="grid h-full min-h-40 place-items-center text-sm text-muted-foreground">
      {translator(locale)("landing.loading")}
    </p>
  );
  return hydrated ? <Suspense fallback={waiting}>{children}</Suspense> : waiting;
}
