import { TastikApiError, useEditConflict, useList, useUpdateItem } from "@tastik/client";
import { itemKinds, stages, type Item, type ListKind, type Tag } from "@tastik/contracts";
import type { TranslationKey } from "@tastik/i18n";
import { Stack, useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import {
  ActionScreen,
  Choice,
  ErrorState,
  HeaderActions,
  Loading,
  MainAction,
  NumberField,
  Text,
  TextField,
  useLanguage,
  useWideScreen,
} from "../../ui/index.ts";
import { useChanged, useDiscardChanges } from "../../ui/discard-changes.ts";
import { useItemMenu } from "../list/item-menu.tsx";
import { ItemAttachments } from "./attachments.tsx";
import { TagField } from "../tags/tag-field.tsx";
import { changeProblem } from "../lists/problems.ts";
import { draftFields, draftOf, type DraftProblem, type ItemDraft } from "./draft.ts";

export function EditItemScreen({ listId, itemId }: { listId: string; itemId: string }) {
  const { t } = useLanguage();
  const router = useRouter();
  const list = useList(listId);
  const item = list.data?.items.find((entry) => entry.id === itemId);
  if (list.isSuccess && list.fetchStatus === "idle" && !item) {
    return (
      <>
        <Stack.Screen options={{ headerRight: undefined }} />
        <ErrorState
          title={t("error.itemNotFound")}
          retryLabel={t("app.backToLists")}
          onRetry={() => router.dismissTo("/")}
        />
      </>
    );
  }
  if (!list.data || !item) return <Loading label={t("editItem.title")} />;
  return <EditItemForm item={item} listKind={list.data.kind} tags={list.data.tags} />;
}

const problemKeys = {
  name: "lists.invalidName",
  url: "editItem.invalidUrl",
  count: "error.invalidNumber",
  step: "error.invalidNumber",
  amount: "error.invalidNumber",
} as const satisfies Record<DraftProblem, TranslationKey>;

function SideBySide({ children }: { children: readonly [ReactNode, ReactNode] }) {
  const wide = useWideScreen();
  const [first, second] = children;
  return (
    <View className={wide ? "flex-row gap-4" : "gap-5"}>
      <View className={wide ? "flex-1" : ""}>{first}</View>
      <View className={wide ? "flex-1" : ""}>{second}</View>
    </View>
  );
}

function ItemFields({
  listId,
  tags,
  draft,
  listKind,
  problem,
  onChange,
}: {
  listId: string;
  tags: readonly Tag[];
  draft: ItemDraft;
  listKind: ListKind;
  problem?: DraftProblem;
  onChange: (draft: ItemDraft) => void;
}) {
  const { t } = useLanguage();
  const set = (changes: Partial<ItemDraft>) => onChange({ ...draft, ...changes });
  const errorFor = (field: DraftProblem) => (problem === field ? t(problemKeys[field]) : undefined);
  return (
    <>
      <TextField
        label={t("editItem.name")}
        value={draft.name}
        onChange={(name) => set({ name })}
        lines="wrap"
        error={errorFor("name")}
      />
      {listKind === "multi" ? (
        <>
          <Text variant="label">{t("list.itemKind")}</Text>
          <Choice
            label={t("list.itemKind")}
            value={draft.kind}
            onChange={(kind) => set({ kind })}
            options={itemKinds.map((value) => ({ value, label: t(`try.kind.${value}`) }))}
          />
        </>
      ) : null}
      {draft.kind === "stepper" ? (
        <SideBySide>
          <NumberField
            label={t("editItem.count")}
            value={draft.count}
            onChange={(count) => set({ count })}
            error={errorFor("count")}
          />
          <NumberField
            label={t("editItem.step")}
            value={draft.step}
            onChange={(step) => set({ step })}
            error={errorFor("step")}
          />
        </SideBySide>
      ) : null}
      {draft.kind === "calculator" ? (
        <SideBySide>
          <NumberField
            label={t("list.amountField")}
            value={draft.amount}
            onChange={(amount) => set({ amount })}
            signed
            error={errorFor("amount")}
          />
          <NumberField
            label={t("editItem.count")}
            value={draft.count}
            onChange={(count) => set({ count })}
            error={errorFor("count")}
          />
        </SideBySide>
      ) : null}
      {draft.kind === "kanban" ? (
        <>
          <Text variant="label">{t("editItem.stage")}</Text>
          <Choice
            label={t("editItem.stage")}
            value={draft.stage}
            onChange={(stage) => set({ stage })}
            options={stages.map((value) => ({ value, label: t(`try.stage.${value}`) }))}
          />
        </>
      ) : null}
      <TagField
        listId={listId}
        tags={tags}
        value={draft.tagId}
        onChange={(tagId) => set({ tagId })}
      />
      <TextField
        label={t("editItem.notes")}
        value={draft.notes}
        onChange={(notes) => set({ notes })}
        lines="paragraph"
      />
      <TextField
        label={t("editItem.link")}
        value={draft.url}
        onChange={(url) => set({ url })}
        placeholder="https://"
        keyboard="url"
        error={errorFor("url")}
      />
    </>
  );
}

function EditItemForm({
  item,
  listKind,
  tags,
}: {
  item: Item;
  listKind: ListKind;
  tags: readonly Tag[];
}) {
  const updateItem = useUpdateItem();
  const conflict = useEditConflict();
  return (
    <ItemEditor
      key={conflict.formKey(item.version)}
      updateItem={updateItem}
      item={item}
      listKind={listKind}
      tags={tags}
      changedElsewhere={conflict.changedElsewhere}
      onChangedElsewhere={conflict.reload}
    />
  );
}

function ItemEditor({
  updateItem,
  item,
  listKind,
  tags,
  changedElsewhere,
  onChangedElsewhere,
}: {
  updateItem: ReturnType<typeof useUpdateItem>;
  item: Item;
  listKind: ListKind;
  tags: readonly Tag[];
  changedElsewhere: boolean;
  onChangedElsewhere: () => void;
}) {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const [draft, setDraft] = useState(() => draftOf(item, locale));
  const changed = useChanged(draft);
  const [original] = useState(item);
  const [saveProblem, setSaveProblem] = useState<string>();
  const [failedSaves, setFailedSaves] = useState(0);
  const fields = draftFields(draft, locale);
  const allowLeaving = useDiscardChanges(changed && !updateItem.isPending);
  const menu = useItemMenu(item, { onDelete: close });

  function close() {
    allowLeaving();
    router.back();
  }

  function save() {
    setSaveProblem(undefined);
    if (typeof fields === "string") {
      setFailedSaves(failedSaves + 1);
      return;
    }
    const { kind, count, stage, ...rest } = fields;
    const changedKind = kind !== original.kind;
    updateItem.mutate(
      {
        listId: item.listId,
        itemId: item.id,
        changes: {
          ...rest,
          ...(listKind === "multi" && changedKind ? { kind } : {}),
          count: "count" in original && count === original.count ? undefined : count,
          stage: original.kind === "kanban" && stage === original.stage ? undefined : stage,
          version: original.version,
        },
      },
      {
        onSuccess: close,
        onError: (error) => {
          if (error instanceof TastikApiError && error.body.error === "item_changed") {
            onChangedElsewhere();
            return;
          }
          setSaveProblem(changeProblem(t, error));
        },
      },
    );
  }

  return (
    <>
      <HeaderActions actions={[{ icon: "more", label: t("item.menu"), menu }]} />
      <ActionScreen failedSaves={failedSaves}>
        {changedElsewhere ? <Text variant="error">{t("list.itemChanged")}</Text> : null}
        <ItemFields
          listId={item.listId}
          tags={tags}
          draft={draft}
          listKind={listKind}
          problem={failedSaves > 0 && typeof fields === "string" ? fields : undefined}
          onChange={setDraft}
        />
        <ItemAttachments listId={item.listId} itemId={item.id} />
        <MainAction
          label={t("list.save")}
          onPress={save}
          loading={updateItem.isPending}
          problem={saveProblem}
        />
      </ActionScreen>
    </>
  );
}
