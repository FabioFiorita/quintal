import {
  addedByName,
  attachmentBadge,
  TastikApiError,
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
import { listTotal } from "@tastik/contracts";
import { getRouteApi, Link } from "@tanstack/react-router";
import { numbers } from "@tastik/i18n";
import { useState } from "react";
import { useLanguage } from "../../language.tsx";
import { MadeListNote } from "../onboarding/made-note.tsx";
import { loadFailure, saveFailure } from "../saving.ts";
import { Alert, AlertAction, AlertDescription } from "@quintal/ui/shadcn/alert";
import { Button } from "@quintal/ui/web";
import { buttonVariants } from "@quintal/ui/shadcn/button";
import { useMinWidth, workspaceWidths } from "../../ui/hooks/media-query.ts";
import { RollingNumber } from "../../ui/rolling-number.tsx";
import { WorkspacePage } from "../workspace/page.tsx";
import { AddItemForm } from "./add-item-form.tsx";
import { ItemEditor, type Editing } from "./item-editor.tsx";
import { ItemRow } from "./item-row.tsx";
import { KanbanBoard } from "./kanban-board.tsx";
import { ListActions } from "./list-actions.tsx";
import { ListView } from "./list-view.tsx";
import { ManualRows } from "./manual-rows.tsx";
import { SelectableRow, SelectionBar } from "./selection.tsx";

const route = getRouteApi("/_signedIn/_workspace/lists/$listId");

export function ListScreen() {
  const { listId } = route.useParams();
  return <ListCanvas key={listId} listId={listId} />;
}

function ListCanvas({ listId }: { listId: string }) {
  const { t, locale } = useLanguage();
  const offline = useIsOffline();
  const search = route.useSearch();
  const foundItem = search.item;
  const started = search.started === true;
  const navigate = route.useNavigate();
  const list = useList(listId);
  const lists = useLists();
  const active = useV4ActiveLists();
  const me = useSession().data?.account.id;
  const itemFailure = useItemChangeFailure(listId);
  const listFailure = useListChangeFailure(listId);
  const docked = useMinWidth(workspaceWidths.inspector);
  const number = numbers(locale);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [selection, setSelection] = useState<string[] | null>(null);
  const [filterId, setFilterId] = useState<string>();

  const detail = list.data;
  const gone = list.error instanceof TastikApiError && list.error.body.error === "list_not_found";

  if (gone) {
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

  if (detail === undefined) {
    return (
      <WorkspacePage title={<span className="sr-only">{t("list.loading")}</span>}>
        <div className="px-4 py-4">
          {list.isPending ? (
            <Alert role="status">
              <AlertDescription>
                {t(offline ? "offline.notSaved" : "list.loading")}
              </AlertDescription>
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

  const editingLimit = v4Editing(active.data, lists.data ?? [], detail);
  const total = listTotal(detail.items);
  const showTotal = detail.showTotal && detail.items.some((item) => item.kind === "calculator");
  const filter = detail.tags.some((tag) => tag.id === filterId) ? filterId : undefined;
  const pool = taggedWith(
    detail.kind === "kanban" ? detail.items : visibleItems(detail.items, detail.preferences),
    filter,
  );
  const sections = tagSections(pool, detail.tags);
  const grouped = sections.some((section) => section.tag !== null);
  const selected =
    selection === null ? null : selection.filter((id) => pool.some((item) => item.id === id));
  const shownEditing = editing ?? (foundItem === undefined ? null : { itemId: foundItem });
  const selectedId = shownEditing?.itemId;
  const edit = (itemId: string) => setEditing({ itemId });

  return (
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
      aside={
        docked ? (
          <ItemEditor
            list={detail}
            me={me}
            editing={shownEditing}
            docked
            onClose={() => {
              setEditing(null);
              if (foundItem !== undefined) void navigate({ search: {}, replace: true });
            }}
          />
        ) : null
      }
    >
      <section aria-label={detail.name} className="flex flex-1 flex-col pb-10">
        {listFailure ? (
          <p role="alert" className="px-4 pt-3 text-sm text-destructive">
            {t(saveFailure(listFailure))}
          </p>
        ) : null}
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
        ) : editingLimit && editingLimit !== "editing" ? (
          <p role="status" className="px-4 pt-3 pb-2 text-sm text-muted-foreground">
            {t(
              editingLimit === "inactive"
                ? "v4Free.inactive"
                : editingLimit === "full"
                  ? "v4Free.full"
                  : "v4Free.reduce",
            )}
          </p>
        ) : (
          <AddItemForm
            key={me}
            listId={detail.id}
            listKind={detail.kind}
            tagId={filter}
            onDetails={(name) => setEditing({ tagId: filter, name })}
          />
        )}
        {itemFailure ? (
          <p role="alert" className="px-4 pb-2 text-sm text-destructive">
            {t(saveFailure(itemFailure))}
          </p>
        ) : null}
        {pool.length === 0 ? (
          <p className="px-4 py-6 text-muted-foreground">
            {t(
              detail.items.length === 0
                ? "list.empty"
                : filter === undefined
                  ? "list.allHidden"
                  : "tags.noMatches",
            )}
          </p>
        ) : selected !== null ? (
          <ul className="grid content-start border-t">
            {pool.map((item) => (
              <SelectableRow
                key={item.id}
                item={item}
                selected={selected.includes(item.id)}
                onToggle={() =>
                  setSelection(
                    selected.includes(item.id)
                      ? selected.filter((id) => id !== item.id)
                      : [...selected, item.id],
                  )
                }
              />
            ))}
          </ul>
        ) : detail.kind === "kanban" ? (
          <div className="px-4 pt-2">
            <KanbanBoard
              listId={detail.id}
              items={pool}
              attachments={detail.attachments}
              onEdit={edit}
            />
          </div>
        ) : (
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
                  {detail.preferences.itemSort.by === "manual" ? (
                    <ManualRows
                      list={detail}
                      me={me}
                      items={section.items}
                      selectedId={selectedId}
                      onEdit={edit}
                    />
                  ) : (
                    <ul className="grid content-start">
                      {section.items.map((item) => (
                        <ItemRow
                          key={item.id}
                          item={item}
                          attachments={attachmentBadge(detail.attachments, item.id)}
                          addedBy={addedByName(detail, item, me)}
                          hideCheckbox={detail.hideCheckboxes}
                          selected={item.id === selectedId}
                          onEdit={() => edit(item.id)}
                        />
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            ))}
          </div>
        )}
        {showTotal ? (
          <p
            className={`mx-4 flex items-baseline justify-between pt-4 font-heading text-xl font-semibold ${pool.length === 0 ? "border-t" : ""}`}
          >
            <span>{t("try.total")}</span>
            <RollingNumber
              value={total}
              text={numbers(locale, "amount")(total)}
              className="text-primary"
            />
          </p>
        ) : null}
        {docked ? null : (
          <ItemEditor
            list={detail}
            me={me}
            editing={shownEditing}
            docked={false}
            onClose={() => {
              setEditing(null);
              if (foundItem !== undefined) void navigate({ search: {}, replace: true });
            }}
          />
        )}
      </section>
    </WorkspacePage>
  );
}
