import { surprisesByKind } from "@porcelain/client";
import type { Changes, ChangeScope, TopicDetail } from "@porcelain/contracts";
import { useLanguage } from "../../language.ts";
import { Card, Glyph, Tray, View, Words } from "../../ui/index.ts";
import { usePlace } from "../topic/place.ts";

export function Surprises({
  detail,
  related,
  scope,
}: {
  detail: TopicDetail;
  related: Changes["related"];
  scope: ChangeScope;
}) {
  const { t } = useLanguage();
  const { target, prove, beside } = usePlace();
  if (!related?.surprises?.length) return null;
  return (
    <Tray done={false}>
      <View pad="head">
        <Words face="heading" heading>
          {t("surprises.title")}
        </Words>
      </View>
      {surprisesByKind(t, related.surprises).map(({ kind, title, lines }) => (
        <View key={kind}>
          <View pad="side">
            <Words size="tiny" face="strong" tone="amber">
              {title}
            </Words>
          </View>
          {lines.map(({ text, path, line, side }) => {
            const before = side === "before" ? side : undefined;
            const selected =
              beside && target.path === path && target.from === line && target.side === before;
            return (
              <Card
                key={text}
                look={selected ? "chosen" : "plain"}
                row
                label={text}
                selected={selected}
                onPress={() => prove({ scope, path, from: line, side: before })}
              >
                <View fill>
                  <Words size="small">{text}</Words>
                </View>
                <Glyph name="next" tone="quiet" />
              </Card>
            );
          })}
        </View>
      ))}
      {detail.topic.asked ? null : (
        <View pad="head">
          <Words size="tiny" tone="quiet">
            {t("surprises.noRequest")}
          </Words>
        </View>
      )}
    </Tray>
  );
}
