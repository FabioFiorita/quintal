import { type ShownSample, useFilesAlike } from "@porcelain/client";
import { folderOf, nameOf } from "@porcelain/contracts";
import { View } from "react-native";
import { FoldRow, Icon, Row, Rows, StatusText, Text } from "../../ui/index.ts";
import { useCounts } from "../counts.ts";

export function SampleCard({ sample, open, onOpen }: ShownSample) {
  const counts = useCounts();
  const { part, text, path } = sample;
  const { others, unfolded, unfold } = useFilesAlike({ sample, open });
  const words = counts.alike(others.length);
  return (
    <Rows>
      <Row label={`${part}, ${nameOf(path)}`} selected={open === path} onPress={() => onOpen(path)}>
        <View className="flex-1 gap-1 py-2">
          <Text variant="label">{part}</Text>
          <Text>{text}</Text>
          <FileName path={path} />
        </View>
        <Icon name="next" size={18} tone="quiet" />
      </Row>
      {others.length > 0 ? (
        <FoldRow label={words} open={unfolded} onPress={() => unfold(!unfolded)}>
          <View className="flex-1">
            <Text variant="quiet">{words}</Text>
          </View>
        </FoldRow>
      ) : null}
      {unfolded
        ? others.map(({ path: other, differs }) => (
            <Row
              key={other}
              label={[other, differs].filter(Boolean).join(", ")}
              selected={open === other}
              onPress={() => onOpen(other)}
            >
              <View className="flex-1 py-2">
                <FileName path={other} />
                {differs ? <StatusText tone="amber">{differs}</StatusText> : null}
              </View>
              <Icon name="next" size={18} tone="quiet" />
            </Row>
          ))
        : null}
    </Rows>
  );
}

function FileName({ path }: { path: string }) {
  return (
    <View>
      <Text variant="code" lines={1} cut="middle">
        {nameOf(path)}
      </Text>
      <Text variant="quiet" lines={1} cut="head">
        {folderOf(path)}
      </Text>
    </View>
  );
}
