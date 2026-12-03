import {
  TastikApiError,
  listTotal,
  useItemChangeFailure,
  useList,
  useListChangeFailure,
} from "@tastik/client";
import { getRouteApi, Link } from "@tanstack/react-router";
import { numbers } from "@tastik/i18n";
import { useLanguage } from "../../language.tsx";
import { loadFailure, saveFailure } from "../saving.ts";
import { Button } from "../../ui/button.tsx";
import { Notice } from "../../ui/notice.tsx";
import { AppPage } from "../../app-page.tsx";
import { RollingNumber } from "../../ui/rolling-number.tsx";
import { AddItemForm } from "./add-item-form.tsx";
import { ItemRow } from "./item-row.tsx";
import { KanbanBoard } from "./kanban-board.tsx";
import { ListTitle } from "./list-title.tsx";

const route = getRouteApi("/_signedIn/lists/$listId");

export function ListScreen() {
  const { t, locale } = useLanguage();
  const { listId } = route.useParams();
  const list = useList(listId);
  const itemFailure = useItemChangeFailure(listId);
  const listFailure = useListChangeFailure(listId);
  const number = numbers(locale);
  const back = (
    <Link
      to="/"
      className="-ml-3 inline-flex min-h-11 w-fit items-center rounded-[10px] px-3 font-medium text-text-quiet hover:bg-control-hover hover:text-text"
    >
      ← {t("list.back")}
    </Link>
  );

  const detail = list.data;
  const gone = list.error instanceof TastikApiError && list.error.body.error === "list_not_found";

  if (detail === undefined || gone) {
    return (
      <AppPage title={back}>
        {list.isPending ? (
          <Notice tone="status">
            <p>{t("list.loading")}</p>
          </Notice>
        ) : (
          <Notice tone="alert">
            <p>{t(loadFailure(list.error, "list.loadFailure"))}</p>
            <Button tone="solid" type="button" onClick={() => void list.refetch()}>
              {t("app.retry")}
            </Button>
          </Notice>
        )}
      </AppPage>
    );
  }

  const total = listTotal(detail.items);
  const showTotal = detail.showTotal && detail.items.some((item) => item.kind === "calculator");

  return (
    <AppPage
      wide={detail.kind === "kanban"}
      title={
        <div className="grid gap-1">
          {back}
          <ListTitle list={detail} />
          {listFailure ? (
            <p role="alert" className="text-[15px] text-accent">
              {t(saveFailure(listFailure))}
            </p>
          ) : null}
        </div>
      }
    >
      <section
        aria-label={detail.name}
        className="flex flex-col gap-2 rounded-card bg-card p-5 ring-1 ring-hairline"
      >
        <p className="text-[15px] text-text-quiet" aria-live="polite">
          {t(`try.kind.${detail.kind}`)} ·{" "}
          {t("try.progress", { done: number(detail.doneCount), total: number(detail.itemCount) })}
        </p>
        {detail.items.length === 0 ? (
          <p className="py-4 text-text-quiet">{t("list.empty")}</p>
        ) : detail.kind === "kanban" ? (
          <KanbanBoard listId={detail.id} items={detail.items} />
        ) : (
          <ul className="grid content-start">
            {detail.items.map((item) => (
              <ItemRow key={item.id} item={item} />
            ))}
          </ul>
        )}
        {showTotal ? (
          <p className="flex items-baseline justify-between pt-1 text-[22px] font-bold">
            <span>{t("try.total")}</span>
            <RollingNumber value={total} text={number(total)} className="text-accent" />
          </p>
        ) : null}
        <AddItemForm listId={detail.id} listKind={detail.kind} />
        {itemFailure ? (
          <p role="alert" className="text-[15px] text-accent">
            {t(saveFailure(itemFailure))}
          </p>
        ) : null}
      </section>
    </AppPage>
  );
}
