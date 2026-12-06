import { searchable, useSearch } from "@tastik/client";
import type { SearchResult } from "@tastik/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Card, Icon, ListMark, ListScreen, Text, TextField, useLanguage } from "../../ui/index.ts";
import { problemMessage } from "../lists/problems.ts";

function resultKey(result: SearchResult): string {
  switch (result.match) {
    case "list":
      return `list-${result.list.id}`;
    case "item":
      return `item-${result.item.id}`;
    case "tag":
      return `tag-${result.tag.id}`;
  }
}

function ResultCard({ result }: { result: SearchResult }) {
  const { t } = useLanguage();
  const router = useRouter();
  const { list } = result;
  const title =
    result.match === "item"
      ? result.item.name
      : result.match === "tag"
        ? result.tag.name
        : list.name;
  const detail =
    result.match === "item"
      ? list.name
      : result.match === "tag"
        ? t("search.tagIn", { list: list.name })
        : t("search.list");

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
  const search = useSearch(text);
  const ready = searchable(text);
  const found = ready ? search.data : undefined;

  function status(): string | undefined {
    if (!ready) return t("search.short");
    if (search.isError) return problemMessage(t, search.error);
    if (!found) return t("search.searching");
    if (found.results.length === 0) return t("search.none", { text: text.trim() });
    return undefined;
  }
  const message = status();

  return (
    <ListScreen
      entries={found?.results ?? []}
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
      footer={found?.more ? <Text variant="quiet">{t("search.more")}</Text> : undefined}
    />
  );
}
