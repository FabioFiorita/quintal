import { evidenceMedia, useMedia } from "@porcelain/client";
import type { Evidence, TopicDetail } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { Card, Glyph, Picture, Quiet, Scroll, View, Words } from "../../ui/index.ts";
import { usePlace } from "../topic/place.ts";
import { EvidenceView } from "./evidence-view.tsx";

export function EvidencePane({ detail: { evidence } }: { detail: TopicDetail }) {
  const { t } = useLanguage();
  const { target, choose, beside } = usePlace();
  const [first] = evidence;
  if (!first) return <Quiet title={t("evidence.none.title")} body={t("evidence.none.body")} />;
  const open = evidence.find(({ id }) => id === target.evidence) ?? first;
  const groups = [...new Set(evidence.map(({ groupTitle }) => groupTitle))];
  return (
    <Scroll paper>
      {beside ? null : <EvidenceView key={open.id} item={open} />}
      {beside || evidence.length > 1 ? (
        <View gap="large">
          {beside ? null : (
            <Words size="large" face="heading" heading>
              {t("phone.evidence")}
            </Words>
          )}
          {groups.map((group) => (
            <View key={group} gap="tight">
              {group ? (
                <Words size="small" tone="quiet" face="strong" heading>
                  {group}
                </Words>
              ) : null}
              {evidence
                .filter(({ groupTitle }) => groupTitle === group)
                .map((item) => (
                  <Item
                    key={item.id}
                    item={item}
                    selected={item.id === open.id}
                    onPress={() => choose({ evidence: item.id })}
                  />
                ))}
            </View>
          ))}
        </View>
      ) : null}
    </Scroll>
  );
}

function Item({
  item,
  selected,
  onPress,
}: {
  item: Evidence;
  selected: boolean;
  onPress: () => void;
}) {
  const { t } = useLanguage();
  const { title, kind, metric } = item;
  return (
    <Card
      row
      look={selected ? "chosen" : "plain"}
      label={title}
      selected={selected}
      onPress={onPress}
    >
      <Thumbnail item={item} />
      <View fill gap="tight">
        <Words face="strong" lines={2}>
          {title}
        </Words>
        <Words size="small" tone="quiet">
          {metric?.delta ?? t(kind === "video" ? "evidence.video" : "evidence.picture")}
        </Words>
      </View>
    </Card>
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
