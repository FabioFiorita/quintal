import { type AskedApproval, useAskedApproval } from "@porcelain/client";
import { View } from "react-native";
import { Button, Notice, Sheet, Text, useLanguage } from "../../ui/index.ts";
import { useUnfinished } from "../comments/drafts.ts";
import { Failure } from "../loaded.tsx";

export function ApproveSheet(asked: AskedApproval) {
  const { t } = useLanguage();
  const approval = useAskedApproval(useLanguage(), asked);
  const { open, unread, goesWithIt, uncommitted, hasMoved, error } = approval;
  const drafts = useUnfinished(asked.topic.id);
  return (
    <Sheet open={open} title={t("approve.title")} onClose={asked.onClose}>
      <View className="gap-5 px-2">
        <Text variant="quiet">{approval.body}</Text>
        <Listed title={t("approve.unread")} items={unread} />
        <Listed title={t("approve.goesWithIt")} items={goesWithIt ? [goesWithIt] : []} />
        {uncommitted ? (
          <Notice>
            <Text>{uncommitted}</Text>
          </Notice>
        ) : null}
        {drafts.length > 0 ? (
          <Notice>
            <Text>{t("approve.draft")}</Text>
            {drafts.map(({ id, body }) => (
              <Text variant="quiet" key={id} lines={2}>
                {body}
              </Text>
            ))}
          </Notice>
        ) : null}
        {hasMoved ? (
          <Notice>
            <Text>{t("approve.moved")}</Text>
          </Notice>
        ) : error ? (
          <Failure error={error} />
        ) : null}
        {hasMoved ? null : (
          <Button
            label={t(error ? "app.retry" : "approve.approve")}
            loading={approval.sending}
            onPress={approval.approve}
          />
        )}
      </View>
    </Sheet>
  );
}

function Listed({ title, items }: { title: string; items: readonly string[] }) {
  if (items.length === 0) return null;
  return (
    <View className="gap-1">
      <Text variant="label">{title}</Text>
      {items.map((item) => (
        <Text variant="quiet" key={item}>
          {item}
        </Text>
      ))}
    </View>
  );
}
