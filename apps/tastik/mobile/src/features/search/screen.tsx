import type { SearchResult } from "@tastik/contracts";
import { searchResultKey, searchResultWords } from "@tastik/client";
import { Stack, useNavigation, useRouter, type NativeStackNavigationProp } from "expo-router";
import { useRef, useState } from "react";
import { Platform, View } from "react-native";
import type { SearchBarCommands } from "react-native-screens";
import {
  Card,
  Icon,
  ListMark,
  ListScreen,
  Text,
  useGoBack,
  useLanguage,
  useWhileMounted,
} from "../../ui/index.ts";
import { useSearchResults } from "./results.ts";

export function SearchScreen() {
  const { t } = useLanguage();
  const leave = useGoBack();
  const field = useFocusOnceOpen();
  const [text, setText] = useState("");
  const { results, more, message } = useSearchResults(text);

  return (
    <>
      <Stack.SearchBar
        ref={field}
        autoFocus
        disableBackButtonOverride
        autoCapitalize="none"
        placement="stacked"
        hideWhenScrolling={false}
        obscureBackground={false}
        placeholder={t("search.label")}
        onChangeText={({ nativeEvent }) => setText(nativeEvent.text)}
        onCancelButtonPress={leave}
        onClose={leave}
      />
      <ListScreen
        entries={results}
        keyOf={searchResultKey}
        render={(result) => <ResultCard result={result} />}
        header={message ? <Text variant="quiet">{message}</Text> : undefined}
        empty={null}
        footer={more ? <Text variant="quiet">{t("search.more")}</Text> : undefined}
      />
    </>
  );
}

function ResultCard({ result }: { result: SearchResult }) {
  const { t } = useLanguage();
  const router = useRouter();
  const { list } = result;
  const { title, detail } = searchResultWords(t, result);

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

function useFocusOnceOpen() {
  const navigation = useNavigation<NativeStackNavigationProp<Record<string, undefined>>>();
  const field = useRef<SearchBarCommands>(null);
  useWhileMounted(() => {
    const stop = navigation.addListener("transitionEnd", () => {
      stop();
      if (Platform.OS === "ios") field.current?.focus();
    });
    return stop;
  });
  return field;
}
