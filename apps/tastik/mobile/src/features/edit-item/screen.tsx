import {
  TastikApiError,
  useAttachFiles,
  useCreateItem,
  useEditConflict,
  useList,
  useNewId,
  useUpdateItem,
} from "@tastik/client";
import { itemKinds, stages, type Item, type ListKind, type Tag } from "@tastik/contracts";
import type { Translate } from "@tastik/i18n";
import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import {
  ActionScreen,
  Choice,
  ErrorState,
  IconButton,
  Loading,
  MainAction,
  SwitchRow,
  Text,
  TextField,
  useLanguage,
} from "../../ui/index.ts";
import { ItemMenu } from "../list/item-menu.tsx";
import type { PickedFile } from "../../integrations/files/files.ts";
import { ItemAttachments, NewItemFiles } from "./attachments.tsx";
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

export function NewItemScreen({
  listId,
  name,
  amount,
  tagId,
}: {
  listId: string;
  name?: string;
  amount?: string;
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
      amount={amount}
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
  const [draft, setDraft] = useState(() => draftOf(item, item.kind, "", null, locale));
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
          count: original.kind === "stepper" && count === original.count ? undefined : count,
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

function NewItemForm({
  listId,
  listKind,
  tags,
  name,
  amount,
  tagId,
}: {
  listId: string;
  listKind: ListKind;
  tags: readonly Tag[];
  name?: string;
  amount?: string;
  tagId: string | null;
}) {
  const { t } = useLanguage();
  const router = useRouter();
  const createItem = useCreateItem();
  const files = useAttachFiles(listId);
  const newId = useNewId();
  const [itemId, setItemId] = useState(newId);
  const [draft, setDraft] = useState(() =>
    amount !== undefined && (listKind === "multi" || listKind === "calculator")
      ? { ...draftOf(undefined, "calculator", name, tagId), amount }
      : draftOf(undefined, listKind === "multi" ? "simple" : listKind, name, tagId),
  );
  const [pending, setPending] = useState<readonly PickedFile[]>([]);
  const [another, setAnother] = useState(false);
  const [problem, setProblem] = useState<Problem>();
  const [failedSaves, setFailedSaves] = useState(0);
  const [added, setAdded] = useState<string>();
  const saving = createItem.isPending || files.adding.length > 0;

  function refuse(found: Problem) {
    setProblem(found);
    setFailedSaves(failedSaves + 1);
  }

  async function attachPending(created: string) {
    const attaching = pending;
    setPending([]);
    const failed = await files.attach(created, attaching);
    setPending(failed);
    return failed.length === 0;
  }

  function save() {
    const fields = draftFields(draft);
    if (typeof fields === "string") {
      refuse(draftProblem(t, fields));
      return;
    }
    setProblem(undefined);
    const { url, ...rest } = fields;
    createItem.mutate(
      { listId, item: { id: itemId, ...rest, ...(url === null ? {} : { url }) } },
      {
        onSuccess: async (item) => {
          if (!(await attachPending(item.id))) return;
          if (!another) {
            router.back();
            return;
          }
          setAdded(t("editItem.added", { name: item.name }));
          setDraft(nextDraft(draft));
          setItemId(newId());
        },
        onError: (error) => setProblem(saveProblem(t, error)),
      },
    );
  }

  return (
    <ActionScreen failedSaves={failedSaves}>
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
      />
      <NewItemFiles
        pending={pending}
        onChange={setPending}
        adding={files.adding}
        problems={files.problems}
      />
      <SwitchRow label={t("editItem.createAnother")} value={another} onChange={setAnother} />
      {added ? <Text variant="quiet">{added}</Text> : null}
      <MainAction
        label={t("try.add")}
        accessibilityLabel={t("editItem.create")}
        onPress={save}
        loading={saving}
        problem={saveMessage(problem)}
      />
    </ActionScreen>
  );
}
