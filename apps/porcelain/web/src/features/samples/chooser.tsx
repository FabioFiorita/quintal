import { useLooking } from "@porcelain/client";
import type { ProjectSamples, SamplesOfProject } from "@porcelain/contracts";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@quintal/ui/shadcn/input-group";
import { Spinner } from "@quintal/ui/shadcn/spinner";
import { useForm } from "@tanstack/react-form";
import type { ReactNode } from "react";
import { useDates } from "@/features/counts.ts";
import { Failure } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { ChevronRightIcon, RefreshCwIcon } from "@/ui/icons.ts";
import { Notice } from "@/ui/notice.tsx";
import { Row } from "@/ui/row.tsx";
import { type OpenFile, useSamplesPlace } from "./place.ts";
import { SampleCard } from "./sample-card.tsx";
import { YourComments } from "./your-comments.tsx";

export function Chooser({
  found,
  look,
  open,
}: {
  found: SamplesOfProject;
  look: ProjectSamples | undefined;
  open: Pick<OpenFile, "part" | "path"> | undefined;
}) {
  const { t } = useLanguage();
  const { projectId, area, openArea } = useSamplesPlace();
  const { headSha, folders, looks } = found;
  const looking = useLooking(projectId, area, found);
  const choose = (wanted: string) => {
    openArea(wanted);
    if (!looks.some((one) => one.area === wanted)) looking.look(wanted);
  };
  const earlier = looks.filter((one) => one !== look).map((one) => one.area);
  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto flex max-w-2xl flex-col gap-5 px-4 py-5">
          <AreaForm leads={!area} onChoose={choose} />
          {area ? (
            <section aria-label={area} className="flex flex-col gap-3">
              <h2 className="text-lg font-semibold text-pretty wrap-anywhere">{area}</h2>
              {looking.working ? (
                <p role="status" className="flex items-center gap-2 text-muted-foreground">
                  <Spinner role="presentation" aria-label={undefined} />
                  <span className="flex-1 text-pretty">{t("samples.working")}</span>
                </p>
              ) : looking.failed ? (
                <Notice
                  action={
                    <Button compact variant="default" onClick={() => looking.look(area)}>
                      {t("app.retry")}
                    </Button>
                  }
                >
                  {looking.error ? <Failure error={looking.error} /> : t("samples.failed")}
                </Notice>
              ) : look ? (
                <ReadAt look={look} moved={look.headSha !== headSha} again={looking.look} />
              ) : (
                <Button variant="default" onClick={() => looking.look(area)} className="self-start">
                  {t("samples.show")}
                </Button>
              )}
              {look ? <Samples look={look} open={open} /> : null}
            </section>
          ) : null}
          <Areas title={t("samples.next")} areas={look?.areas ?? []} onChoose={choose} />
          <Areas title={t("samples.earlier")} areas={earlier} onChoose={choose} />
          {area ? null : <Areas title={t("samples.folders")} areas={folders} onChoose={choose} />}
        </div>
      </div>
      <YourComments />
    </div>
  );
}

function AreaForm({ leads, onChoose }: { leads: boolean; onChoose: (area: string) => void }) {
  const { t } = useLanguage();
  const form = useForm({
    defaultValues: { area: "" },
    onSubmit: ({ value }) => {
      form.reset();
      onChoose(value.area.trim());
    },
  });
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <label htmlFor="area" className={leads ? "text-lg font-semibold" : "sr-only"}>
        {t("samples.what")}
      </label>
      <p id="area-body" className={leads ? "text-pretty text-muted-foreground" : "sr-only"}>
        {t("samples.body")}
      </p>
      <form.Field name="area">
        {(field) => (
          <InputGroup className="h-10 bg-raised">
            <InputGroupInput
              id="area"
              aria-describedby="area-body"
              autoComplete="off"
              maxLength={200}
              placeholder={t(leads ? "samples.what.example" : "samples.what")}
              value={field.state.value}
              onChange={(event) => field.handleChange(event.currentTarget.value)}
              className="h-full text-base"
            />
            <InputGroupAddon align="inline-end">
              <Button
                compact
                type="submit"
                variant="default"
                disabled={field.state.value.trim() === ""}
              >
                {t("samples.show")}
              </Button>
            </InputGroupAddon>
          </InputGroup>
        )}
      </form.Field>
    </form>
  );
}

function ReadAt({
  look: { area, headSha, lookedAt },
  moved,
  again,
}: {
  look: ProjectSamples;
  moved: boolean;
  again: (area: string) => void;
}) {
  const { t } = useLanguage();
  const dates = useDates();
  return (
    <div className="flex items-center gap-3 text-xs text-muted-foreground">
      <p className="flex-1 text-pretty">
        {t("samples.at", { sha: headSha.slice(0, 9), when: dates.day(lookedAt) })}
        {moved ? ` ${t("samples.moved")}` : null}
      </p>
      <Button compact variant="ghost" onClick={() => again(area)}>
        <RefreshCwIcon aria-hidden="true" />
        {t("samples.again")}
      </Button>
    </div>
  );
}

function Samples({
  look,
  open,
}: {
  look: ProjectSamples;
  open: Pick<OpenFile, "part" | "path"> | undefined;
}) {
  const { t } = useLanguage();
  if (look.samples.length === 0) {
    return <p className="text-pretty text-muted-foreground">{t("samples.empty")}</p>;
  }
  return (
    <ol className="flex flex-col gap-3">
      {look.samples.map((sample) => (
        <li key={`${sample.part} ${sample.path}`}>
          <SampleCard
            area={look.area}
            sample={sample}
            open={open?.part === sample.part ? open.path : undefined}
          />
        </li>
      ))}
    </ol>
  );
}

function Areas({
  title,
  areas,
  onChoose,
}: {
  title: string;
  areas: readonly string[];
  onChoose: (area: string) => void;
}): ReactNode {
  if (areas.length === 0) return null;
  return (
    <section aria-label={title}>
      <h2 className="px-3 pb-1 font-sans text-xs font-medium text-muted-foreground">{title}</h2>
      <ul>
        {areas.map((area) => (
          <li key={area}>
            <Row
              selected={false}
              onClick={() => onChoose(area)}
              className="items-center gap-2 py-2"
            >
              <span className="min-w-0 flex-1 text-pretty wrap-anywhere">{area}</span>
              <ChevronRightIcon
                aria-hidden="true"
                className="size-4 shrink-0 text-muted-foreground"
              />
            </Row>
          </li>
        ))}
      </ul>
    </section>
  );
}
