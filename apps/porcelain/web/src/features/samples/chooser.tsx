import {
  foldersBySize,
  noSamplesWords,
  type ShownAreas,
  type SizedFolder,
  useLooking,
} from "@porcelain/client";
import type { ProjectSamples, SamplesOfProject } from "@porcelain/contracts";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@quintal/ui/shadcn/input-group";
import { Spinner } from "@quintal/ui/shadcn/spinner";
import { useForm } from "@tanstack/react-form";
import { Fragment, type ReactNode } from "react";
import { useCounts, useDates } from "@/features/counts.ts";
import { Failure } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { ChevronRightIcon } from "@/ui/icons.ts";
import { Meter } from "@/ui/meter.tsx";
import { Notice } from "@/ui/notice.tsx";
import { Tile, Tiles } from "@/ui/tile.tsx";
import { type OpenFile, useSamplesPlace } from "./place.ts";
import { ReadAt } from "./read-at.tsx";
import { SampleCard, SampleFlow } from "./sample-card.tsx";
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
  const { headSha } = found;
  const looking = useLooking(projectId, area, found, openArea);
  const { choose, earlier } = looking;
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
                  {looking.error ? <Failure error={looking.error} /> : noSamplesWords(t, looking)}
                </Notice>
              ) : look ? (
                <ReadAt
                  look={look}
                  moved={look.headSha !== headSha ? t("samples.moved") : undefined}
                  again={() => looking.look(area)}
                />
              ) : (
                <Button variant="default" onClick={() => looking.look(area)} className="self-start">
                  {t("samples.show")}
                </Button>
              )}
              {look ? <Samples look={look} open={open} /> : null}
            </section>
          ) : null}
          <Next areas={look?.areas ?? []} onChoose={choose} />
          <Earlier areas={earlier} onChoose={choose} />
          {area ? null : <Folders areas={foldersBySize(found)} onChoose={choose} />}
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

function Samples({
  look,
  open,
}: {
  look: ProjectSamples;
  open: Pick<OpenFile, "part" | "path"> | undefined;
}) {
  const { t } = useLanguage();
  const { openFile } = useSamplesPlace();
  if (look.samples.length === 0) {
    return <p className="text-pretty text-muted-foreground">{t("samples.empty")}</p>;
  }
  return (
    <SampleFlow
      samples={look.samples}
      cardOf={(sample) => (
        <SampleCard
          sample={sample}
          open={open?.part === sample.part ? open.path : undefined}
          onOpen={(path) => openFile({ area: look.area, part: sample.part, path })}
        />
      )}
    />
  );
}

function Part({ title, parts, children }: { title: string; parts: number; children: ReactNode }) {
  if (parts === 0) return null;
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h2 className="font-sans text-xs font-medium text-muted-foreground">{title}</h2>
      {children}
    </section>
  );
}

function Next({ areas, onChoose }: ShownAreas<string>) {
  const { t } = useLanguage();
  return (
    <Part title={t("samples.next")} parts={areas.length}>
      <ul className="flex flex-wrap gap-2">
        {areas.map((area) => (
          <li key={area}>
            <Button wraps onClick={() => onChoose(area)}>
              {area}
            </Button>
          </li>
        ))}
      </ul>
    </Part>
  );
}

function Earlier({ areas, onChoose }: ShownAreas<ProjectSamples>) {
  const { t } = useLanguage();
  const dates = useDates();
  return (
    <Part title={t("samples.earlier")} parts={areas.length}>
      <Tiles>
        {areas.map(({ area, samples, lookedAt }) => (
          <Tile key={area} onClick={() => onChoose(area)}>
            <span className="font-medium text-pretty wrap-anywhere">{area}</span>
            <span className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
              {samples.map(({ part, path }, index) => (
                <Fragment key={`${part} ${path}`}>
                  {index > 0 ? <ChevronRightIcon aria-hidden="true" className="size-3" /> : null}
                  <span className="rounded-md bg-pick px-1.5 py-0.5">{part}</span>
                </Fragment>
              ))}
            </span>
            <span className="text-xs text-muted-foreground">{dates.day(lookedAt)}</span>
          </Tile>
        ))}
      </Tiles>
    </Part>
  );
}

function Folders({ areas, onChoose }: ShownAreas<SizedFolder>) {
  const { t } = useLanguage();
  const counts = useCounts();
  return (
    <Part title={t("samples.folders")} parts={areas.length}>
      <Tiles>
        {areas.map(({ path, name, inside, files, largest }) => (
          <Tile key={path} title={path} onClick={() => onChoose(path)}>
            <span className="flex flex-col">
              <span className="truncate font-medium">{name}</span>
              <span className="truncate text-xs text-muted-foreground">{inside}</span>
            </span>
            {files === undefined ? null : (
              <span className="flex flex-col gap-1.5 text-xs text-muted-foreground tabular-nums">
                {counts.files(files)}
                <span aria-hidden="true" className="overflow-hidden rounded-full">
                  <Meter size value={files} most={largest} label={counts.files(files)} />
                </span>
              </span>
            )}
          </Tile>
        ))}
      </Tiles>
    </Part>
  );
}
