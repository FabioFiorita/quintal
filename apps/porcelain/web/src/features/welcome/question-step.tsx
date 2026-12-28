import { useFirstLook, useMachine, useProjects } from "@porcelain/client";
import { askHistorySchema, type AskHistory, type Project } from "@porcelain/contracts";
import type { TranslationKey } from "@porcelain/i18n";
import { Textarea } from "@quintal/ui/shadcn/textarea";
import { useForm } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import { Failure, Loaded } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { focus } from "@/ui/focus.ts";
import { Notice } from "@/ui/notice.tsx";
import { StepCard } from "./step-card.tsx";

const ideas: readonly { mode: AskHistory["mode"]; key: TranslationKey }[] = [
  { mode: "how", key: "welcome.idea.how" },
  { mode: "why", key: "welcome.idea.why" },
  { mode: "how", key: "welcome.idea.tests" },
];

export function QuestionStep({ projectId }: { projectId: string | undefined }) {
  const projects = useProjects();
  return (
    <Loaded query={projects}>
      {(all) => {
        const project = all.find(({ id }) => id === projectId) ?? all[0];
        return project ? <Question project={project} /> : null;
      }}
    </Loaded>
  );
}

function Question({ project }: { project: Project }) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const look = useFirstLook(project.id);
  const asking = look.isPending && look.variables.question !== undefined;
  const empty: AskHistory = { mode: "how", question: "" };
  const open = (question?: AskHistory) =>
    look.mutate(
      { title: t("welcome.firstLook", { project: project.name }), question },
      {
        onSuccess: ({ topic, answer }) =>
          void navigate({
            to: "/topics/$topicId/$view",
            params: { topicId: topic.id, view: "history" },
            search: { answer: answer?.id },
          }),
      },
    );
  const form = useForm({
    defaultValues: empty,
    validators: { onSubmit: askHistorySchema },
    onSubmit: ({ value }) => open(value),
  });
  return (
    <StepCard
      title={t("welcome.question")}
      body={t("welcome.question.body", { project: project.name })}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
        className="flex flex-col gap-4"
      >
        <form.Field name="question">
          {(field) => (
            <>
              <Textarea
                ref={focus}
                aria-label={t("history.question")}
                placeholder={t("history.example.how")}
                disabled={asking}
                value={field.state.value}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" || event.shiftKey) return;
                  event.preventDefault();
                  void form.handleSubmit();
                }}
                className="min-h-20 rounded-lg bg-raised text-base"
              />
              <ul aria-label={t("welcome.ideas")} className="flex flex-wrap gap-1.5">
                {ideas.map(({ mode, key }) => (
                  <li key={key}>
                    <button
                      type="button"
                      disabled={asking}
                      onClick={() => {
                        form.setFieldValue("mode", mode);
                        field.handleChange(t(key));
                      }}
                      className="rounded-full border border-edge bg-raised px-3 py-1.5 text-left text-sm transition-colors enabled:hover:bg-sunk disabled:opacity-60"
                    >
                      {t(key)}
                    </button>
                  </li>
                ))}
              </ul>
              <Reader asking={asking} />
              {look.isError ? (
                <Notice>
                  <Failure error={look.error} />
                </Notice>
              ) : null}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Button
                  variant="ghost"
                  loading={look.isPending && !asking}
                  disabled={asking}
                  onClick={() => open()}
                  className="-ml-2.5 text-muted-foreground"
                >
                  {t("welcome.openWithout", { project: project.name })}
                </Button>
                <Button
                  type="submit"
                  variant="default"
                  disabled={field.state.value.trim().length < 3}
                  loading={asking}
                >
                  {t("history.askButton")}
                </Button>
              </div>
            </>
          )}
        </form.Field>
      </form>
    </StepCard>
  );
}

function Reader({ asking }: { asking: boolean }) {
  const { t } = useLanguage();
  const { data } = useMachine();
  if (asking) {
    return (
      <p role="status" className="text-muted-foreground">
        {t("history.asking")}
      </p>
    );
  }
  if (!data) return null;
  const { name: machine, tools } = data;
  const agent = tools.claude.signedIn ? "Claude Code" : tools.codex.signedIn ? "Codex" : undefined;
  if (!agent) return <Notice>{t("welcome.noAgent", { machine })}</Notice>;
  return <p className="text-muted-foreground">{t("welcome.answers", { agent, machine })}</p>;
}
