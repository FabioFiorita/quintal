import { type AskedApproval, askedApproval } from "@porcelain/client";
import { useLanguage } from "../../language.ts";
import { Button, Note, Sheet, View, Words } from "../../ui/index.ts";
import { useUnfinished } from "../comments/drafts.ts";
import { Failure } from "../loaded.tsx";

export function ApproveSheet(asked: AskedApproval) {
  const { t } = useLanguage();
  const approval = askedApproval(t, asked);
  const { open, unread, goesWithIt, hasMoved, error } = approval;
  const drafts = useUnfinished(asked.topic.id);
  return (
    <Sheet open={open} title={t("approve.title")} onClose={asked.onClose}>
      <View gap="regular">
        <Words size="small" tone="quiet">
          {approval.body}
        </Words>
        <Listed title={t("approve.unread")} items={unread} />
        <Listed title={t("approve.goesWithIt")} items={goesWithIt} />
        {drafts.length > 0 ? (
          <Note>
            <Words size="small">{t("approve.draft")}</Words>
            {drafts.map(({ id, body }) => (
              <Words key={id} size="small" tone="quiet" lines={2}>
                {body}
              </Words>
            ))}
          </Note>
        ) : null}
        {hasMoved ? (
          <Note>
            <Words size="small">{t("approve.moved")}</Words>
          </Note>
        ) : error ? (
          <Note>
            <Failure error={error} />
          </Note>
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
    <View gap="tight">
      <Words size="small" face="strong" heading>
        {title}
      </Words>
      {items.map((item) => (
        <Words key={item} size="small" tone="quiet" even>
          {item}
        </Words>
      ))}
    </View>
  );
}
