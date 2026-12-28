import { briefingOf } from "@porcelain/client";
import type { TopicDetail } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { Card, Glyph, View, Words } from "../../ui/index.ts";
import { useDates } from "../counts.ts";
import { usePlace } from "../topic/place.ts";

export function Briefing({ detail }: { detail: TopicDetail }) {
  const { t } = useLanguage();
  const dates = useDates();
  const { prove } = usePlace();
  const { summary } = detail.topic;
  const briefing = briefingOf(t, detail);
  if (!briefing) {
    return summary ? (
      <View pad="side">
        <Words tone="quiet">{summary}</Words>
      </View>
    ) : null;
  }
  const { page, heading, body, writer, revision, earlier } = briefing;
  return (
    <Card
      row
      label={`${t("briefing.title")}, ${writer}, ${heading}`}
      onPress={() => prove({ briefing: "open" })}
    >
      <Glyph name="book" size={22} tone="celadon" />
      <View fill gap="tight">
        <View layout="wrap" gap="small">
          <Words size="tiny" face="strong" tone="celadon">
            {t("briefing.title")}
          </Words>
          <Words size="tiny" tone="quiet">
            {writer}
          </Words>
        </View>
        <Words face="heading">{heading}</Words>
        {body ? (
          <Words size="small" tone="quiet" lines={2}>
            {body}
          </Words>
        ) : null}
        <View layout="wrap" gap="regular">
          {revision ? (
            <Words size="tiny" tone="quiet">
              {revision}
            </Words>
          ) : null}
          <Words size="tiny" tone="quiet">
            {t("briefing.updated", { when: dates.day(page.updatedAt) })}
          </Words>
        </View>
        {earlier ? (
          <Words size="tiny" tone="amber">
            {t("briefing.earlier")}
          </Words>
        ) : null}
      </View>
      <Glyph name="next" size={18} tone="quiet" />
    </Card>
  );
}
