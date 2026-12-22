import { TastikApiError, useEditConflict, useList, useUpdateItem } from "@tastik/client";
import { itemKinds, stages, type Item, type ListKind, type Tag } from "@tastik/contracts";
import type { Translate } from "@tastik/i18n";
import { Stack, useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import {
  ActionScreen,
  Choice,
  ErrorState,
  IconButton,
  Loading,
  MainAction,
  Text,
  TextField,
  useLanguage,
  useWideScreen,
} from "../../ui/index.ts";
import { ItemMenu } from "../list/item-menu.tsx";
import { ItemAttachments } from "./attachments.tsx";
import { TagField } from "../tags/tag-field.tsx";
import { changeProblem } from "../lists/problems.ts";
import { draftFields, draftOf, type DraftProblem, type ItemDraft } from "./draft.ts";

interface Problem {
  readonly field: DraftProblem | "save";
  readonly message: string;
}

function draftProblem(t: Translate, field: DraftProblem): Problem {
  switch (field) {
    case "name":
      return { field, message: t("lists.invalidName") };
    case "url":
      return { field, message: t("editItem.invalidUrl") };
    case "number":
      return { field, message: t("error.invalidNumber") };
  }
}

function saveMessage(problem: Problem | undefined) {
  return problem?.field === "save" ? problem.message : undefined;
}

function saveProblem(t: Translate, error: unknown): Problem | undefined {
  const message = changeProblem(t, error);
  return message === undefined ? undefined : { field: "save", message };
}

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
  problem?: Problem;
  onChange: (draft: ItemDraft) => void;
}) {
  const { t } = useLanguage();
  const set = (changes: Partial<ItemDraft>) => onChange({ ...draft, ...changes });
  const errorFor = (field: DraftProblem) =>
    problem?.field === field ? problem.message : undefined;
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
          <TextField
            label={t("editItem.count")}
            value={draft.count}
            onChange={(count) => set({ count })}
            keyboard="decimal"
          />
          <TextField
            label={t("editItem.step")}
            value={draft.step}
            onChange={(step) => set({ step })}
            keyboard="decimal"
            error={errorFor("number")}
          />
        </SideBySide>
      ) : null}
      {draft.kind === "calculator" ? (
        <SideBySide>
          <TextField
            label={t("list.amountField")}
            value={draft.amount}
            onChange={(amount) => set({ amount })}
            keyboard="decimal"
          />
          <TextField
            label={t("editItem.count")}
            value={draft.count}
            onChange={(count) => set({ count })}
            keyboard="decimal"
            error={errorFor("number")}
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
  const [original] = useState(item);
  const [problem, setProblem] = useState<Problem>();
  const [failedSaves, setFailedSaves] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  function refuse(found: Problem) {
    setProblem(found);
    setFailedSaves(failedSaves + 1);
  }

  function save() {
    const fields = draftFields(draft);
    if (typeof fields === "string") {
      refuse(draftProblem(t, fields));
      return;
    }
    setProblem(undefined);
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
        onSuccess: () => router.back(),
        onError: (error) => {
          if (error instanceof TastikApiError && error.body.error === "item_changed") {
            onChangedElsewhere();
            return;
          }
          setProblem(saveProblem(t, error));
        },
      },
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <IconButton icon="more" label={t("item.menu")} onPress={() => setMenuOpen(true)} />
          ),
        }}
      />
      <ActionScreen failedSaves={failedSaves}>
        {changedElsewhere ? <Text variant="error">{t("list.itemChanged")}</Text> : null}
        <ItemFields
          listId={item.listId}
          tags={tags}
          draft={draft}
          listKind={listKind}
          problem={problem}
          onChange={setDraft}
        />
        <ItemAttachments listId={item.listId} itemId={item.id} />
        <MainAction
          label={t("list.save")}
          onPress={save}
          loading={updateItem.isPending}
          problem={saveMessage(problem)}
        />
      </ActionScreen>
      <ItemMenu
        item={item}
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onDelete={() => router.back()}
      />
    </>
  );
}
