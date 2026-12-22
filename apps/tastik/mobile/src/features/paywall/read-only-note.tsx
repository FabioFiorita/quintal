import {
  useLists,
  useSetV4ActiveLists,
  useSubscription,
  useV4ActiveLists,
  v4ItemCount,
  v4Editing,
  v4ListChoices,
} from "@tastik/client";
import { isV4FreeKind, v4FreeLimits, type ListDetail, type Lists } from "@tastik/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Button, Sheet, SwitchRow, Text, useLanguage } from "../../ui/index.ts";
import { RestorePurchases } from "./restore-purchases.tsx";

function ChooseLists({ lists, active }: { lists: Lists; active: string[] }) {
  const { t } = useLanguage();
  const save = useSetV4ActiveLists();
  const [draft, setDraft] = useState<string[]>();
  const selected = draft ?? active;
  const close = () => setDraft(undefined);
  const items = v4ItemCount(lists, selected);
  return (
    <>
      <Button
        size="compact"
        kind="secondary"
        label={t("v4Free.choose")}
        onPress={() => {
          save.reset();
          setDraft(active);
        }}
      />
      <Sheet
        open={draft !== undefined}
        onClose={close}
        title={t("v4Free.choose")}
        closeLabel={t("app.close")}
      >
        <Text variant="quiet">{t("v4Free.limits")}</Text>
        {lists.map(({ id, name, kind, itemCount, doneCount }) => (
          <SwitchRow
            key={id}
            label={`${name}, ${t(`try.kind.${kind}`)}, ${t("try.progress", { done: doneCount, total: itemCount })}`}
            value={selected.includes(id)}
            disabled={
              save.isPending || (!selected.includes(id) && selected.length >= v4FreeLimits.lists)
            }
            onChange={(on) =>
              setDraft(on ? [...selected, id] : selected.filter((entry) => entry !== id))
            }
          />
        ))}
        <Text>{t("v4Free.usage", { lists: selected.length, items })}</Text>
        {items > v4FreeLimits.items ? <Text variant="quiet">{t("v4Free.reduce")}</Text> : null}
        {save.isError ? <Text variant="error">{t("v4Free.failed")}</Text> : null}
        <Button
          label={t("list.save")}
          loading={save.isPending}
          onPress={() => save.mutate({ listIds: selected }, { onSuccess: close })}
        />
      </Sheet>
    </>
  );
}

function FreeVersionNote({
  detail,
  lists,
  active,
}: {
  detail: ListDetail | undefined;
  lists: Lists;
  active: NonNullable<ReturnType<typeof useV4ActiveLists>["data"]>;
}) {
  const { t } = useLanguage();
  const choices = v4ListChoices(lists);
  const access = detail && v4Editing(active, lists, detail);
  if (access === "editing" || access === "full") return null;
  const over =
    access === "reduce" || (!detail && v4ItemCount(choices, active.listIds) > v4FreeLimits.items);
  return (
    <View className="gap-2">
      <Text variant="quiet">
        {t(over ? "v4Free.reduce" : detail ? "v4Free.inactive" : "v4Free.summary")}
      </Text>
      {choices.length === 0 && !detail ? <Text variant="quiet">{t("v4Free.empty")}</Text> : null}
      <Text variant="quiet">{t("v4Free.boughtPro")}</Text>
      <RestorePurchases>
        {choices.length > 0 && (!detail || isV4FreeKind(detail.kind)) ? (
          <ChooseLists lists={choices} active={active.listIds} />
        ) : null}
      </RestorePurchases>
    </View>
  );
}

export function ReadOnlyNote({
  detail,
  besideList = false,
}: {
  detail?: ListDetail;
  besideList?: boolean;
}) {
  const { t } = useLanguage();
  const router = useRouter();
  const subscription = useSubscription();
  const lists = useLists().data ?? [];
  const active = useV4ActiveLists().data;
  if (subscription.data?.active !== false || detail?.role === "editor") return null;
  if (active) return <FreeVersionNote detail={detail} lists={lists} active={active} />;
  if (besideList || !lists.some((list) => list.role === "owner")) return null;
  return (
    <View className="gap-3 rounded-2xl border border-border bg-card px-4 py-3">
      <Text variant="quiet">{t("paywall.readOnly")}</Text>
      <Button
        label={t("paywall.subscribe")}
        kind="secondary"
        onPress={() => router.navigate("/subscribe")}
      />
    </View>
  );
}
