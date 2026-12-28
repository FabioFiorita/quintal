import { useChanges, useTree } from "@porcelain/client";
import { type ChangedFile, folderOf, nameOf } from "@porcelain/contracts";
import { matcher } from "@porcelain/contracts/rules";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import { Card, Glyph, Quiet, Scroll, TextField, View, Words } from "../../ui/index.ts";
import { Loaded } from "../loaded.tsx";
import { usePlace } from "../topic/place.ts";
import { inside } from "./inside.ts";

const mostFound = 200;

export function FilesPane() {
  const { t } = useLanguage();
  const { topicId } = usePlace();
  const [search, setSearch] = useState("");
  const [folder, setFolder] = useState("");
  const tree = useTree(topicId);
  const { data: changes } = useChanges(topicId, "topic");
  const changed = new Map(changes?.files.map((file) => [file.path, file]));
  return (
    <Scroll paper refresh={tree.refetch}>
      <TextField
        label={t("files.search")}
        hideLabel
        placeholder={t("files.search")}
        value={search}
        onChange={setSearch}
      />
      <Loaded query={tree}>
        {(paths) => {
          if (search.trim()) {
            const found = paths.filter(matcher(search)).slice(0, mostFound);
            if (found.length === 0) return <Quiet title={t("files.notFound")} />;
            return (
              <View>
                {found.map((path) => (
                  <Entry
                    key={path}
                    path={path}
                    within={folderOf(path)}
                    change={changed.get(path)}
                  />
                ))}
              </View>
            );
          }
          const { folders, files } = inside(paths, folder);
          return (
            <View>
              {folder ? (
                <FolderRow
                  glyph="previous"
                  name={folder}
                  onPress={() => setFolder(inParent(folder))}
                />
              ) : null}
              {folders.map((name) => (
                <FolderRow
                  key={name}
                  glyph="folder"
                  name={name}
                  onPress={() => setFolder(folder ? `${folder}/${name}` : name)}
                />
              ))}
              {files.map((path) => (
                <Entry key={path} path={path} change={changed.get(path)} />
              ))}
            </View>
          );
        }}
      </Loaded>
    </Scroll>
  );
}

const inParent = (folder: string) => folder.slice(0, Math.max(0, folder.lastIndexOf("/")));

function FolderRow({
  glyph,
  name,
  onPress,
}: {
  glyph: "previous" | "folder";
  name: string;
  onPress: () => void;
}) {
  return (
    <Card look="plain" row label={name} onPress={onPress}>
      <Glyph name={glyph} size={18} tone="quiet" />
      <View fill>
        <Words size="small" face="strong" lines={1} cut="head">
          {name}
        </Words>
      </View>
      {glyph === "folder" ? <Glyph name="next" tone="quiet" /> : null}
    </Card>
  );
}

function Entry({
  path,
  within,
  change,
}: {
  path: string;
  within?: string;
  change: ChangedFile | undefined;
}) {
  const { t } = useLanguage();
  const { target, prove, beside } = usePlace();
  const selected = beside && target.path === path;
  return (
    <Card
      look={selected ? "chosen" : "plain"}
      row
      label={path}
      selected={selected}
      onPress={() => prove({ path })}
    >
      <Glyph name="file" size={18} tone={change ? "celadon" : "quiet"} />
      <View fill>
        <Words size="small" face="mono" lines={1} cut="middle">
          {nameOf(path)}
        </Words>
        {within ? (
          <Words size="tiny" tone="quiet" lines={1} cut="head">
            {within}
          </Words>
        ) : null}
      </View>
      {change ? (
        <Words size="tiny" tone="celadon">
          {t("files.changed")}
        </Words>
      ) : null}
    </Card>
  );
}
