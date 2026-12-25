import {
  addedByName,
  attachmentBadge,
  isListGone,
  taggedWith,
  tagSections,
  visibleItems,
  useIsOffline,
  useItemChangeFailure,
  useList,
  useLists,
  useV4ActiveLists,
  v4Editing,
  useSession,
  useListChangeFailure,
} from "@tastik/client";
import { type Item, type ListDetail } from "@tastik/contracts";
import { getRouteApi, Link } from "@tanstack/react-router";
import { numbers } from "@tastik/i18n";
import { useState } from "react";
import { useLanguage } from "../../language.tsx";
import { MadeListNote } from "../onboarding/made-note.tsx";
import { loadFailure, saveFailure } from "../saving.ts";
import { Alert, AlertAction, AlertDescription } from "@quintal/ui/shadcn/alert";
import { Button } from "@quintal/ui/web";
import { buttonVariants } from "@quintal/ui/shadcn/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@quintal/ui/shadcn/empty";
import { useMinWidth, workspaceWidths } from "../../ui/hooks/media-query.ts";
import { TallyPicture } from "../../ui/tally.tsx";
import { ListTotal } from "./list-total.tsx";
import { OrganizeProvider } from "../organize/organize.tsx";
import { WorkspacePage } from "../workspace/page.tsx";
import { AddItemForm } from "./add-item-form.tsx";
import { ItemEditor, type Editing } from "./item-editor.tsx";
import { useDiscardChanges } from "../../ui/discard-changes.tsx";
import { ItemRow } from "./item-row.tsx";
import { KanbanBoard } from "./kanban-board.tsx";
import { ListActions } from "./list-actions.tsx";
import { ListView } from "./list-view.tsx";
import { ManualRows } from "./manual-rows.tsx";
import { SelectableRow, SelectionBar } from "./selection.tsx";
import { UndoProvider } from "./undo.tsx";

const route = getRouteApi("/_signedIn/_workspace/lists/$listId");

export function ListScreen() {
  const { listId } = route.useParams();
  return <ListCanvas key={listId} listId={listId} />;
}

function useEditing(foundItem: string | undefined) {
  const navigate = route.useNavigate();
  const [found, setFound] = useState<string>();
  const [editing, setEditing] = useState<Editing | null>(null);
  if (found !== foundItem) {
    setFound(foundItem);
    if (foundItem !== undefined) setEditing({ itemId: foundItem });
    else if (editing?.itemId === found) setEditing(null);
  }
  return {
    editing,
    setEditing: (next: Editing | null) => {
      setEditing(next);
      if (foundItem === undefined) return;
      void navigate({ search: {}, replace: true, ignoreBlocker: true });
    },
  };
}

function ListCanvas({ listId }: { listId: string }) {
  const { t, locale } = useLanguage();
  const search = route.useSearch();
  const started = search.started === true;
  const list = useList(listId);
  const me = useSession().data?.account.id;
  const itemFailure = useItemChangeFailure(listId);
  const listFailure = useListChangeFailure(listId);
  const docked = useMinWidth(workspaceWidths.inspector);
  const number = numbers(locale);
  const [selection, setSelection] = useState<string[] | null>(null);
  const [filterId, setFilterId] = useState<string>();
  const discard = useDiscardChanges();
  const { editing, setEditing } = useEditing(search.item);

  const detail = list.data;

  if (isListGone(list.error)) return <MissingList />;
  if (detail === undefined) return <UnloadedList list={list} />;

  const showTotal = detail.showTotal && detail.items.some((item) => item.kind === "calculator");
  const filter = detail.tags.some((tag) => tag.id === filterId) ? filterId : undefined;
  const pool = taggedWith(
    detail.kind === "kanban" ? detail.items : visibleItems(detail.items, detail.preferences),
    filter,
  );
  const selected =
    selection === null ? null : selection.filter((id) => pool.some((item) => item.id === id));
  const selectedId = editing?.itemId;
  const edit = (itemId: string) => {
    if (itemId !== selectedId) discard.ask(() => setEditing({ itemId }));
  };
  const editor = (
    <ItemEditor
      list={detail}
      me={me}
      editing={editing}
      docked={docked}
      discard={discard}
      onClose={() => setEditing(null)}
    />
  );

  return (
    <OrganizeProvider list={detail}>
      <UndoProvider listId={detail.id}>
        <WorkspacePage
          title={
            <h1 className="truncate font-heading text-lg font-semibold" title={detail.name}>
              {detail.name}
            </h1>
          }
          detail={
            detail.itemCount === 0 ? undefined : (
              <span aria-live="polite">
                {t("try.progress", {
                  done: number(detail.doneCount),
                  total: number(detail.itemCount),
                })}
              </span>
            )
          }
          actions={
            <>
              {detail.items.length === 0 ? null : (
                <ListView list={detail} filter={filter} onFilterChange={setFilterId} />
              )}
              <ListActions list={detail} onSelect={() => setSelection([])} />
            </>
          }
          aside={docked ? editor : null}
        >
          <section aria-label={detail.name} className="flex flex-1 flex-col pb-10">
            <FailureNote failure={listFailure} className="pt-3" />
            {started ? <MadeListNote /> : null}
            {selected !== null ? (
              <div className="px-4 pt-3 pb-3">
                <SelectionBar
                  list={detail}
                  pool={pool}
                  selected={selected}
                  onSelectedChange={setSelection}
                  onFinish={() => setSelection(null)}
                />
              </div>
            ) : (
              <AddItems
                list={detail}
                me={me}
                tagId={filter}
                onDetails={(name, onOpened) =>
                  discard.ask(() => {
                    setEditing({ tagId: filter, name });
                    onOpened();
                  })
                }
              />
            )}
            <FailureNote failure={itemFailure} className="pb-2" />
            <ListItems
              list={detail}
              me={me}
              items={pool}
              filtered={filter !== undefined}
              selected={selected}
              onSelectedChange={setSelection}
              selectedId={selectedId}
              onEdit={edit}
            />
            {showTotal ? (
              <ListTotal
                items={detail.items}
                locale={locale}
                className={pool.length === 0 ? "mx-4 border-t pt-4" : "mx-4 pt-4"}
              />
            ) : null}
            {docked ? null : editor}
            {discard.question}
          </section>
        </WorkspacePage>
      </UndoProvider>
    </OrganizeProvider>
  );
}

function MissingList() {
  const { t } = useLanguage();
  return (
    <WorkspacePage title={t("error.notFound")}>
      <div className="px-4 py-6">
        <Link to="/" className={buttonVariants({ size: "lg", className: "w-fit" })}>
          {t("app.backToLists")}
        </Link>
      </div>
    </WorkspacePage>
  );
}

function UnloadedList({ list }: { list: ReturnType<typeof useList> }) {
  const { t } = useLanguage();
  const offline = useIsOffline();
  return (
    <WorkspacePage title={<span className="sr-only">{t("list.loading")}</span>}>
      <div className="px-4 py-4">
        {list.isPending ? (
          <Alert role="status">
            <AlertDescription>{t(offline ? "offline.notSaved" : "list.loading")}</AlertDescription>
          </Alert>
        ) : (
          <Alert variant="destructive">
            <AlertDescription>{t(loadFailure(list.error, "list.loadFailure"))}</AlertDescription>
            <AlertAction>
              <Button size="sm" type="button" onClick={() => void list.refetch()}>
                {t("app.retry")}
              </Button>
            </AlertAction>
          </Alert>
        )}
      </div>
    </WorkspacePage>
  );
}

const limitNotes = {
  inactive: "v4Free.inactive",
  full: "v4Free.full",
  reduce: "v4Free.reduce",
} as const;

function AddItems({
  list,
  me,
  tagId,
  onDetails,
}: {
  list: ListDetail;
  me: string | undefined;
  tagId: string | undefined;
  onDetails: (name: string, onOpened: () => void) => void;
}) {
  const { t } = useLanguage();
  const lists = useLists().data ?? [];
  const limit = v4Editing(useV4ActiveLists().data, lists, list);
  if (limit && limit !== "editing") {
    return (
      <p role="status" className="px-4 pt-3 pb-2 text-sm text-muted-foreground">
        {t(limitNotes[limit])}
      </p>
    );
  }
  return (
    <AddItemForm
      key={me}
      listId={list.id}
      listKind={list.kind}
      tagId={tagId}
      onDetails={onDetails}
    />
  );
}

function TaggedItems({
  list,
  me,
  items,
  selectedId,
  onEdit,
}: {
  list: ListDetail;
  me: string | undefined;
  items: readonly Item[];
  selectedId: string | undefined;
  onEdit: (itemId: string) => void;
}) {
  const { t } = useLanguage();
  const sections = tagSections(items, list.tags);
  const grouped = sections.some((section) => section.tag !== null);
  return (
    <div className="grid content-start gap-3 pt-1">
      {sections.map((section) => (
        <section
          key={section.tag?.id ?? "untagged"}
          aria-label={grouped ? (section.tag?.name ?? t("tags.none")) : undefined}
          className="grid"
        >
          {grouped ? (
            <h2 className="px-4 pt-2 pb-1.5 text-xs font-medium text-muted-foreground">
              {section.tag?.name ?? t("tags.none")}
            </h2>
          ) : null}
          <div className="border-t">
            {list.preferences.itemSort.by === "manual" ? (
              <ManualRows
                list={list}
                me={me}
                items={section.items}
                selectedId={selectedId}
                onEdit={onEdit}
              />
            ) : (
              <ul className="grid content-start">
                {section.items.map((item) => (
                  <ItemRow
                    key={item.id}
                    item={item}
                    attachments={attachmentBadge(list.attachments, item.id)}
                    addedBy={addedByName(list, item, me)}
                    hideCheckbox={list.hideCheckboxes}
                    selected={item.id === selectedId}
                    onEdit={() => onEdit(item.id)}
                  />
                ))}
              </ul>
            )}
          </div>
        </section>
      ))}
    </div>
  );
}

function ListItems({
  list,
  me,
  items,
  filtered,
  selected,
  onSelectedChange,
  selectedId,
  onEdit,
}: {
  list: ListDetail;
  me: string | undefined;
  items: readonly Item[];
  filtered: boolean;
  selected: readonly string[] | null;
  onSelectedChange: (selected: string[]) => void;
  selectedId: string | undefined;
  onEdit: (itemId: string) => void;
}) {
  const { t } = useLanguage();
  if (items.length === 0) {
    const untouched = list.items.length === 0;
    if (filtered && !untouched) {
      return <p className="px-4 py-6 text-muted-foreground">{t("tags.noMatches")}</p>;
    }
    return (
      <Empty className="min-h-72 flex-none">
        <TallyPicture />
        <EmptyHeader>
          <EmptyTitle>{t(untouched ? "list.empty" : "list.allHidden")}</EmptyTitle>
          <EmptyDescription>
            {t(untouched ? "list.emptyHint" : "list.allHiddenHint")}
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }
  if (selected !== null) {
    return (
      <ul className="grid content-start border-t">
        {items.map((item) => (
          <SelectableRow
            key={item.id}
            item={item}
            selected={selected.includes(item.id)}
            onToggle={() =>
              onSelectedChange(
                selected.includes(item.id)
                  ? selected.filter((id) => id !== item.id)
                  : [...selected, item.id],
              )
            }
          />
        ))}
      </ul>
    );
  }
  if (list.kind === "kanban") {
    return (
      <div className="px-4 pt-2">
        <KanbanBoard
          listId={list.id}
          items={items}
          tags={filtered ? [] : list.tags}
          attachments={list.attachments}
          onEdit={onEdit}
        />
      </div>
    );
  }
  return <TaggedItems list={list} me={me} items={items} selectedId={selectedId} onEdit={onEdit} />;
}

function FailureNote({ failure, className }: { failure: unknown; className: string }) {
  const { t } = useLanguage();
  return failure ? (
    <p role="alert" className={`px-4 text-sm text-destructive ${className}`}>
      {t(saveFailure(failure))}
    </p>
  ) : null;
}
