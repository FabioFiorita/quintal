import { useCommit } from "@porcelain/client";
import { type CommitDetail, nameOf } from "@porcelain/contracts";
import { parsePatch } from "@porcelain/contracts/rules";
import { useState } from "react";
import { useLanguage } from "../../language.ts";
import { Chip, ChipRow, Quiet, View, Words } from "../../ui/index.ts";
import { LineCounts } from "../changes/line-counts.tsx";
import { useDates } from "../counts.ts";
import { Loaded } from "../loaded.tsx";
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
      {(detail) => <Shown detail={detail} first={path} />}
    </Loaded>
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
      <View pad="all" gap="tight">
        <Words size="large" face="heading" heading>
          {commit.subject}
        </Words>
        {commit.body ? (
          <Words size="small" lines={6}>
            {commit.body}
          </Words>
        ) : null}
        <View layout="row" gap="regular">
          <Words size="tiny" face="mono" tone="quiet">
            {commit.sha.slice(0, 7)}
          </Words>
          <Words size="tiny" tone="quiet">
            {commit.author}
          </Words>
          <Words size="tiny" tone="quiet">
            {dates.day(commit.authoredAt)}
          </Words>
        </View>
      </View>
      {files.length > 1 ? (
        <ChipRow label={t("commit.files")}>
          {files.map((one) => (
            <Chip
              key={one.path}
              mono
              label={nameOf(one.path)}
              hint={one.path}
              selected={one.path === file?.path}
              onPress={() => setPath(one.path)}
            />
          ))}
        </ChipRow>
      ) : null}
      {file ? (
        <>
          <PathLine path={file.path}>
            <LineCounts {...file} />
          </PathLine>
          <View fill>
            {tooLarge ? (
              <Quiet title={t("failure.tooLarge")} />
            ) : (
              <Hunks patched={{ path: file.path, hunks, before: null, after: null }} room />
            )}
          </View>
        </>
      ) : (
        <Quiet title={t("commit.empty")} />
      )}
    </>
  );
}
