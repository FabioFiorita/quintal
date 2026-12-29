import { useRef, useState } from "react";
import { Image, Pressable, Text, View } from "react-native";
import { ScopedVariables, withUniwind } from "uniwind";

const Photo = withUniwind(Image);

export interface Spot {
  readonly x: number;
  readonly y: number;
}

export interface Pin {
  readonly id: string;
  readonly spot: Spot;
  readonly number: string;
  readonly label: string;
}

const share = (at: number, size: number) => Math.min(1, Math.max(0, at / size));

export function SpotPicture({
  src,
  label,
  hint,
  pins,
  onSpot,
  onPin,
}: {
  src: string;
  label: string;
  hint?: string;
  pins: readonly Pin[];
  onSpot?: ((spot: Spot) => void) | undefined;
  onPin?: (id: string) => void;
}) {
  const [ratio, setRatio] = useState(16 / 10);
  const size = useRef({ width: 1, height: 1 });
  return (
    <ScopedVariables variables={{ "--ratio": ratio }}>
      <Pressable
        accessibilityRole="imagebutton"
        accessibilityLabel={label}
        accessibilityHint={hint}
        onLayout={({ nativeEvent: { layout } }) => {
          size.current = layout;
        }}
        disabled={!onSpot}
        onPress={({ nativeEvent: { locationX, locationY } }) =>
          onSpot?.({
            x: share(locationX, size.current.width),
            y: share(locationY, size.current.height),
          })
        }
        className="aspect-[var(--ratio)] w-full"
      >
        <View pointerEvents="none" className="absolute inset-0">
          <Photo
            source={{ uri: src }}
            resizeMode="contain"
            onLoad={({ nativeEvent: { source } }) => {
              if (source.height > 0) setRatio(source.width / source.height);
            }}
            className="size-full rounded-xl border border-border bg-sunk"
          />
        </View>
        {pins.map(({ id, spot, number, label: name }) => (
          <ScopedVariables
            key={id}
            variables={{ "--x": `${spot.x * 100}%`, "--y": `${spot.y * 100}%` }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={name}
              hitSlop={8}
              disabled={!onPin}
              onPress={() => onPin?.(id)}
              className="absolute top-[var(--y)] left-[var(--x)] -mt-3.5 -ml-3.5 active:opacity-80"
            >
              <View
                className={`size-7 items-center justify-center rounded-full ${number ? "border-2 border-paper bg-celadon-ink" : "border-[3px] border-celadon"}`}
              >
                <Text
                  maxFontSizeMultiplier={1.2}
                  className="font-sans text-[13px] font-semibold text-paper"
                >
                  {number}
                </Text>
              </View>
            </Pressable>
          </ScopedVariables>
        ))}
      </Pressable>
    </ScopedVariables>
  );
}
