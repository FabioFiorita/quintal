import {
  areaName,
  sizeOf,
  patternGroups,
  usePatternFinder,
  usePatterns,
  waysInShort,
} from "@porcelain/client";
import type { Pattern, PatternsOfProject, Reading } from "@porcelain/contracts";
import { Stack } from "expo-router";
import { View } from "react-native";
import {
  BelowHeader,
  Button,
  Icon,
  Row,
  Rows,
  Scroll,
  Text,
  useAskFirst,
  useLanguage,
} from "../../ui/index.ts";
import { useCounts, useDates } from "../counts.ts";
import { LiveNote } from "../live-note.tsx";
import { Loaded, NothingHere } from "../loaded.tsx";
import { Comparison } from "./comparison.tsx";
import { Finding } from "./finding.tsx";
import { Counted } from "./patterns.tsx";
import { usePatternHere, usePatternsPlace } from "./place.ts";

export function AreaScreen() {
  const { t } = useLanguage();
  const { projectId, area } = usePatternsPlace();
  const query = usePatterns(projectId);
  const name = query.data ? areaName(query.data, area) : area;
  return (
    <>
      <Stack.Screen options={{ title: name }} />
      {area === "" ? (
        <NothingHere title={t("failure.notFound")} />
      ) : (
        <Loaded query={query}>
          {(found) => <Area name={name} found={found} refresh={query.refetch} />}
        </Loaded>
      )}
    </>
  );
}

function Area({
  name,
  found,
  refresh,
}: {
  name: string;
  found: PatternsOfProject;
  refresh: () => Promise<unknown>;
}) {
  const language = useLanguage();
  const { t } = language;
  const { projectId, area, beside } = usePatternsPlace();
  const { shown } = usePatternHere();
  const { find, stateOf } = usePatternFinder(language, projectId, found);
  const state = stateOf(area);
  const reading = found.readings.find((one) => one.area === area);
  const list = (
    <Scroll refresh={refresh}>
      <LiveNote />
      <Finding state={state} words={t("patterns.working")} onRetry={() => find(area)} />
      {!reading && state.isQuiet ? (
        <View className="items-start gap-4 px-3">
          <Text variant="quiet">{t("patterns.cost")}</Text>
          <Button label={t("patterns.find")} onPress={() => find(area)} />
        </View>
      ) : null}
      {reading?.patterns.length === 0 ? (
        <View className="px-3">
          <Text variant="quiet">{t("patterns.empty")}</Text>
        </View>
      ) : null}
      {reading ? <PatternList reading={reading} /> : null}
      {reading ? (
        <ReadAt
          name={name}
          reading={reading}
          moved={reading.headSha !== found.headSha}
          onAgain={state.working ? undefined : () => find(area)}
        />
      ) : null}
    </Scroll>
  );
  if (!beside || !shown) return list;
  return (
    <View className="flex-1 flex-row">
      <View className="max-w-sm flex-[4] border-r border-border">{list}</View>
      <View className="flex-[6]">
        <BelowHeader>
          <Comparison key={`${shown.reading.readAt} ${shown.index}`} {...shown} />
        </BelowHeader>
      </View>
    </View>
  );
}

function PatternList({ reading }: { reading: Reading }) {
  const { t } = useLanguage();
  return patternGroups(t, reading).map(({ title, patterns, alike }) => (
    <Rows key={title} title={title}>
      {patterns.map(({ pattern, index }) => (
        <PatternRow key={index} pattern={pattern} index={index} alike={alike} />
      ))}
    </Rows>
  ));
}

function PatternRow({
  pattern,
  index,
  alike,
}: {
  pattern: Pattern;
  index: number;
  alike: boolean;
}) {
  const language = useLanguage();
  const counts = useCounts();
  const { beside, pattern: chosen = 0, openPattern } = usePatternsPlace();
  const files = sizeOf(pattern);
  return (
    <Row
      label={`${pattern.name}, ${counts.files(files)}`}
      selected={beside && chosen === index}
      onPress={() => openPattern(index)}
    >
      <View className="flex-1 gap-1.5 py-2">
        <View className="flex-row items-baseline justify-between gap-3">
          <View className="flex-1">
            <Text variant="label">{pattern.name}</Text>
          </View>
          <Text variant="quiet">{counts.format(files)}</Text>
        </View>
        {alike ? null : (
          <View className="gap-0.5">
            {waysInShort(language, pattern).map((way) => (
              <Counted key={way.name} name={way.name} number={counts.format(way.files)} />
            ))}
          </View>
        )}
      </View>
      {beside ? null : <Icon name="next" size={18} tone="quiet" />}
    </Row>
  );
}

function ReadAt({
  name,
  reading: { headSha, readAt },
  moved,
  onAgain,
}: {
  name: string;
  reading: Reading;
  moved: boolean;
  onAgain: (() => void) | undefined;
}) {
  const { t } = useLanguage();
  const dates = useDates();
  const ask = useAskFirst();
  return (
    <View className="flex-row items-center gap-3 px-3">
      <View className="flex-1">
        <Text variant="quiet">
          {t("patterns.at", { sha: headSha.slice(0, 9), when: dates.day(readAt) })}
          {moved ? `. ${t("patterns.moved")}` : null}
        </Text>
      </View>
      {onAgain ? (
        <Button
          kind="secondary"
          size="compact"
          label={t("patterns.again")}
          onPress={() =>
            ask(t("patterns.again.ask", { area: name }), t("patterns.cost"), {
              label: t("patterns.again"),
              onPress: onAgain,
            })
          }
        />
      ) : null}
    </View>
  );
}
