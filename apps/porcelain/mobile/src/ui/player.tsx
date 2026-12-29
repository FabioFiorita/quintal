import { clock, type MediaSide } from "@porcelain/contracts/rules";
import { Button, useThemeColors, useWhenReady } from "@quintal/ui/mobile";
import { useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { WebView } from "react-native-webview";
import { ScopedVariables, withUniwind } from "uniwind";
import { IconPress } from "./icon-press.tsx";
import { orderScript, playerPage, type PlayerOrder, type PlayerState } from "./player-page.ts";
import { Scrubber } from "./scrubber.tsx";
import { Words } from "./words.tsx";

const Stage = withUniwind(WebView, { style: { fromClassName: "className" } });

export interface Recording {
  readonly src: string;
  readonly poster: string | undefined;
}

export interface PlayerWords {
  readonly play: string;
  readonly pause: string;
  readonly position: string;
  readonly speed: string;
  readonly failed: string;
  readonly retry: string;
  readonly action: string;
}

const waiting: PlayerState = { time: 0, length: 0, playing: false, ratio: 0, failed: [] };

export function Player({
  address,
  recordings,
  shown,
  label,
  words,
  playFrom,
  onAction,
  onRetry,
}: {
  address: string;
  recordings: Partial<Record<MediaSide, Recording>>;
  shown: MediaSide;
  label: string;
  words: PlayerWords;
  playFrom?: { readonly asked: string; readonly seconds: number } | undefined;
  onAction: (seconds: number) => void;
  onRetry: () => void;
}) {
  const stage = useRef<WebView>(null);
  const [state, setState] = useState(waiting);
  const [rate, setRate] = useState(1);
  const [sunk] = useThemeColors(["--color-sunk"]);
  const [html] = useState(() => playerPage(recordings, shown, sunk ?? "transparent"));
  const order = (given: PlayerOrder) => stage.current?.injectJavaScript(orderScript(given));
  useWhenReady(shown, (side) => order({ show: side }));
  const { time, length, playing, ratio, failed } = state;
  useWhenReady(length > 0 ? playFrom?.asked : undefined, () => {
    order({ seek: playFrom?.seconds ?? 0 });
    order({ play: true });
  });
  return (
    <View className="gap-1">
      <ScopedVariables variables={{ "--ratio": ratio || 16 / 10 }}>
        <View className="max-h-[460px] w-full overflow-hidden rounded-xl border border-border bg-sunk aspect-[var(--ratio)]">
          <Stage
            ref={stage}
            source={{ html, baseUrl: address }}
            accessibilityLabel={label}
            originWhitelist={["*"]}
            scrollEnabled={false}
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            setSupportMultipleWindows={false}
            onMessage={({ nativeEvent }) => setState(JSON.parse(nativeEvent.data) as PlayerState)}
            onLoadEnd={() => order({ show: shown })}
            className="flex-1 bg-sunk"
          />
          {failed.includes(shown) ? (
            <View className="absolute inset-0 items-center justify-center gap-3 bg-sunk px-6">
              <Words size="small" center>
                {words.failed}
              </Words>
              <Button kind="secondary" size="compact" label={words.retry} onPress={onRetry} />
            </View>
          ) : null}
        </View>
      </ScopedVariables>
      <View className="flex-row items-center gap-2">
        <IconPress
          glyph={playing ? "pause" : "play"}
          label={playing ? words.pause : words.play}
          disabled={length === 0}
          onPress={() => order({ play: !playing })}
        />
        <Scrubber
          label={words.position}
          value={time}
          most={length}
          text={`${clock(time)} / ${clock(length)}`}
          onChange={(to) => order({ seek: to })}
        />
        <Words size="tiny" tone="quiet" even>
          {`${clock(time)} / ${clock(length)}`}
        </Words>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={words.speed}
          accessibilityValue={{ text: `${rate}×` }}
          hitSlop={8}
          onPress={() => {
            const next = rate === 1 ? 2 : 1;
            setRate(next);
            order({ rate: next });
          }}
          className="min-h-9 min-w-10 items-center justify-center rounded-lg bg-pick px-2 active:bg-edge"
        >
          <Text className="font-sans text-[14px] font-semibold text-foreground">{rate}×</Text>
        </Pressable>
      </View>
      <Button
        kind="secondary"
        label={words.action}
        onPress={() => {
          order({ play: false });
          onAction(time);
        }}
      />
    </View>
  );
}
