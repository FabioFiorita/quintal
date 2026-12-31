import { useAsking, useLooked } from "@porcelain/client";
import type { Changes, TopicDetail } from "@porcelain/contracts";
import { useState } from "react";
import { View } from "react-native";
import { useLanguage } from "../../language.ts";
import { Button, copyToPhone, Notice, Text } from "../../ui/index.ts";
import { Failure } from "../loaded.tsx";

export function Asking({ detail, isWritten }: { detail: TopicDetail; isWritten: boolean }) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const asking = useAsking(t, detail.topic, isWritten);
  if (!asking) return null;
  const { words, action, copyText, error } = asking;
  return (
    <Notice
      actions={
        <View className="flex-row flex-wrap gap-2">
          {copyText ? (
            <Button
              kind="secondary"
              size="compact"
              label={t(copied ? "send.copied" : "send.copy")}
              onPress={() => void copyToPhone(copyText).then(setCopied)}
            />
          ) : null}
          {action ? (
            <Button
              kind={asking.leads ? "primary" : "secondary"}
              size="compact"
              label={action}
              loading={asking.working}
              onPress={asking.ask}
            />
          ) : null}
        </View>
      }
    >
      <Text variant="quiet" live>
        {words}
      </Text>
      {error ? <Failure error={error} /> : null}
    </Notice>
  );
}

export function Looked({ detail, changes }: { detail: TopicDetail; changes: Changes }) {
  const looked = useLooked(useLanguage().t, detail, changes);
  if (!looked) return null;
  return (
    <View className="gap-3">
      <Text variant="quiet" live>
        {looked.words}
      </Text>
      {looked.error ? <Failure error={looked.error} /> : null}
      {looked.action ? (
        <Button
          kind="secondary"
          label={looked.action}
          loading={looked.working}
          onPress={looked.look}
        />
      ) : null}
    </View>
  );
}
