import { useLists } from "@tastik/client";
import type { List } from "@tastik/contracts";
import { Stack, useRouter } from "expo-router";
import { View } from "react-native";
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  IconButton,
  ListScreen,
  Loading,
  Text,
  useLanguage,
} from "../../ui/index.ts";
import { problemMessage } from "./problems.ts";

function ListCard({ list }: { list: List }) {
  const { t } = useLanguage();
  const router = useRouter();
  return (
    <Card
      label={t("lists.open", { name: list.name })}
      onPress={() => router.push(`/lists/${list.id}`)}
    >
      <View className="flex-row items-center gap-2">
        <View className="flex-1 gap-0.5">
          <Text variant="heading" lines={2}>
            {list.name}
          </Text>
          <Text variant="quiet">
            {t(`try.kind.${list.kind}`)} ·{" "}
            {t("try.progress", { done: list.doneCount, total: list.itemCount })}
          </Text>
        </View>
        <Icon name="next" tone="quiet" />
      </View>
    </Card>
  );
}

export function ListsScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const lists = useLists();

  return (
    <>
      <Stack.Screen
        options={{
          headerLeft: () => (
            <IconButton
              icon="account"
              label={t("account.title")}
              onPress={() => router.push("/account")}
            />
          ),
          headerRight: () => (
            <IconButton
              icon="plus"
              label={t("lists.new")}
              onPress={() => router.push("/new-list")}
            />
          ),
        }}
      />
      {lists.isPending ? (
        <Loading label={t("lists.title")} />
      ) : lists.data === undefined ? (
        <ErrorState
          title={problemMessage(t, lists.error)}
          retryLabel={t("app.retry")}
          onRetry={() => void lists.refetch()}
        />
      ) : (
        <ListScreen
          entries={lists.data}
          keyOf={(list) => list.id}
          render={(list) => <ListCard list={list} />}
          empty={
            <EmptyState title={t("lists.empty")}>
              <Button label={t("lists.new")} onPress={() => router.push("/new-list")} />
            </EmptyState>
          }
        />
      )}
    </>
  );
}
