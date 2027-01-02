import {
  areaName,
  foldersBySize,
  isNotThere,
  usePatterns,
  usePlaces,
  useProjectSetup,
} from "@porcelain/client";
import type { PatternsOfProject, Places } from "@porcelain/contracts";
import { type ReactNode, useState } from "react";
import { View } from "react-native";
import {
  Button,
  IconButton,
  LoadingNote,
  Meter,
  Scroll,
  Text,
  TextField,
  Tile,
  Tiles,
  useLanguage,
} from "../../ui/index.ts";
import { useCounts, useDates } from "../counts.ts";
import { LiveNote } from "../live-note.tsx";
import { Loaded, NothingHere } from "../loaded.tsx";
import { SetupCard } from "../project-setup.tsx";
import { Finding } from "./finding.tsx";
import { usePatternsPlace } from "./place.ts";

export function Patterns() {
  const language = useLanguage();
  const { projectId } = usePatternsPlace();
  const query = usePatterns(projectId);
  if (useProjectSetup(language, projectId)?.isAsked) {
    return (
      <Scroll>
        <SetupCard projectId={projectId} />
      </Scroll>
    );
  }
  if (query.data === undefined && isNotThere(query.error)) {
    return <NothingHere title={language.t("patterns.update")} />;
  }
  return (
    <Loaded query={query}>
      {(found) => (
        <Scroll key={projectId} refresh={query.refetch}>
          <LiveNote />
          <AreaField />
          <ReadingNow found={found} />
          <Earlier found={found} />
          <ToLook found={found} />
          {found.places ? null : <Folders found={found} />}
        </Scroll>
      )}
    </Loaded>
  );
}

function AreaField() {
  const { t } = useLanguage();
  const { openArea } = usePatternsPlace();
  const [words, setWords] = useState("");
  const area = words.trim();
  const submit = () => {
    if (area === "") return;
    setWords("");
    openArea(area);
  };
  return (
    <View className="gap-3">
      <View className="gap-1 px-3">
        <Text variant="heading">{t("patterns.what")}</Text>
        <Text variant="quiet">{t("patterns.body")}</Text>
      </View>
      <TextField
        label={t("patterns.what")}
        hideLabel
        placeholder={t("patterns.what.example")}
        value={words}
        onChange={(next) => setWords(next.slice(0, 200))}
        onSubmit={submit}
        trailing={
          <IconButton
            icon="submit"
            size="inset"
            kind="primary"
            label={t("patterns.open")}
            disabled={area === ""}
            onPress={submit}
          />
        }
      />
    </View>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      <View className="px-3">
        <Text variant="section">{title}</Text>
      </View>
      {children}
    </View>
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
          <Tile key={area} label={areaName(found, area)} onPress={() => openArea(area)}>
            <LoadingNote>{areaName(found, area)}</LoadingNote>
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
  if (found.readings.length === 0) return null;
  return (
    <Part title={t("patterns.earlier")}>
      <Tiles>
        {found.readings.map(({ area, patterns, readAt }) => (
          <Tile key={area} label={areaName(found, area)} onPress={() => openArea(area)}>
            <Text variant="label">{areaName(found, area)}</Text>
            <Text variant="quiet" lines={2}>
              {patterns.map(({ name }) => name).join(", ")}
            </Text>
            <Text variant="quiet">{dates.day(readAt)}</Text>
          </Tile>
        ))}
      </Tiles>
    </Part>
  );
}

function ToLook({ found }: { found: PatternsOfProject }) {
  const language = useLanguage();
  const { t } = language;
  const look = usePlaces(language, usePatternsPlace().projectId, found);
  return (
    <Part title={look.title}>
      <Finding {...look.finding} />
      {look.places ? <Found places={look.places} /> : null}
      {look.places === null && look.state.isQuiet ? (
        <View className="px-3">
          <Text variant="quiet">{t("patterns.places.body")}</Text>
        </View>
      ) : null}
      {look.state.isQuiet ? (
        <View className="items-start pt-1">
          <Button
            kind="secondary"
            size="compact"
            label={t(look.places ? "patterns.places.again" : "patterns.places.list")}
            onPress={look.find}
          />
        </View>
      ) : null}
    </Part>
  );
}

function Found({ places: { parts } }: { places: Places }) {
  const { t } = useLanguage();
  const { format } = useCounts();
  const { openArea } = usePatternsPlace();
  if (parts.length === 0) {
    return (
      <View className="px-3">
        <Text variant="quiet">{t("patterns.places.none")}</Text>
      </View>
    );
  }
  return (
    <Tiles>
      {parts.map(({ name, folder, kinds }) => (
        <Tile key={folder} label={`${name}, ${folder}`} onPress={() => openArea(folder)}>
          <View>
            <Text variant="label">{name}</Text>
            <Text variant="quiet" lines={1} cut="head">
              {folder}
            </Text>
          </View>
          <View>
            {kinds.map((kind) => (
              <Counted key={kind.name} name={kind.name} number={format(kind.files)} />
            ))}
          </View>
        </Tile>
      ))}
    </Tiles>
  );
}

export const Counted = ({ name, number }: { name: string; number: string }) => (
  <View className="flex-row justify-between gap-3">
    <View className="flex-1">
      <Text variant="quiet" lines={1}>
        {name}
      </Text>
    </View>
    <Text variant="quiet">{number}</Text>
  </View>
);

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
          <Tile key={path} label={path} onPress={() => openArea(path)}>
            <View>
              <Text variant="label" lines={1}>
                {name}
              </Text>
              {inside ? (
                <Text variant="quiet" lines={1} cut="head">
                  {inside}
                </Text>
              ) : null}
            </View>
            <View className="gap-1.5">
              <Text variant="quiet">{counts.files(files)}</Text>
              <Meter size value={files} most={largest} label={counts.files(files)} />
            </View>
          </Tile>
        ))}
      </Tiles>
    </Part>
  );
}
