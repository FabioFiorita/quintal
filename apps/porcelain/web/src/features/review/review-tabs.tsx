import { listNames, type ReviewList, reviewTabs } from "@porcelain/client";
import type { TopicDetail } from "@porcelain/contracts";
import { useState } from "react";
import { useCounts } from "@/features/counts.ts";
import { shownIn, usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { BookOpenIcon, ChevronDownIcon } from "@/ui/icons.ts";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "@/ui/menu.tsx";

type Tab = ReturnType<typeof reviewTabs>["tabs"][number];

export function useReviewTabs(detail: TopicDetail, changes: number) {
  const { place, pick, show } = usePlace();
  const { tabs, open } = reviewTabs(detail, changes, place.list ?? "changes");
  const shows = shownIn(place);
  return {
    tabs,
    open,
    look: (list: ReviewList) => pick({ ...place, list }),
    briefing:
      detail.explainers.length > 0
        ? {
            open: shows === undefined || shows === "briefing",
            show: () => show({ ...place, briefing: "open" }),
          }
        : undefined,
  };
}

type ReviewTabs = ReturnType<typeof useReviewTabs>;

export const hasTabs = ({ tabs, briefing }: ReviewTabs) =>
  tabs.length > 1 || briefing !== undefined;

export function ReviewPills({ tabs, open, look, briefing }: ReviewTabs) {
  const { t } = useLanguage();
  return (
    <nav
      aria-label={t("review.lists")}
      className="@container flex shrink-0 items-center gap-2 px-3 pt-2.5"
    >
      <div className="flex min-w-0 flex-1 gap-0.5 overflow-x-auto [scrollbar-width:none]">
        {tabs.map((tab) => (
          <button
            key={tab.list}
            type="button"
            aria-pressed={tab.list === open}
            onClick={() => look(tab.list)}
            className="flex h-7 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-pick aria-pressed:text-foreground"
          >
            <TabWords tab={tab} />
          </button>
        ))}
      </div>
      {briefing ? (
        <button
          type="button"
          aria-pressed={briefing.open}
          onClick={briefing.show}
          className="flex h-7 shrink-0 items-center gap-1.5 rounded-full border border-edge px-3 text-xs font-medium transition-colors hover:bg-hover aria-pressed:border-celadon aria-pressed:bg-celadon-soft aria-pressed:text-celadon-ink"
        >
          <BookOpenIcon aria-hidden="true" className="size-3.5" />
          <span className="@max-md:sr-only">{t("briefing.title")}</span>
        </button>
      ) : null}
    </nav>
  );
}

export function ReviewMenu({ tabs, open, look, briefing }: ReviewTabs) {
  const { t } = useLanguage();
  const [choosing, setChoosing] = useState(false);
  const waiting = tabs.find((tab) => tab.waiting > 0);
  const tab = tabs.find(({ list }) => list === open);
  return (
    <Menu open={choosing} onOpenChange={setChoosing}>
      <MenuTrigger render={<Button />}>
        {tab ? <TabWords tab={tab} /> : null}
        {waiting && waiting !== tab ? <Waiting number={waiting.waiting} /> : null}
        <ChevronDownIcon aria-hidden="true" className="text-muted-foreground" />
      </MenuTrigger>
      <MenuContent align="start" className="w-56">
        <MenuRadioGroup value={open}>
          {tabs.map((one) => (
            <MenuRadioItem
              key={one.list}
              value={one.list}
              onClick={() => {
                setChoosing(false);
                look(one.list);
              }}
              className="min-h-10"
            >
              <TabWords tab={one} />
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
        {briefing ? (
          <>
            <MenuSeparator />
            <MenuItem onClick={briefing.show} className="min-h-10">
              <BookOpenIcon aria-hidden="true" />
              {t("briefing.title")}
            </MenuItem>
          </>
        ) : null}
      </MenuContent>
    </Menu>
  );
}

function TabWords({ tab: { list, number, waiting } }: { tab: Tab }) {
  const { t } = useLanguage();
  const { format } = useCounts();
  return (
    <>
      {t(listNames[list])}
      {number > 0 ? (
        <span className="text-muted-foreground tabular-nums">{format(number)}</span>
      ) : null}
      {waiting > 0 ? <Waiting number={waiting} /> : null}
    </>
  );
}

function Waiting({ number }: { number: number }) {
  const { format, needYou } = useCounts();
  return (
    <span
      title={needYou(number)}
      className="grid h-4.5 min-w-4.5 place-items-center rounded-full bg-amber px-1 text-[11px] leading-none font-semibold text-paper tabular-nums"
    >
      <span aria-hidden="true">{format(number)}</span>
      <span className="sr-only">{needYou(number)}</span>
    </span>
  );
}
