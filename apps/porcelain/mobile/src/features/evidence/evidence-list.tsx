import { evidenceMedia, useMedia } from "@porcelain/client";
import type { Evidence } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { Card, Glyph, Picture, View, Words } from "../../ui/index.ts";
import { usePlace } from "../topic/place.ts";

export function EvidenceList({ evidence }: { evidence: readonly Evidence[] }) {
  const { t } = useLanguage();
  const { target, prove, beside } = usePlace();
  if (evidence.length === 0) return null;
  return (
    <View label={t("review.evidence")}>
      {evidence.map((item) => {
        const { id, title, kind, metric, groupTitle } = item;
        const what = metric?.delta ?? t(kind === "video" ? "evidence.video" : "evidence.picture");
        const selected = beside && target.evidence === id;
        return (
          <Card
            key={id}
            row
            look={selected ? "chosen" : "plain"}
            label={`${title}, ${what}`}
            selected={selected}
            onPress={() => prove({ evidence: id })}
          >
            <Thumbnail item={item} />
            <View fill gap="tight">
              <Words size="small" face="strong" lines={2}>
                {title}
              </Words>
              <View layout="row" gap="regular">
                <Words size="tiny" tone="quiet">
                  {what}
                </Words>
                {groupTitle ? (
                  <View fill>
                    <Words size="tiny" tone="quiet" lines={1}>
                      {groupTitle}
                    </Words>
                  </View>
                ) : null}
              </View>
            </View>
            <Glyph name={kind === "video" ? "play" : "next"} tone="quiet" />
          </Card>
        );
      })}
    </View>
  );
}

function Thumbnail({ item }: { item: Evidence }) {
  const { data: ticket } = useMedia(item.topicId);
  if (item.kind === "metric") return <Glyph name="timer" size={22} tone="quiet" boxed />;
  const side = item.after ? "after" : "before";
  return (
    <Picture
      look="thumbnail"
      label=""
      src={ticket === undefined ? undefined : evidenceMedia(ticket, item, side)?.still}
    />
  );
}
