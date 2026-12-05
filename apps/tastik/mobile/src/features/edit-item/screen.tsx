import {
  TastikApiError,
  useCreateItem,
  useDeleteItem,
  useEditConflict,
  useList,
  useNewId,
  useUpdateItem,
} from "@tastik/client";
import { itemKinds, stages, type Item, type ListKind, type Tag } from "@tastik/contracts";
import type { Translate } from "@tastik/i18n";
import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";
import {
  Button,
  Choice,
  FormScreen,
  IconButton,
  Loading,
  SwitchRow,
  Text,
  TextField,
  useLanguage,
} from "../../ui/index.ts";
import { ItemMenu } from "../list/item-menu.tsx";
import { ItemAttachments } from "./attachments.tsx";
import { TagField } from "../tags/tag-field.tsx";
import { changeProblem } from "../lists/problems.ts";
import { draftFields, draftOf, nextDraft, type DraftProblem, type ItemDraft } from "./draft.ts";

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

function SaveProblem({ problem }: { problem?: Problem }) {
  return problem?.field === "save" ? <Text variant="error">{problem.message}</Text> : null;
}

function saveProblem(t: Translate, error: unknown): Problem | undefined {
  const message = changeProblem(t, error);
  return message === undefined ? undefined : { field: "save", message };
}

export function EditItemScreen({ listId, itemId }: { listId: string; itemId: string }) {
  const { t } = useLanguage();
  const list = useList(listId);
  const item = list.data?.items.find((entry) => entry.id === itemId);
  if (!list.data || !item) return <Loading label={t("editItem.title")} />;
  return <EditItemForm item={item} listKind={list.data.kind} tags={list.data.tags} />;
}

export function NewItemScreen({
  listId,
  name,
  tagId,
}: {
  listId: string;
  name?: string;
  tagId?: string;
}) {
  const { t } = useLanguage();
  const list = useList(listId);
  if (!list.data) return <Loading label={t("editItem.newTitle")} />;
  const tag = list.data.tags.find((entry) => entry.id === tagId);
  return (
    <NewItemForm
      listId={listId}
      listKind={list.data.kind}
      tags={list.data.tags}
      name={name}
      tagId={tag?.id ?? null}
    />
  );
}

function ItemFields({
  listId,
  tags,
  draft,
  listKind,
  problem,
  onChange,
  onSubmit,
}: {
  listId: string;
  tags: readonly Tag[];
  draft: ItemDraft;
  listKind: ListKind;
  problem?: Problem;
  onChange: (draft: ItemDraft) => void;
  onSubmit: () => void;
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
        onSubmit={onSubmit}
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
        <>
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
        </>
      ) : null}
      {draft.kind === "calculator" ? (
        <TextField
          label={t("list.amountField")}
          value={draft.amount}
          onChange={(amount) => set({ amount })}
          keyboard="decimal"
          error={errorFor("number")}
        />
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
        multiline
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
  const { t } = useLanguage();
  const router = useRouter();
  const deleteItem = useDeleteItem();
  const [draft, setDraft] = useState(() => draftOf(item, item.kind));
  const [startedOn] = useState(item.version);
  const [problem, setProblem] = useState<Problem>();
  const [menuOpen, setMenuOpen] = useState(false);

  function save() {
    const fields = draftFields(draft);
    if (typeof fields === "string") {
      setProblem(draftProblem(t, fields));
      return;
    }
    setProblem(undefined);
    const { kind, ...rest } = fields;
    updateItem.mutate(
      {
        listId: item.listId,
        itemId: item.id,
        changes: {
          ...rest,
          ...(listKind === "multi" ? { kind } : {}),
          version: startedOn,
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

  function remove() {
    Alert.alert(t("list.deleteItemTitle", { name: item.name }), undefined, [
      { text: t("list.cancel"), style: "cancel" },
      {
        text: t("list.deleteConfirm"),
        style: "destructive",
        onPress: () =>
          deleteItem.mutate(
            { listId: item.listId, itemId: item.id },
            {
              onSuccess: () => router.back(),
              onError: (error) => setProblem(saveProblem(t, error)),
            },
          ),
      },
    ]);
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
      <FormScreen>
        {changedElsewhere ? <Text variant="error">{t("list.itemChanged")}</Text> : null}
        <ItemFields
          listId={item.listId}
          tags={tags}
          draft={draft}
          listKind={listKind}
          problem={problem}
          onChange={setDraft}
          onSubmit={save}
        />
        <ItemAttachments listId={item.listId} itemId={item.id} />
        <Button label={t("list.save")} onPress={save} disabled={updateItem.isPending} />
        <SaveProblem problem={problem} />
        <Button
          label={t("list.deleteItem", { name: item.name })}
          kind="danger"
          onPress={remove}
          disabled={deleteItem.isPending}
        />
      </FormScreen>
      <ItemMenu
        item={item}
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onDeleted={() => router.back()}
      />
    </>
  );
}

function NewItemForm({
  listId,
  listKind,
  tags,
  name,
  tagId,
}: {
  listId: string;
  listKind: ListKind;
  tags: readonly Tag[];
  name?: string;
  tagId: string | null;
}) {
  const { t } = useLanguage();
  const router = useRouter();
  const createItem = useCreateItem();
  const newId = useNewId();
  const [draft, setDraft] = useState(() =>
    draftOf(undefined, listKind === "multi" ? "simple" : listKind, name, tagId),
  );
  const [another, setAnother] = useState(false);
  const [problem, setProblem] = useState<Problem>();
  const [added, setAdded] = useState<string>();

  function save() {
    const fields = draftFields(draft);
    if (typeof fields === "string") {
      setProblem(draftProblem(t, fields));
      return;
    }
    setProblem(undefined);
    const { url, ...rest } = fields;
    createItem.mutate(
      { listId, item: { id: newId(), ...rest, ...(url === null ? {} : { url }) } },
      {
        onSuccess: (item) => {
          if (!another) {
            router.back();
            return;
          }
          setAdded(t("editItem.added", { name: item.name }));
          setDraft(nextDraft(draft));
        },
        onError: (error) => setProblem(saveProblem(t, error)),
      },
    );
  }

  return (
    <FormScreen>
      <ItemFields
        listId={listId}
        tags={tags}
        draft={draft}
        listKind={listKind}
        problem={problem}
        onChange={(next) => {
          setAdded(undefined);
          setDraft(next);
        }}
        onSubmit={save}
      />
      <SwitchRow label={t("editItem.createAnother")} value={another} onChange={setAnother} />
      {added ? <Text variant="quiet">{added}</Text> : null}
      <Button label={t("editItem.create")} onPress={save} disabled={createItem.isPending} />
      <SaveProblem problem={problem} />
    </FormScreen>
  );
}
