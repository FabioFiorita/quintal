import {
  type FileRow,
  fileRows,
  filesFound,
  reviewedRows,
  isNotThere,
  useProjectTree,
  useUnfolded,
} from "@porcelain/client";
import { folderOf, nameOf, type ProjectTree } from "@porcelain/contracts";
import { type ReactNode, useState } from "react";
import { FlatList, View } from "react-native";
import {
  EmptyState,
  FoldRow,
  Icon,
  readableWidth,
  Row,
  ScrollEndRoom,
  Text,
  TextField,
  useLanguage,
  usePullToRefresh,
} from "../../ui/index.ts";
import { LiveNote } from "../live-note.tsx";
import { Loaded, NothingHere } from "../loaded.tsx";
import { useCodePlace } from "./place.ts";
import { ProjectFile } from "./project-file.tsx";

export function Files() {
  const { t } = useLanguage();
  const { projectId, path, beside } = useCodePlace();
  const query = useProjectTree(projectId);
  if (query.data === undefined && isNotThere(query.error)) {
    return <NothingHere title={t("files.update")} />;
  }
  const list = (
    <Loaded query={query}>{(tree) => <FileList tree={tree} refresh={query.refetch} />}</Loaded>
  );
  if (!beside) return list;
  return (
    <View className="flex-1 flex-row">
      <View className="max-w-md flex-[5] border-r border-border">{list}</View>
      <View className="flex-[6]">
        {path ? <ProjectFile key={path} path={path} /> : <NothingHere title={t("files.pick")} />}
      </View>
    </View>
  );
}

function FileList({ tree, refresh }: { tree: ProjectTree; refresh: () => Promise<unknown> }) {
  const { t } = useLanguage();
  const { projectId } = useCodePlace();
  const { unfolded, fold } = useUnfolded();
  const [find, setFind] = useState("");
  const isSearch = find.trim() !== "";
  const reviewed = isSearch ? [] : reviewedRows(projectId, tree, unfolded);
  const hasReviewed = reviewed.length > 0;
  const everything = `everything ${projectId}`;
  const isOpen = !hasReviewed || unfolded.has(everything);
  const listed = isOpen ? fileRows(projectId, tree.paths, unfolded) : [];
  const rows = isSearch
    ? filesFound(tree.paths, find).map((path) => ({ path, name: nameOf(path), depth: 0 }))
    : listed;
  return (
    <FlatList
      data={rows}
      keyExtractor={({ path }) => path}
      renderItem={({ item, index }) => (
        <InCard isFirst={index === 0 && !hasReviewed} isLast={index === rows.length - 1}>
          <ListedRow row={item} inFolder={isSearch ? folderOf(item.path) : ""} />
        </InCard>
      )}
      ListHeaderComponent={
        <View className={hasReviewed ? "gap-3" : "gap-3 pb-3"}>
          <LiveNote />
          <TextField
            label={t("files.search")}
            hideLabel
            placeholder={t("files.search")}
            value={find}
            onChange={setFind}
          />
          {hasReviewed ? (
            <>
              <Text variant="section">{t("files.reviewed")}</Text>
              <View>
                {reviewed.map((row, index) => (
                  <InCard
                    key={row.path}
                    isFirst={index === 0}
                    isLast={index === reviewed.length - 1}
                  >
                    <ListedRow row={row} inFolder={row.depth === 0 ? folderOf(row.path) : ""} />
                  </InCard>
                ))}
              </View>
              <InCard isFirst isLast={!isOpen}>
                <FoldRow label={t("files.all")} open={isOpen} onPress={() => fold(everything)}>
                  <View className="flex-1">
                    <Text variant="label">{t("files.all")}</Text>
                  </View>
                </FoldRow>
              </InCard>
            </>
          ) : null}
        </View>
      }
      ListEmptyComponent={isSearch ? <EmptyState title={t("files.notFound")} /> : undefined}
      ListFooterComponent={ScrollEndRoom}
      initialNumToRender={20}
      refreshControl={usePullToRefresh(refresh)}
      keyboardShouldPersistTaps="handled"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerClassName={`${readableWidth} px-4 pt-3 pb-6`}
      className="flex-1 bg-background"
    />
  );
}

function InCard({
  isFirst,
  isLast,
  children,
}: {
  isFirst: boolean;
  isLast: boolean;
  children: ReactNode;
}) {
  const edges = `${isFirst ? "rounded-t-2xl border-t" : ""} ${isLast ? "rounded-b-2xl border-b" : ""}`;
  return (
    <View className={`overflow-hidden border-x border-border bg-card ${edges}`}>
      <View className={isLast ? "-mb-px" : ""}>{children}</View>
    </View>
  );
}

function ListedRow({
  row: { path, name, depth, folder },
  inFolder,
}: {
  row: FileRow;
  inFolder: string;
}) {
  const { path: open, beside, openFile } = useCodePlace();
  const { fold } = useUnfolded();
  const words = (
    <>
      <View style={{ width: depth * 16, maxWidth: "40%" }} />
      <Icon name={folder ? "folder" : "file"} size={18} tone="quiet" />
      <View className="flex-1 py-2">
        <Text lines={1} cut="middle">
          {name}
        </Text>
        {inFolder ? (
          <Text variant="quiet" lines={1} cut="head">
            {inFolder}
          </Text>
        ) : null}
      </View>
    </>
  );
  if (folder) {
    return (
      <FoldRow label={path} open={folder.isOpen} onPress={() => fold(folder.key)}>
        {words}
      </FoldRow>
    );
  }
  return (
    <Row label={path} selected={beside && open === path} onPress={() => openFile(path)}>
      {words}
    </Row>
  );
}
