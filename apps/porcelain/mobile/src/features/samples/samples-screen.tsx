import { sampleShowing, useLooking, useProjects, useSamples } from "@porcelain/client";
import type { SamplesOfProject } from "@porcelain/contracts";
import { useState } from "react";
import { View } from "react-native";
import { useLanguage } from "../../language.ts";
import {
  BelowHeader,
  IconButton,
  LinkRow,
  Menu,
  Pill,
  Rows,
  Scroll,
  Text,
  TextField,
} from "../../ui/index.ts";
import { SidebarButton } from "../home/with-sidebar.tsx";
import { LiveNote } from "../live-note.tsx";
import { Loaded, NothingHere } from "../loaded.tsx";
import { useSamplesPlace } from "./place.ts";
import { ReadAt, Reading } from "./reading.tsx";
import { SampleCard } from "./sample-card.tsx";
import { SampledFile } from "./sampled-file.tsx";
import { CopyComments, YourComments } from "./your-comments.tsx";

export function SamplesScreen() {
  const { projectId, beside } = useSamplesPlace();
  const samples = useSamples(projectId);
  return (
    <>
      <SidebarButton />
      <Loaded query={samples}>
        {(found) => {
          const chooser = <Chooser key={projectId} found={found} refresh={samples.refetch} />;
          if (!beside) return chooser;
          return (
            <BelowHeader>
              <View className="flex-1 flex-row">
                <View className="max-w-md flex-[5] border-r border-border">{chooser}</View>
                <View className="flex-[6]">
                  <FileBeside found={found} />
                </View>
              </View>
            </BelowHeader>
          );
        }}
      </Loaded>
    </>
  );
}

function useShown({ looks }: SamplesOfProject) {
  const { area, part, path, beside } = useSamplesPlace();
  const look = looks.find((one) => one.area === area);
  const sample = look && beside ? sampleShowing(look, part) : undefined;
  return { look, sample, path: path ?? sample?.path };
}

function FileBeside({ found }: { found: SamplesOfProject }) {
  const { t } = useLanguage();
  const { comment } = useSamplesPlace();
  const { look, sample, path } = useShown(found);
  if (!look || !sample || !path) return <NothingHere title={t("samples.pick")} />;
  return (
    <SampledFile
      key={`${look.lookedAt} ${sample.part} ${path} ${comment}`}
      look={look}
      sample={sample}
      path={path}
    />
  );
}

function Chooser({ found, refresh }: { found: SamplesOfProject; refresh: () => Promise<unknown> }) {
  const { t } = useLanguage();
  const { projectId, area, openArea, openFile } = useSamplesPlace();
  const { headSha, folders } = found;
  const { look, sample: shown, path } = useShown(found);
  const looking = useLooking(projectId, area, found, openArea);
  const { choose, earlier } = looking;
  return (
    <>
      <Scroll refresh={refresh}>
        <LiveNote />
        <View className="gap-3">
          <ProjectChoice />
          <AreaField leads={!area} onChoose={choose} />
        </View>
        {area ? (
          <View className="gap-3">
            <View className="px-3">
              <Text variant="heading">{area}</Text>
            </View>
            {!look || looking.working || looking.failed ? (
              <Reading
                words={t("samples.body")}
                looking={looking}
                onLook={() => looking.look(area)}
              />
            ) : null}
            {look?.samples.length === 0 ? (
              <View className="px-3">
                <Text variant="quiet">{t("samples.empty")}</Text>
              </View>
            ) : null}
            {look?.samples.map((sample) => (
              <SampleCard
                key={`${sample.part} ${sample.path}`}
                sample={sample}
                open={shown?.part === sample.part ? path : undefined}
                onOpen={(next) => openFile({ area, part: sample.part, path: next })}
              />
            ))}
            {look && !looking.working ? (
              <ReadAt
                look={look}
                moved={look.headSha !== headSha ? t("samples.moved") : undefined}
                onAgain={() => looking.look(area)}
              />
            ) : null}
          </View>
        ) : null}
        <YourComments />
        <Areas title={t("samples.next")} areas={look?.areas ?? []} onChoose={choose} />
        <Areas title={t("samples.earlier")} areas={earlier} onChoose={choose} />
        {area ? null : <Areas title={t("samples.folders")} areas={folders} onChoose={choose} />}
      </Scroll>
      <CopyComments />
    </>
  );
}

function ProjectChoice() {
  const { t } = useLanguage();
  const { projectId, openProject } = useSamplesPlace();
  const projects = useProjects().data ?? [];
  const name = projects.find(({ id }) => id === projectId)?.name ?? "";
  if (projects.length < 2) return <Text variant="quiet">{name}</Text>;
  const label = `${t("samples.project")}: ${name}`;
  return (
    <Menu
      label={label}
      title={t("samples.project")}
      sections={[
        {
          key: "projects",
          options: projects.map((project) => ({
            label: project.name,
            selected: project.id === projectId,
            onPress: () => openProject(project.id),
          })),
        },
      ]}
    >
      {(open) => (
        <View className="self-start">
          <Pill icon="down" label={name} accessibilityLabel={label} onPress={open} />
        </View>
      )}
    </Menu>
  );
}

function AreaField({ leads, onChoose }: { leads: boolean; onChoose: (area: string) => void }) {
  const { t } = useLanguage();
  const [words, setWords] = useState("");
  const wanted = words.trim();
  const submit = () => {
    if (wanted === "") return;
    setWords("");
    onChoose(wanted);
  };
  return (
    <View className="gap-3">
      {leads ? (
        <View className="gap-1">
          <Text variant="heading">{t("samples.what")}</Text>
          <Text variant="quiet">{t("samples.body")}</Text>
        </View>
      ) : null}
      <TextField
        label={t("samples.what")}
        hideLabel
        placeholder={t(leads ? "samples.what.example" : "samples.what")}
        value={words}
        onChange={setWords}
        onSubmit={submit}
        trailing={
          <IconButton
            icon="submit"
            size="inset"
            kind="primary"
            label={t("samples.show")}
            disabled={wanted === ""}
            onPress={submit}
          />
        }
      />
    </View>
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
}) {
  if (areas.length === 0) return null;
  return (
    <Rows title={title}>
      {areas.map((area) => (
        <LinkRow key={area} label={area} onPress={() => onChoose(area)} />
      ))}
    </Rows>
  );
}
