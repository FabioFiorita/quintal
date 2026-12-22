import {
  createContext,
  use,
  useRef,
  useState,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from "react";
import {
  Icon,
  KeyboardScreen,
  readableWidth,
  Text,
  useHeaderOverlap,
  usePullToRefresh,
  useWideScreen,
} from "@quintal/ui/mobile";
import { FlatList, Pressable, View, type HostInstance } from "react-native";
import { Gesture } from "react-native-gesture-handler";
import { makeMutable } from "react-native-reanimated";
import { ScopedVariables } from "uniwind";
import ReorderableList, { useReorderableDrag } from "react-native-reorderable-list";
import { offsetToShow } from "./offset-to-show.ts";

const dragDelay = 150;
const handleHeld = makeMutable(false);

type DragGesture = ComponentProps<typeof ReorderableList>["panGesture"];

function dragAfterHoldingHandle() {
  return Gesture.Pan()
    .manualActivation(true)
    .onTouchesDown(() => {
      "worklet";
      handleHeld.set(false);
    })
    .onTouchesMove((_touches, pan) => {
      "worklet";
      if (handleHeld.get()) pan.activate();
    }) as unknown as DragGesture;
}

function useColumn() {
  return useWideScreen() ? "w-full max-w-4xl self-center px-6" : `${readableWidth} px-4`;
}

function useFooter(footer: ReactNode, columns = false) {
  const wide = useWideScreen();
  if (!footer) return undefined;
  return (
    <View className={wide ? `w-full self-center px-2 ${columns ? "" : "max-w-[864px]"}` : ""}>
      {footer}
    </View>
  );
}

type ShowRow = (row: HostInstance) => void;

const ShowRowContext = createContext<ShowRow>(() => {});

function scrollToRow<Row>(
  list: RefObject<FlatList<Row> | null>,
  hiddenTop: number,
  row: HostInstance,
) {
  const frame = list.current?.getNativeScrollRef();
  const content = list.current?.getScrollResponder()?.getInnerViewRef();
  if (!frame || !content) return;
  row.measureLayout(content, (_left, top, _width, height) => {
    row.measureInWindow((_x, rowTop) => {
      frame.measureInWindow((_frameX, frameTop, _frameWidth, frameHeight) => {
        const offset = offsetToShow(
          { top, height },
          { scrolled: top - (rowTop - frameTop), frameHeight, hiddenTop },
        );
        if (offset !== undefined) list.current?.scrollToOffset({ offset, animated: true });
      });
    });
  });
}

export function AddedRow({
  added,
  onShown,
  children,
}: {
  added: boolean;
  onShown: () => void;
  children: ReactNode;
}) {
  const showRow = use(ShowRowContext);
  const row = useRef<HostInstance>(null);
  return (
    <View
      ref={row}
      onLayout={
        added
          ? () => {
              if (row.current) showRow(row.current);
              onShown();
            }
          : undefined
      }
    >
      {children}
    </View>
  );
}

export function ListScreen<Entry>({
  entries,
  keyOf,
  render,
  onRefresh,
  header,
  footer,
  empty,
}: {
  entries: readonly Entry[];
  keyOf: (entry: Entry) => string;
  render: (entry: Entry, index: number) => ReactElement;
  onRefresh?: () => Promise<unknown>;
  header?: ReactNode;
  footer?: ReactNode;
  empty?: ReactNode;
}) {
  const refreshControl = usePullToRefresh(onRefresh);
  const hiddenTop = useHeaderOverlap();
  const list = useRef<FlatList<Entry>>(null);
  const showRow: ShowRow = (row) => scrollToRow(list, hiddenTop, row);
  const column = useColumn();
  return (
    <KeyboardScreen footer={useFooter(footer)}>
      <ShowRowContext value={showRow}>
        <FlatList
          ref={list}
          data={entries}
          keyExtractor={keyOf}
          renderItem={({ item, index }) => render(item, index)}
          ListHeaderComponent={listHeader(header)}
          ListEmptyComponent={empty ? <View>{empty}</View> : undefined}
          ItemSeparatorComponent={() => <View className="h-2.5" />}
          contentContainerClassName={`${column} pt-3 pb-6`}
          contentInsetAdjustmentBehavior="automatic"
          scrollToOverflowEnabled
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          refreshControl={refreshControl}
          className="flex-1"
        />
      </ShowRowContext>
    </KeyboardScreen>
  );
}

export interface ReorderGroup<Entry> {
  key: string;
  title?: string;
  count?: string;
  entries: readonly Entry[];
}

type ReorderRow<Entry> =
  | { kind: "heading"; key: string; title: string; count?: string; first: boolean }
  | { kind: "entry"; entry: Entry; group: ReorderGroup<Entry>; start: number; index: number };

function reorderRows<Entry>(groups: readonly ReorderGroup<Entry>[]) {
  const rows: ReorderRow<Entry>[] = [];
  const bounds: (readonly [number, number])[] = [];
  for (const group of groups) {
    if (group.title !== undefined) {
      bounds.push([rows.length, rows.length]);
      rows.push({
        kind: "heading",
        key: `heading:${group.key}`,
        title: group.title,
        count: group.count,
        first: rows.length === 0,
      });
    }
    const start = rows.length;
    const last = start + group.entries.length - 1;
    group.entries.forEach((entry, index) => {
      bounds.push([start, last]);
      rows.push({ kind: "entry", entry, group, start, index });
    });
  }
  return { rows, bounds };
}

interface Reordering<Entry> {
  groups: readonly ReorderGroup<Entry>[];
  keyOf: (entry: Entry) => string;
  render: (entry: Entry, group: ReorderGroup<Entry>) => ReactElement;
  onReorder: (group: ReorderGroup<Entry>, from: number, to: number) => void;
  onRefresh?: () => Promise<unknown>;
}

export function ReorderScreen<Entry>({
  columns = false,
  header,
  footer,
  empty,
  ...rows
}: Reordering<Entry> & {
  columns?: boolean;
  header?: ReactNode;
  footer?: ReactNode;
  empty?: ReactNode;
}) {
  const hiddenTop = useHeaderOverlap();
  const column = useColumn();
  return (
    <KeyboardScreen footer={useFooter(footer, columns)}>
      {columns ? (
        <ScopedVariables variables={{ "--header-height": hiddenTop }}>
          <View className="flex-1 gap-4 px-6 pt-[var(--header-height)] pb-3">
            <View className="gap-4 pt-3">{header}</View>
            {empty ?? <Columns {...rows} />}
          </View>
        </ScopedVariables>
      ) : (
        <ReorderRows
          {...rows}
          hiddenTop={hiddenTop}
          header={header}
          empty={empty}
          className={`${column} pt-3 pb-6`}
        />
      )}
    </KeyboardScreen>
  );
}

function Columns<Entry>({ groups, ...rows }: Reordering<Entry>) {
  return (
    <View className="flex-1 flex-row gap-3.5">
      {groups.map((group) => (
        <View key={group.key} className="flex-1 overflow-hidden rounded-2xl bg-muted/60">
          <View className="px-4 pt-3 pb-2">
            <GroupHeading title={group.title ?? ""} count={group.count} />
          </View>
          <ReorderRows
            {...rows}
            groups={[{ ...group, title: undefined }]}
            cards
            hiddenTop={0}
            className="px-3 pb-3"
          />
        </View>
      ))}
    </View>
  );
}

function GroupHeading({ title, count }: { title: string; count: string | undefined }) {
  return (
    <View className="flex-row items-baseline gap-2">
      <Text variant="label">{title}</Text>
      {count === undefined ? null : <Text variant="quiet">{count}</Text>}
    </View>
  );
}

function ReorderRows<Entry>({
  groups,
  keyOf,
  render,
  onReorder,
  onRefresh,
  cards = false,
  hiddenTop,
  header,
  empty,
  className,
}: Reordering<Entry> & {
  cards?: boolean;
  hiddenTop: number;
  header?: ReactNode;
  empty?: ReactNode;
  className: string;
}) {
  const { rows, bounds } = reorderRows(groups);
  const [drag] = useState(dragAfterHoldingHandle);
  const refreshControl = usePullToRefresh(onRefresh);
  const list = useRef<FlatList<ReorderRow<Entry>>>(null);
  const showRow: ShowRow = (row) => scrollToRow(list, hiddenTop, row);
  return (
    <ShowRowContext value={showRow}>
      <ReorderableList
        ref={list}
        data={rows}
        dragBounds={bounds}
        autoscrollThresholdOffset={{ start: hiddenTop }}
        scrollToOverflowEnabled
        keyExtractor={(row) => (row.kind === "heading" ? row.key : keyOf(row.entry))}
        onReorder={({ from, to }) => {
          const row = rows[from];
          if (row?.kind === "entry") onReorder(row.group, from - row.start, to - row.start);
        }}
        panGesture={drag}
        renderItem={({ item: row }) =>
          row.kind === "heading" ? (
            <View className={row.first ? "pb-2" : "pt-4 pb-2"}>
              <GroupHeading title={row.title} count={row.count} />
            </View>
          ) : (
            <View className={cards ? "pb-2" : ""}>
              <ReorderCell
                first={cards || row.index === 0}
                last={cards || row.index === row.group.entries.length - 1}
              >
                {render(row.entry, row.group)}
              </ReorderCell>
            </View>
          )
        }
        ListHeaderComponent={listHeader(header)}
        ListEmptyComponent={empty ? <View>{empty}</View> : undefined}
        contentContainerClassName={className}
        contentInsetAdjustmentBehavior={cards ? "never" : "automatic"}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        refreshControl={refreshControl}
        className="flex-1"
      />
    </ShowRowContext>
  );
}

function ReorderCell({
  first,
  last,
  children,
}: {
  first: boolean;
  last: boolean;
  children: ReactNode;
}) {
  return (
    <View
      className={`overflow-hidden bg-card ${first ? "rounded-t-2xl" : ""} ${last ? "rounded-b-2xl" : ""}`}
    >
      <View className={last ? "-mb-px" : undefined}>{children}</View>
      <View
        pointerEvents="none"
        className={`absolute inset-x-0 border border-border ${first ? "top-0 rounded-t-2xl" : "-top-4"} ${last ? "bottom-0 rounded-b-2xl" : "-bottom-4"}`}
      />
    </View>
  );
}

function listHeader(header: ReactNode) {
  return header ? <View className="gap-4 pb-3">{header}</View> : undefined;
}

export function DragHandle({ label }: { label: string }) {
  const drag = useReorderableDrag();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onLongPress={() => {
        handleHeld.set(true);
        drag();
      }}
      delayLongPress={dragDelay}
      className="size-11 items-center justify-center"
    >
      <Icon name="grip" size={20} tone="quiet" />
    </Pressable>
  );
}
