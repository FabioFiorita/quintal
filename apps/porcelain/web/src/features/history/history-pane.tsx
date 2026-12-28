import { useAskHistory, useHistory, useIsAsking, useLog } from "@porcelain/client";
import { askHistorySchema, type AskHistory, type HistoryAnswer } from "@porcelain/contracts";
import { Input } from "@quintal/ui/shadcn/input";
import { useForm } from "@tanstack/react-form";
import { useDates } from "@/features/counts.ts";
import { Failure, Loaded } from "@/features/loaded.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { ChevronRightIcon } from "@/ui/icons.ts";
import { Notice } from "@/ui/notice.tsx";
import { Row } from "@/ui/row.tsx";
import { Segments } from "@/ui/segments.tsx";
import { Answer } from "./answer.tsx";

export function HistoryPane() {
  return (
    <div className="h-full overflow-y-auto overscroll-contain">
      <Ask />
      <Answers />
      <Commits />
    </div>
  );
}

function Ask() {
  const { t } = useLanguage();
  const { topicId, pick } = usePlace();
  const ask = useAskHistory(topicId);
  const asking = useIsAsking(topicId);
  const empty: AskHistory = { mode: "why", question: "" };
  const form = useForm({
    defaultValues: empty,
    validators: { onSubmit: askHistorySchema },
    onSubmit: ({ value, formApi }) =>
      ask.mutate(value, {
        onSuccess: ({ id }) => {
          formApi.reset();
          pick({ answer: id });
        },
      }),
  });
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
      className="flex flex-col gap-2.5 border-b px-4 py-4 wide:px-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{t("history.ask")}</h2>
        <form.Field name="mode">
          {(field) => (
            <Segments
              label={t("history.mode")}
              value={field.state.value}
              onChange={field.handleChange}
              options={[
                { value: "why", label: t("history.why") },
                { value: "how", label: t("history.how") },
              ]}
            />
          )}
        </form.Field>
      </div>
      <form.Field name="question">
        {(field) => (
          <div className="flex gap-2">
            <Input
              aria-label={t("history.question")}
              placeholder={t(
                form.state.values.mode === "how" ? "history.example.how" : "history.example.why",
              )}
              value={field.state.value}
              onChange={(event) => field.handleChange(event.currentTarget.value)}
              className="h-8 flex-1 bg-raised text-sm"
            />
            <Button
              type="submit"
              variant="default"
              disabled={field.state.value.trim().length < 3}
              loading={asking}
            >
              {t("history.askButton")}
            </Button>
          </div>
        )}
      </form.Field>
      {asking ? <p className="text-muted-foreground">{t("history.asking")}</p> : null}
      {ask.isError ? (
        <Notice>
          <Failure error={ask.error} />
        </Notice>
      ) : null}
    </form>
  );
}

function Answers() {
  const { topicId, place, pick } = usePlace();
  const { data: history } = useHistory(topicId);
  if (!history || history.length === 0) return null;
  return (
    <ul className="border-b px-1 py-2 wide:px-2">
      {history.map((answer: HistoryAnswer) => {
        const open = answer.id === place.answer;
        return (
          <li key={answer.id}>
            <Row
              selected={false}
              aria-expanded={open}
              onClick={() => pick(open ? {} : { answer: answer.id })}
              className="group items-center gap-2"
            >
              <ChevronRightIcon
                aria-hidden="true"
                className="size-4 shrink-0 text-muted-foreground transition-transform group-aria-expanded:rotate-90"
              />
              <span className={open ? "text-base font-semibold" : "text-base"}>
                {answer.question}
              </span>
            </Row>
            {open ? <Answer answer={answer} /> : null}
          </li>
        );
      })}
    </ul>
  );
}

function Commits() {
  const { t } = useLanguage();
  const { topicId, place, show } = usePlace();
  const dates = useDates();
  const log = useLog(topicId);
  return (
    <section aria-label={t("history.commits")} className="px-1 py-3 wide:px-2">
      <h2 className="px-3 pb-1.5 text-sm font-semibold">{t("history.commits")}</h2>
      <Loaded query={log}>
        {({ pages }) => (
          <>
            {pages
              .flatMap(({ commits }) => commits)
              .map(({ sha, subject, author, authoredAt }) => (
                <Row
                  key={sha}
                  selected={place.commit !== undefined && sha.startsWith(place.commit)}
                  onClick={() => show({ commit: sha })}
                  className="flex-col py-2"
                >
                  <span className="w-full truncate font-medium">{subject}</span>
                  <span className="flex w-full gap-3 text-xs text-muted-foreground">
                    <span className="font-mono">{sha.slice(0, 9)}</span>
                    <span className="truncate">{author}</span>
                    <span className="shrink-0">{dates.day(authoredAt)}</span>
                  </span>
                </Row>
              ))}
            {log.hasNextPage ? (
              <div className="px-3 pt-2">
                <Button
                  compact
                  loading={log.isFetchingNextPage}
                  onClick={() => void log.fetchNextPage()}
                >
                  {t("history.more")}
                </Button>
              </div>
            ) : null}
          </>
        )}
      </Loaded>
    </section>
  );
}
