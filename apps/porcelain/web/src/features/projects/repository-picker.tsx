import { useAddProject, useMachine, useRepositories } from "@porcelain/client";
import { createProjectSchema, type NearbyRepository, type Project } from "@porcelain/contracts";
import { Input } from "@quintal/ui/shadcn/input";
import { TextField } from "@quintal/ui/web";
import { useForm } from "@tanstack/react-form";
import { useDeferredValue, useState } from "react";
import { useDates } from "@/features/counts.ts";
import { Failure, Loaded } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { CheckIcon, FolderIcon, LockIcon } from "@/ui/icons.ts";
import { Notice } from "@/ui/notice.tsx";
import { nameOf } from "@/features/claims/status-words.ts";
import { matcher } from "@/ui/matcher.pure.ts";

const enoughToSearch = 7;

const lastFolder = (path: string) => nameOf(path.trim().replace(/\/+$/, ""));

export function RepositoryPicker({ onAdded }: { onAdded: (project: Project) => void }) {
  const { t } = useLanguage();
  const add = useAddProject();
  const repositories = useRepositories();
  const { data: machine } = useMachine();
  const [typing, setTyping] = useState(false);
  const nearby = repositories.data?.length;
  const form = useForm({
    defaultValues: { name: "", repoPath: "" },
    onSubmit: ({ value: { name, repoPath } }) =>
      add.mutate(
        createProjectSchema
          .pick({ name: true, repoPath: true })
          .parse({ name: name.trim() || lastFolder(repoPath), repoPath: repoPath.trim() }),
        { onSuccess: onAdded },
      ),
  });
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
      className="flex flex-col gap-4"
    >
      <form.Field name="repoPath">
        {(field) =>
          typing || nearby === 0 ? (
            <TextField
              label={t("project.folder")}
              description={t("project.folder.on", { machine: machine?.name ?? "Porcelain" })}
              placeholder="/home/you/code/project"
              type="code"
              autoComplete="off"
              focusOnMount
              value={field.state.value}
              onChange={field.handleChange}
            />
          ) : (
            <Loaded query={repositories}>
              {(all) => (
                <Choices
                  repositories={all}
                  chosen={field.state.value}
                  onChoose={field.handleChange}
                />
              )}
            </Loaded>
          )
        }
      </form.Field>
      <form.Subscribe selector={({ values }) => lastFolder(values.repoPath)}>
        {(folder) => (
          <>
            {folder ? (
              <form.Field name="name">
                {(field) => (
                  <TextField
                    label={t("project.name")}
                    type="name"
                    autoComplete="off"
                    placeholder={folder}
                    value={field.state.value}
                    onChange={field.handleChange}
                  />
                )}
              </form.Field>
            ) : null}
            <p className="flex gap-2.5 rounded-lg bg-celadon-soft px-3 py-2.5 text-celadon-ink">
              <LockIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span>
                <span className="font-semibold">{t("sync.local")}.</span> {t("project.add.body")}
              </span>
            </p>
            {add.isError ? (
              <Notice>
                <Failure error={add.error} />
              </Notice>
            ) : null}
            <div className="flex flex-wrap items-center gap-2">
              {nearby ? (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setTyping(!typing);
                    form.reset();
                  }}
                  className="-ml-2.5 text-muted-foreground"
                >
                  {t(typing ? "project.pick" : "project.elsewhere")}
                </Button>
              ) : null}
              <Button
                type="submit"
                variant="default"
                disabled={folder === ""}
                loading={add.isPending}
                className="ml-auto"
              >
                {t("project.add")}
              </Button>
            </div>
          </>
        )}
      </form.Subscribe>
    </form>
  );
}

function Choices({
  repositories,
  chosen,
  onChoose,
}: {
  repositories: readonly NearbyRepository[];
  chosen: string;
  onChoose: (path: string) => void;
}) {
  const { t } = useLanguage();
  const dates = useDates();
  const [search, setSearch] = useState("");
  const matches = matcher(useDeferredValue(search));
  const shown = repositories.filter(({ place }) => matches(place));
  return (
    <div className="flex flex-col gap-2">
      {repositories.length >= enoughToSearch ? (
        <Input
          type="search"
          aria-label={t("project.search")}
          placeholder={t("project.search")}
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
          className="h-9 bg-raised text-sm"
        />
      ) : null}
      <h2 className="font-sans text-sm font-semibold">{t("project.nearby")}</h2>
      <ul
        aria-label={t("project.nearby")}
        className="-mx-1.5 flex max-h-72 flex-col gap-0.5 overflow-y-auto overscroll-contain p-0.5"
      >
        {shown.map(({ name, path, place, usedAt }) => (
          <li key={path}>
            <button
              type="button"
              aria-pressed={path === chosen}
              onClick={() => onChoose(path)}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${path === chosen ? "bg-raised shadow-lift" : "hover:bg-hover"}`}
            >
              <span
                className={`grid size-8 shrink-0 place-items-center rounded-md transition-colors [&_svg]:size-4 ${path === chosen ? "bg-foreground text-paper" : "bg-pick text-muted-foreground"}`}
              >
                {path === chosen ? (
                  <CheckIcon aria-hidden="true" />
                ) : (
                  <FolderIcon aria-hidden="true" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{name}</span>
                <span className="block truncate font-mono text-xs text-muted-foreground">
                  {place}
                </span>
              </span>
              <span className="shrink-0 text-xs text-muted-foreground">{dates.day(usedAt)}</span>
            </button>
          </li>
        ))}
        {shown.length === 0 ? (
          <li className="px-3 py-2 text-muted-foreground">{t("project.notFound")}</li>
        ) : null}
      </ul>
    </div>
  );
}
