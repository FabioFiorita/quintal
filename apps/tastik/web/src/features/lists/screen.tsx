import { useLists } from "@tastik/client";
import { numbers } from "@tastik/i18n";
import { useLanguage } from "../../language.tsx";
import { loadFailure } from "../saving.ts";
import { Button } from "../../ui/button.tsx";
import { ListLink } from "../../ui/link-row.tsx";
import { Notice } from "../../ui/notice.tsx";
import { AppPage } from "../../app-page.tsx";
import { CreateListForm } from "./create-list-form.tsx";

export function ListsScreen() {
  const { t, locale } = useLanguage();
  const lists = useLists();
  const number = numbers(locale);

  return (
    <AppPage title={t("lists.title")}>
      <section aria-labelledby="your-lists" className="grid gap-2">
        <h2 id="your-lists" hidden>
          {t("lists.title")}
        </h2>
        {lists.isPending ? (
          <Notice tone="status">
            <p>{t("lists.loading")}</p>
          </Notice>
        ) : lists.data === undefined ? (
          <Notice tone="alert">
            <p>{t(loadFailure(lists.error, "lists.loadFailure"))}</p>
            <Button tone="solid" type="button" onClick={() => void lists.refetch()}>
              {t("app.retry")}
            </Button>
          </Notice>
        ) : lists.data.length === 0 ? (
          <Notice tone="status">
            <p>{t("lists.empty")}</p>
          </Notice>
        ) : (
          <ul className="grid gap-2">
            {lists.data.map((list) => (
              <li key={list.id} className="animate-arrive">
                <ListLink
                  listId={list.id}
                  name={list.name}
                  detail={`${t(`try.kind.${list.kind}`)} · ${t("try.progress", {
                    done: number(list.doneCount),
                    total: number(list.itemCount),
                  })}`}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
      <CreateListForm />
    </AppPage>
  );
}
