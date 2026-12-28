import { listNames, type ReviewList, reviewTabs } from "@porcelain/client";
import type { TopicDetail } from "@porcelain/contracts";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import { Card, Count, Glyph, Sheet, Switcher, View, Words } from "../../ui/index.ts";
import { useCounts } from "../counts.ts";
import { usePlace } from "../topic/place.ts";

export function useReviewSwitcher(detail: TopicDetail, changes: number) {
  const { t } = useLanguage();
  const { format, needYou } = useCounts();
  const { target, choose, prove } = usePlace();
  const [choosing, setChoosing] = useState(false);
  const { tabs, open } = reviewTabs(detail, changes, target.list ?? "changes");
  const hasBriefing = detail.explainers.length > 0;
  const waiting = tabs.reduce((sum, tab) => sum + tab.waiting, 0);
  const numbered = (number: number) => (number > 0 ? format(number) : "");
  const shown = tabs.find(({ list }) => list === open);
  const words = (list: ReviewList, number: number, asks: number) =>
    [`${t(listNames[list])} ${numbered(number)}`.trim(), ...(asks > 0 ? [needYou(asks)] : [])].join(
      ", ",
    );
  const close = () => setChoosing(false);
  if (tabs.length === 1 && !hasBriefing) return { open, lead: null, sheet: null };
  return {
    open,
    lead: (
      <Switcher
        label={words(open, shown?.number ?? 0, waiting)}
        name={t(listNames[open])}
        number={numbered(shown?.number ?? 0)}
        waiting={numbered(waiting)}
        onPress={() => setChoosing(true)}
      />
    ),
    sheet: (
      <Sheet open={choosing} title={t("review.lists")} onClose={close}>
        <View gap="tight">
          {tabs.map((tab) => (
            <Card
              key={tab.list}
              row
              look={tab.list === open ? "chosen" : "plain"}
              selected={tab.list === open}
              label={words(tab.list, tab.number, tab.waiting)}
              onPress={() => {
                close();
                choose({ ...target, list: tab.list });
              }}
            >
              <View fill>
                <Words face="strong">{t(listNames[tab.list])}</Words>
              </View>
              {tab.waiting > 0 ? <Count number={format(tab.waiting)} /> : null}
              <Words tone="quiet" even>
                {numbered(tab.number)}
              </Words>
            </Card>
          ))}
          {hasBriefing ? (
            <Card
              row
              look="plain"
              label={t("briefing.title")}
              onPress={() => {
                close();
                prove({ ...target, briefing: "open" });
              }}
            >
              <View fill>
                <Words face="strong">{t("briefing.title")}</Words>
              </View>
              <Glyph name="book" size={18} tone="celadon" />
            </Card>
          ) : null}
        </View>
      </Sheet>
    ),
  };
}
