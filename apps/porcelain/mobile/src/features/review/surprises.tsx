import { surprisesByKind } from "@porcelain/client";
import type { Changes, ChangeScope, TopicDetail } from "@porcelain/contracts";
import { View } from "react-native";
import { useLanguage } from "../../language.ts";
import { Icon, Row, Rows, StatusText, Text } from "../../ui/index.ts";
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
    <View className="gap-2">
      <View className="px-3">
        <Text variant="heading">{t("surprises.title")}</Text>
        {detail.topic.asked ? null : <Text variant="quiet">{t("surprises.noRequest")}</Text>}
      </View>
      <Rows>
        {surprisesByKind(t, related.surprises).flatMap(({ title, lines }) =>
          lines.map(({ text, path, line, side }, index) => {
            const before = side === "before" ? side : undefined;
            return (
              <Row
                key={text}
                label={`${title}: ${text}`}
                selected={
                  beside && target.path === path && target.from === line && target.side === before
                }
                onPress={() => prove({ scope, path, from: line, side: before })}
              >
                <View className="flex-1 gap-0.5 py-2">
                  {index === 0 ? <StatusText tone="amber">{title}</StatusText> : null}
                  <Text>{text}</Text>
                </View>
                <Icon name="next" size={18} tone="quiet" />
              </Row>
            );
          }),
        )}
      </Rows>
    </View>
  );
}
