import type { SearchResult } from "@tastik/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Card, Icon, ListMark, ListScreen, Text, TextField, useLanguage } from "../../ui/index.ts";
import { resultKey, useResultText, useSearchResults } from "./results.ts";

function ResultCard({ result }: { result: SearchResult }) {
  const { t } = useLanguage();
  const router = useRouter();
  const { list } = result;
  const { title, detail } = useResultText(result);

  function open() {
    if (result.match === "item") {
      router.navigate(`/lists/${list.id}/items/${result.item.id}`);
    } else if (result.match === "tag") {
      router.navigate({
        pathname: "/lists/[listId]",
        params: { listId: list.id, tag: result.tag.id },
      });
    } else {
      router.navigate(`/lists/${list.id}`);
    }
  }

  return (
    <Card label={t("lists.open", { name: title })} onPress={open}>
      <View className="flex-row items-center gap-3">
        <ListMark icon={list.icon} color={list.color} />
        <View className="flex-1 gap-0.5">
          <Text variant="label" lines={2}>
            {title}
          </Text>
          <Text variant="quiet" lines={1}>
            {detail}
          </Text>
        </View>
        <Icon name="next" tone="quiet" />
      </View>
    </Card>
  );
}

export function SearchScreen() {
  const { t } = useLanguage();
  const [text, setText] = useState("");
  const { results, more, message } = useSearchResults(text);

  return (
    <ListScreen
      entries={results}
      keyOf={resultKey}
      render={(result) => <ResultCard result={result} />}
      header={
        <>
          <TextField
            label={t("search.label")}
            hideLabel
            value={text}
            onChange={setText}
            placeholder={t("search.label")}
            autoFocus
          />
          {message ? <Text variant="quiet">{message}</Text> : null}
        </>
      }
      empty={null}
      footer={more ? <Text variant="quiet">{t("search.more")}</Text> : undefined}
    />
  );
}
