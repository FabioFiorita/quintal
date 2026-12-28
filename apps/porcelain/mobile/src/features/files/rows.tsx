import { type ChangedFile, folderOf, nameOf } from "@porcelain/contracts";
import type { ReactNode } from "react";
import { Card, Glyph, View, Words } from "../../ui/index.ts";
import { LineCounts } from "../changes/line-counts.tsx";
import { usePlace } from "../topic/place.ts";

const whereOf = (path: string) => (path.includes("/") ? folderOf(path) : undefined);

function Line({ name, where, mono }: { name: string; where: string | undefined; mono: boolean }) {
  return (
    <View fill>
      <Words size="small" face={mono ? "mono" : "strong"} lines={1} cut="middle">
        {name}
      </Words>
      {where ? (
        <Words size="tiny" tone="quiet" lines={1} cut="head">
          {where}
        </Words>
      ) : null}
    </View>
  );
}

export function FolderRow({
  path,
  where = false,
  count,
  options,
  onPress,
}: {
  path: string;
  where?: boolean;
  count?: string | undefined;
  options: ReactNode;
  onPress: () => void;
}) {
  return (
    <View layout="row">
      <View fill>
        <Card look="plain" row label={path} onPress={onPress}>
          <Glyph name="folder" size={18} tone="quiet" />
          <Line name={nameOf(path)} where={where ? whereOf(path) : undefined} mono={false} />
          {count ? (
            <Words size="tiny" tone="quiet" even>
              {count}
            </Words>
          ) : null}
          <Glyph name="next" tone="quiet" />
        </Card>
      </View>
      {options}
    </View>
  );
}

export function FileEntry({
  path,
  where = false,
  change,
  options,
}: {
  path: string;
  where?: boolean;
  change: ChangedFile | undefined;
  options?: ReactNode;
}) {
  const { target, prove, beside } = usePlace();
  const selected = beside && target.path === path && !target.from;
  return (
    <View layout="row">
      <View fill>
        <Card
          look={selected ? "chosen" : "plain"}
          row
          label={path}
          selected={selected}
          onPress={() => prove({ path })}
        >
          <Glyph name="file" size={18} tone={change ? "celadon" : "quiet"} />
          <Line name={nameOf(path)} where={where ? whereOf(path) : undefined} mono />
          {change ? <LineCounts {...change} /> : null}
        </Card>
      </View>
      {options}
    </View>
  );
}

export function GroupHeading({ children }: { children: string }) {
  return (
    <View pad="side">
      <Words size="tiny" face="strong" tone="quiet" heading>
        {children}
      </Words>
    </View>
  );
}
