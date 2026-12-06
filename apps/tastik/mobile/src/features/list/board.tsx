import { useMoveItem } from "@tastik/client";
import { stages, type Item } from "@tastik/contracts";
import { useRouter } from "expo-router";
import { View } from "react-native";
import { Card, Pill, Text, useLanguage } from "../../ui/index.ts";
import { AttachmentBadge } from "./attachment-badge.tsx";
import { nextStage } from "./rows.tsx";

type Card = Extract<Item, { kind: "kanban" }>;

function BoardCard({ card }: { card: Card }) {
  const { t } = useLanguage();
  const router = useRouter();
  const moveItem = useMoveItem();
  const next = nextStage(card.stage);
  return (
    <Card
      label={t("list.editItem", { name: card.name })}
      onPress={() => router.navigate(`/lists/${card.listId}/items/${card.id}`)}
    >
      <View className="flex-row items-center gap-3">
        <View className="flex-1">
          <Text struck={card.stage === "done"} lines={3}>
            {card.name}
          </Text>
        </View>
        <AttachmentBadge listId={card.listId} itemId={card.id} />
        <Pill
          label={t("try.moveNext", { next: t(`try.stage.${next}`) })}
          accessibilityLabel={t("try.moveTo", {
            name: card.name,
            stage: t(`try.stage.${card.stage}`),
            next: t(`try.stage.${next}`),
          })}
          onPress={() =>
            moveItem.mutate({
              listId: card.listId,
              itemId: card.id,
              move: { before: null, stage: next },
            })
          }
        />
      </View>
    </Card>
  );
}

export function Board({ items }: { items: readonly Item[] }) {
  const { t } = useLanguage();
  const cards = items.filter((item): item is Card => item.kind === "kanban");
  return (
    <View className="gap-5">
      {stages.map((stage) => {
        const column = cards.filter((card) => card.stage === stage);
        return (
          <View key={stage} className="gap-2.5">
            <Text variant="label">
              {t(`try.stage.${stage}`)} · {column.length}
            </Text>
            {column.map((card) => (
              <BoardCard key={card.id} card={card} />
            ))}
          </View>
        );
      })}
    </View>
  );
}
