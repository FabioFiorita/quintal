import { useCommit, useComments } from "@porcelain/client";
import { type CommitDetail, nameOf } from "@porcelain/contracts";
import { parsePatch } from "@porcelain/contracts/rules";
import { useState } from "react";
import { View } from "react-native";
import { useLanguage } from "../../language.ts";
import { Bar, Button, Choice, Strip, Text } from "../../ui/index.ts";
import { LineCounts } from "../changes/line-counts.tsx";
import { CommentRows } from "../comments/comment-rows.tsx";
import { useProofComments } from "../comments/open-comment.ts";
import { useDates } from "../counts.ts";
import { Loaded, NothingHere } from "../loaded.tsx";
import { PathLine } from "./banner.tsx";
import { Hunks } from "./file-diff.tsx";

export function CommitProof({
  topicId,
  sha,
  path,
}: {
  topicId: string;
  sha: string;
  path: string | undefined;
}) {
  return (
    <Loaded query={useCommit(topicId, sha)}>
      {(detail) => (
        <>
          <Shown detail={detail} first={path} />
          <CommitComments sha={sha} />
        </>
      )}
    </Loaded>
  );
}

function CommitComments({ sha }: { sha: string }) {
  const { t } = useLanguage();
  const { topicId, read, write } = useProofComments();
  const comments = useComments(topicId).filter(
    ({ target }) => target.on === "topic" && target.commit === sha,
  );
  return (
    <Bar>
      <CommentRows topicId={topicId} comments={comments} onOpen={read} />
      <Button
        kind="secondary"
        label={t("claim.comment")}
        onPress={() => write({ on: "topic", commit: sha })}
      />
    </Bar>
  );
}

function Shown({
  detail: { commit, files, patch, tooLarge },
  first,
}: {
  detail: CommitDetail;
  first: string | undefined;
}) {
  const { t } = useLanguage();
  const dates = useDates();
  const [path, setPath] = useState(first);
  const file = files.find((one) => one.path === path) ?? files[0];
  const hunks = parsePatch(patch).find((one) => one.path === file?.path)?.hunks ?? [];
  return (
    <>
      <View className="px-4 py-3 gap-1">
        <Text variant="heading">{commit.subject}</Text>
        {commit.body ? <Text lines={6}>{commit.body}</Text> : null}
        <View className="flex-row items-center gap-3">
          <Text variant="code">{commit.sha.slice(0, 7)}</Text>
          <Text variant="quiet">{commit.author}</Text>
          <Text variant="quiet">{dates.day(commit.authoredAt)}</Text>
        </View>
      </View>
      {files.length > 1 ? (
        <Strip>
          <View className="flex-1">
            <Choice
              scroll
              label={t("commit.files")}
              value={file?.path ?? ""}
              options={files.map((one) => ({ value: one.path, label: nameOf(one.path) }))}
              onChange={setPath}
            />
          </View>
        </Strip>
      ) : null}
      {file ? (
        <>
          <PathLine path={file.path}>
            <LineCounts {...file} />
          </PathLine>
          <View className="flex-1">
            {tooLarge ? (
              <NothingHere title={t("failure.tooLarge")} />
            ) : (
              <Hunks patched={{ path: file.path, hunks, before: null, after: null }} />
            )}
          </View>
        </>
      ) : (
        <NothingHere title={t("commit.empty")} />
      )}
    </>
  );
}
