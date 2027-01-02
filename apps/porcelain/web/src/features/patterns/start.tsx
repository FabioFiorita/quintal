import { areaName, foldersBySize, usePlaces } from "@porcelain/client";
import type { PatternsOfProject, Places } from "@porcelain/contracts";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@quintal/ui/shadcn/input-group";
import { Spinner } from "@quintal/ui/shadcn/spinner";
import { useForm } from "@tanstack/react-form";
import type { ReactNode } from "react";
import { useCounts, useDates } from "@/features/counts.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { Meter } from "@/ui/meter.tsx";
import { Tile, Tiles } from "@/ui/tile.tsx";
import { Finding } from "./finding.tsx";
import { usePatternsPlace } from "./place.ts";

export function Start({ found }: { found: PatternsOfProject }) {
  const { readings, places } = found;
  return (
    <div className="h-full overflow-y-auto overscroll-contain">
      <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-5">
        <AreaForm />
        <ReadingNow found={found} />
        {readings.length > 0 ? <Earlier found={found} /> : null}
        <ToLook found={found} />
        {places ? null : <Folders found={found} />}
      </div>
    </div>
  );
}

function AreaForm() {
  const { t } = useLanguage();
  const { openArea } = usePatternsPlace();
  const form = useForm({
    defaultValues: { area: "" },
    onSubmit: ({ value }) => openArea(value.area.trim()),
  });
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <label htmlFor="area" className="text-lg font-semibold">
        {t("patterns.what")}
      </label>
      <p id="area-body" className="text-pretty text-muted-foreground">
        {t("patterns.body")}
      </p>
      <form.Field name="area">
        {(field) => (
          <InputGroup className="h-10 bg-raised">
            <InputGroupInput
              id="area"
              aria-describedby="area-body"
              autoComplete="off"
              maxLength={200}
              placeholder={t("patterns.what.example")}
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
                {t("patterns.open")}
              </Button>
            </InputGroupAddon>
          </InputGroup>
        )}
      </form.Field>
    </form>
  );
}

function Part({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <div className="flex min-h-7 items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-muted-foreground">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function ReadingNow({ found }: { found: PatternsOfProject }) {
  const { t } = useLanguage();
  const { openArea } = usePatternsPlace();
  const areas = found.working.filter((area) => area !== null);
  if (areas.length === 0) return null;
  return (
    <Part title={t("patterns.reading")}>
      <Tiles>
        {areas.map((area) => (
          <Tile key={area} onClick={() => openArea(area)}>
            <span className="flex items-center gap-2">
              <Spinner role="presentation" aria-label={undefined} />
              <span className="font-medium wrap-anywhere">{areaName(found, area)}</span>
            </span>
          </Tile>
        ))}
      </Tiles>
    </Part>
  );
}

function Earlier({ found }: { found: PatternsOfProject }) {
  const { t } = useLanguage();
  const dates = useDates();
  const { openArea } = usePatternsPlace();
  return (
    <Part title={t("patterns.earlier")}>
      <Tiles>
        {found.readings.map(({ area, patterns, readAt }) => (
          <Tile key={area} title={area} onClick={() => openArea(area)}>
            <span className="font-medium text-pretty wrap-anywhere">{areaName(found, area)}</span>
            <span className="line-clamp-2 text-xs text-muted-foreground">
              {patterns.map(({ name }) => name).join(", ")}
            </span>
            <span className="text-xs text-muted-foreground">{dates.day(readAt)}</span>
          </Tile>
        ))}
      </Tiles>
    </Part>
  );
}

function ToLook({ found }: { found: PatternsOfProject }) {
  const language = useLanguage();
  const { t } = language;
  const { projectId } = usePatternsPlace();
  const { places, state, title, finding, find } = usePlaces(language, projectId, found);
  const again = places && !state.working && (
    <Button compact variant="ghost" onClick={find}>
      {t("patterns.places.again")}
    </Button>
  );
  return (
    <Part title={title} aside={again}>
      <Finding {...finding} />
      {places ? <Found places={places} /> : null}
      {places === null && state.isQuiet ? (
        <div className="flex flex-col items-start gap-3">
          <p className="max-w-[64ch] text-pretty text-muted-foreground">
            {t("patterns.places.body")}
          </p>
          <Button onClick={find}>{t("patterns.places.list")}</Button>
        </div>
      ) : null}
    </Part>
  );
}

function Found({ places: { parts } }: { places: Places }) {
  const { t } = useLanguage();
  const { format } = useCounts();
  const { openArea } = usePatternsPlace();
  if (parts.length === 0) {
    return <p className="text-pretty text-muted-foreground">{t("patterns.places.none")}</p>;
  }
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-2">
      {parts.map(({ name, folder, kinds }) => (
        <Tile key={folder} onClick={() => openArea(folder)} className="justify-start">
          <span className="flex flex-col">
            <span className="truncate font-medium">{name}</span>
            <span className="truncate text-xs text-muted-foreground">{folder}</span>
          </span>
          <span className="flex flex-col gap-0.5 text-muted-foreground">
            {kinds.map((kind) => (
              <span key={kind.name} className="flex justify-between gap-3">
                <span className="truncate">{kind.name}</span>
                <span className="tabular-nums">{format(kind.files)}</span>
              </span>
            ))}
          </span>
        </Tile>
      ))}
    </ul>
  );
}

function Folders({ found }: { found: PatternsOfProject }) {
  const { t } = useLanguage();
  const counts = useCounts();
  const { openArea } = usePatternsPlace();
  const folders = foldersBySize(found);
  if (folders.length === 0) return null;
  return (
    <Part title={t("patterns.folders")}>
      <Tiles>
        {folders.map(({ path, name, inside, files, largest }) => (
          <Tile key={path} title={path} onClick={() => openArea(path)}>
            <span className="flex flex-col">
              <span className="truncate font-medium">{name}</span>
              <span className="truncate text-xs text-muted-foreground">{inside}</span>
            </span>
            <span className="flex flex-col gap-1.5 text-xs text-muted-foreground tabular-nums">
              {counts.files(files)}
              <span aria-hidden="true" className="overflow-hidden rounded-full">
                <Meter size value={files} most={largest} label={counts.files(files)} />
              </span>
            </span>
          </Tile>
        ))}
      </Tiles>
    </Part>
  );
}
