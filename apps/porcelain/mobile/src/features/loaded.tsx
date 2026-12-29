import { failureWords, refusedWith } from "@porcelain/client";
import type { UseQueryResult } from "@tanstack/react-query";
import type { ComponentProps, ReactNode } from "react";
import { View } from "react-native";
import { useLanguage } from "../language.ts";
import { EmptyState, NotLoaded, Text } from "../ui/index.ts";
import { ConnectAgain } from "./settings/disconnect.tsx";

export function Loaded<Data>({
  query,
  children,
}: {
  query: UseQueryResult<Data>;
  children: (data: Data) => ReactNode;
}) {
  const { t } = useLanguage();
  if (query.data !== undefined) return children(query.data);
  if (refusedWith(query.error, "not_connected")) return <ConnectAgain />;
  return (
    <NotLoaded
      loads={[query]}
      label={t("phone.loading")}
      notSaved={t("unreachable.title")}
      problem={(error) => t(failureWords(error).word)}
      detail={(error) => failureWords(error).detail}
    />
  );
}

export function Failure({ error }: { error: unknown }) {
  const { t } = useLanguage();
  const { word, detail } = failureWords(error);
  return (
    <View className="gap-1">
      <Text variant="error">{t(word)}</Text>
      {detail ? (
        <Text variant="code" selectable>
          {detail}
        </Text>
      ) : null}
    </View>
  );
}

export function NothingHere(shown: ComponentProps<typeof EmptyState>) {
  return (
    <View className="flex-1 px-4 pt-3">
      <EmptyState {...shown} />
    </View>
  );
}
