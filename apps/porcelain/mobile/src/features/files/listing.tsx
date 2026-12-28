import type { FileRoot, Files } from "@porcelain/client";
import { folderOf } from "@porcelain/contracts";
import { useState, type ReactNode } from "react";
import { useLanguage } from "../../language.ts";
import { Card, Glyph, IconPress, MenuSheet, View, Words } from "../../ui/index.ts";
import { useCounts } from "../counts.ts";
import { inside } from "./inside.ts";
import { FileEntry, FolderRow, GroupHeading } from "./rows.tsx";

const mostListed = 40;

interface Opened {
  readonly from: "shown" | "other" | "hidden";
  readonly top: string;
  readonly folder: string;
}

export function Listing({ files }: { files: Files }) {
  const { t } = useLanguage();
  const [opened, setOpened] = useState<Opened>();
  const [chosen, setChosen] = useState("");
  const [choosing, setChoosing] = useState(false);
  const { shown, tree, choiceFor, place } = files;
  if (!shown) return null;
  const now = choiceFor(chosen)?.place;
  const options = (path: string) => (
    <IconPress
      glyph="more"
      quiet
      label={t("files.options", { path })}
      onPress={() => {
        setChosen(path);
        setChoosing(true);
      }}
    />
  );
  const paths = {
    shown: () => (tree.data ?? []).filter((path) => choiceFor(path)?.place !== "hidden"),
    other: () => shown.other,
    hidden: () => shown.hidden.flatMap((root) => root.files),
  };
  return (
    <>
      {opened ? (
        <Folder
          paths={paths[opened.from]()}
          opened={opened}
          onOpen={setOpened}
          files={files}
          options={options}
        />
      ) : (
        <Sections files={files} shown={shown} options={options} onOpen={setOpened} />
      )}
      <MenuSheet
        title={chosen}
        titleVariant="name"
        open={choosing}
        onClose={() => setChoosing(false)}
        sections={[
          {
            key: "place",
            options: [
              now === "pinned"
                ? { label: t("files.unpin"), onPress: () => place(chosen, "plain") }
                : { label: t("files.pin"), onPress: () => place(chosen, "pinned") },
              now === "hidden"
                ? { label: t("files.unhide"), onPress: () => place(chosen, "plain") }
                : { label: t("files.hide"), onPress: () => place(chosen, "hidden") },
            ],
          },
        ]}
      />
    </>
  );
}

function Sections({
  files: { changed },
  shown: { pinned, touched, other, hidden },
  options,
  onOpen,
}: {
  files: Files;
  shown: NonNullable<Files["shown"]>;
  options: (path: string) => ReactNode;
  onOpen: (opened: Opened) => void;
}) {
  const { t } = useLanguage();
  const counts = useCounts();
  const [seesHidden, setSeesHidden] = useState(false);
  const edited = touched.filter((path) => changed.has(path));
  const listed = edited.length <= mostListed;
  const folders = [...new Set(edited.map(folderOf))];
  const editedIn = (folder: string) => edited.filter((path) => folderOf(path) === folder);
  const open = (from: Opened["from"], folder: string) => onOpen({ from, top: folder, folder });
  const rootRow = ({ path, files }: FileRoot, from: Opened["from"]) =>
    files[0] === path ? (
      <FileEntry key={path} path={path} where change={changed.get(path)} options={options(path)} />
    ) : (
      <FolderRow
        key={path}
        path={path}
        where
        options={options(path)}
        onPress={() => open(from, path)}
      />
    );
  return (
    <>
      {pinned.length > 0 ? (
        <View>
          <GroupHeading>{t("files.pinned")}</GroupHeading>
          {pinned.map((root) => rootRow(root, "shown"))}
        </View>
      ) : null}
      {edited.length > 0 ? (
        <View>
          <GroupHeading>{t("files.touched")}</GroupHeading>
          {folders.map((folder) => (
            <View key={folder}>
              {folder === "/" ? null : (
                <FolderRow
                  path={folder}
                  where
                  count={listed ? undefined : counts.format(editedIn(folder).length)}
                  options={options(folder)}
                  onPress={() => open("shown", folder)}
                />
              )}
              {listed ? (
                <View pad={folder === "/" ? "none" : "nest"}>
                  {editedIn(folder).map((path) => (
                    <FileEntry
                      key={path}
                      path={path}
                      change={changed.get(path)}
                      options={options(path)}
                    />
                  ))}
                </View>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
      <View>
        {other.length > 0 ? (
          <CountRow
            glyph="next"
            title={t(pinned.length + touched.length > 0 ? "files.other" : "files.all")}
            count={counts.format(other.length)}
            onPress={() => open("other", "")}
          />
        ) : null}
        {hidden.length > 0 ? (
          <CountRow
            glyph={seesHidden ? "down" : "next"}
            title={t("files.hidden")}
            count={counts.format(hidden.reduce((sum, root) => sum + root.files.length, 0))}
            open={seesHidden}
            onPress={() => setSeesHidden(!seesHidden)}
          />
        ) : null}
        {seesHidden && hidden.length > 0 ? (
          <>
            <View pad="side">
              <Words size="tiny" tone="quiet">
                {t("files.hidden.body")}
              </Words>
            </View>
            {hidden.map((root) => rootRow(root, "hidden"))}
          </>
        ) : null}
      </View>
    </>
  );
}

function CountRow({
  glyph,
  title,
  count,
  open,
  onPress,
}: {
  glyph: "next" | "down";
  title: string;
  count: string;
  open?: boolean;
  onPress: () => void;
}) {
  return (
    <Card look="plain" row label={title} open={open} onPress={onPress}>
      <View fill>
        <Words size="small" face="strong">
          {title}
        </Words>
      </View>
      <Words size="tiny" tone="quiet" even>
        {count}
      </Words>
      <Glyph name={glyph} tone="quiet" />
    </Card>
  );
}

function Folder({
  paths,
  opened: { from, top, folder },
  onOpen,
  files: { changed },
  options,
}: {
  paths: readonly string[];
  opened: Opened;
  onOpen: (opened: Opened | undefined) => void;
  files: Files;
  options: (path: string) => ReactNode;
}) {
  const { t } = useLanguage();
  const here = inside(paths, folder);
  const within = (name: string) => (folder ? `${folder}/${name}` : name);
  const parent = folder.slice(0, Math.max(0, folder.lastIndexOf("/")));
  const title = folder || t("files.other");
  return (
    <View>
      <Card
        look="plain"
        row
        label={title}
        onPress={() => onOpen(folder === top ? undefined : { from, top, folder: parent })}
      >
        <Glyph name="previous" size={18} tone="quiet" />
        <View fill>
          <Words size="small" face="strong" lines={1} cut="head">
            {title}
          </Words>
        </View>
      </Card>
      {here.folders.map((name) => (
        <FolderRow
          key={name}
          path={within(name)}
          options={options(within(name))}
          onPress={() => onOpen({ from, top, folder: within(name) })}
        />
      ))}
      {here.files.map((path) => (
        <FileEntry key={path} path={path} change={changed.get(path)} options={options(path)} />
      ))}
    </View>
  );
}
