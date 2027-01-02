import {
  differencesIn,
  sizeOf,
  firstWay,
  foldedWays,
  patternGroups,
  waysInShort,
} from "@porcelain/client";
import type { Pattern, Reading } from "@porcelain/contracts";
import { type ReactNode, useId, useState } from "react";
import { useCounts } from "@/features/counts.ts";
import { useWide } from "@/features/topic/panes.ts";
import { useLanguage } from "@/language.tsx";
import { ChevronDownIcon } from "@/ui/icons.ts";
import { usePatternsPlace } from "./place.ts";

const count = "shrink-0 text-muted-foreground tabular-nums";
const wayRow =
  "flex min-h-9 w-full items-center gap-3 rounded-md px-2 py-1.5 text-left hover:bg-hover aria-current:bg-pick max-wide:min-h-11";

export function PatternList({ reading }: { reading: Reading }) {
  const { t } = useLanguage();
  const wide = useWide();
  const { format } = useCounts();
  const { pattern: chosen = 0, openPattern } = usePatternsPlace();
  return (
    <nav
      aria-label={t("code.patterns")}
      className="flex min-h-0 flex-col gap-5 overflow-y-auto overscroll-contain px-2 pt-3 pb-5"
    >
      {patternGroups(t, reading).map(({ title, patterns, alike }) => (
        <Group key={title} title={title}>
          {patterns.map(({ pattern, index }) => (
            <li key={index}>
              {alike ? (
                <button
                  type="button"
                  aria-current={wide && chosen === index ? "true" : undefined}
                  onClick={() => openPattern(index)}
                  className="flex min-h-10 w-full items-center justify-between gap-3 rounded-lg px-3 text-left hover:bg-hover aria-current:bg-pick max-wide:min-h-11"
                >
                  <span className="truncate font-medium">{pattern.name}</span>
                  <span className={count}>{format(sizeOf(pattern))}</span>
                </button>
              ) : (
                <Entry pattern={pattern} index={index} isOpen={wide && chosen === index} />
              )}
            </li>
          ))}
        </Group>
      ))}
    </nav>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <h3 id={id} className="px-3 pb-1 text-sm text-muted-foreground">
        {title}
      </h3>
      <ul className="flex flex-col gap-1">{children}</ul>
    </section>
  );
}

function Entry({ pattern, index, isOpen }: { pattern: Pattern; index: number; isOpen: boolean }) {
  const language = useLanguage();
  const { format } = useCounts();
  const { openPattern } = usePatternsPlace();
  const differences = differencesIn(language, pattern);
  return (
    <div className={`rounded-lg ${isOpen ? "bg-raised shadow-key" : ""}`}>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => openPattern(index)}
        className={`flex w-full flex-col gap-2 rounded-lg px-3 py-2.5 text-left ${isOpen ? "" : "hover:bg-hover"}`}
      >
        <span className="flex w-full items-baseline justify-between gap-3">
          <span className="text-base font-semibold">{pattern.name}</span>
          <span className={count}>{format(sizeOf(pattern))}</span>
        </span>
        {isOpen ? (
          differences && <span className="text-pretty text-muted-foreground">{differences}</span>
        ) : (
          <span className="flex w-full flex-col gap-1 text-muted-foreground">
            {waysInShort(language, pattern).map(({ name, files }) => (
              <span key={name} className="flex justify-between gap-3">
                <span className="truncate">{name}</span>
                <span className="tabular-nums">{format(files)}</span>
              </span>
            ))}
          </span>
        )}
      </button>
      {isOpen ? (
        <div className="px-1 pb-1">
          <Ways pattern={pattern} index={index} />
        </div>
      ) : null}
    </div>
  );
}

function Ways({ pattern, index }: { pattern: Pattern; index: number }) {
  const { t } = useLanguage();
  const { format } = useCounts();
  const { way: at = firstWay(pattern), openPattern } = usePatternsPlace();
  const folded = foldedWays(pattern);
  const [isOpen, open] = useState(folded.includes(at));
  return (
    <ul>
      {pattern.ways.map(({ name, files }, way) =>
        folded.includes(way) && !isOpen ? null : (
          <li key={name}>
            <button
              type="button"
              aria-current={way === at ? "true" : undefined}
              onClick={() => openPattern(index, way)}
              className={wayRow}
            >
              <span className={`min-w-0 flex-1 text-pretty ${way === at ? "font-medium" : ""}`}>
                {name}
              </span>
              <span className={count}>{format(files.length)}</span>
            </button>
          </li>
        ),
      )}
      {folded.length > 0 ? (
        <li>
          <button
            type="button"
            aria-expanded={isOpen}
            onClick={() => open(!isOpen)}
            className={wayRow}
          >
            <span className="flex-1">{t(isOpen ? "patterns.fewer" : "patterns.each")}</span>
            {isOpen ? (
              <ChevronDownIcon
                aria-hidden="true"
                className="size-4 rotate-180 text-muted-foreground"
              />
            ) : (
              <span className={count}>{format(folded.length)}</span>
            )}
          </button>
        </li>
      ) : null}
      {pattern.unsorted.length > 0 ? (
        <li
          title={pattern.unsorted.join("\n")}
          className="flex justify-between px-2 py-2 text-muted-foreground"
        >
          <span>{t("patterns.unsorted")}</span>
          <span className="tabular-nums">{format(pattern.unsorted.length)}</span>
        </li>
      ) : null}
    </ul>
  );
}
