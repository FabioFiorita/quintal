import {
  AbsoluteFill,
  Easing,
  Img,
  Series,
  interpolate,
  staticFile,
  useCurrentFrame,
  type CalculateMetadataFunction,
} from "remotion";
import { brands } from "./brands.ts";
import { Phone, Screenshot } from "./phone.tsx";
import { readVoice, Spoken } from "./spoken.tsx";
import type { Line } from "./voice.ts";

const fps = 30;
const voice = "example/carrinho";
const { tastik, capshug } = brands;

export interface ExampleVideoProps extends Record<string, unknown> {
  lines: Line[];
}

function frames({ start, end }: Line) {
  return Math.ceil((end - start) * fps) + 15;
}

export const exampleLength: CalculateMetadataFunction<ExampleVideoProps> = async () => {
  const lines = await readVoice(voice);
  return {
    fps,
    durationInFrames: lines.reduce((total, line) => total + frames(line), 0),
    props: { lines },
  };
};

function Question() {
  const zoom = interpolate(useCurrentFrame(), [0, 50], [760, 900], {
    easing: Easing.bezier(0.22, 1, 0.36, 1),
    extrapolateRight: "clamp",
  });
  return (
    <>
      <h1 style={{ margin: "230px 80px 0", fontSize: 104, letterSpacing: -4, lineHeight: 1.02 }}>
        Quanto já deu esse carrinho?
      </h1>
      <Phone width={zoom} style={{ left: 540 - zoom / 2, top: 600 }}>
        <Screenshot src={staticFile("example/tastik.webp")} />
      </Phone>
    </>
  );
}

function Closing() {
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 36 }}>
      <Img src={tastik.icon} style={{ width: 260, borderRadius: 58 }} />
      <div style={{ fontSize: 160, fontWeight: 800, letterSpacing: -7, lineHeight: 1 }}>
        {tastik.name}
      </div>
      <div style={{ fontSize: 56, color: tastik.colors.quiet }}>Tem coisa que é só uma lista.</div>
      <div style={{ fontSize: 42, fontWeight: 700, color: tastik.colors.accent }}>
        {tastik.handle}
      </div>
    </AbsoluteFill>
  );
}

const scenes = [<Question key="question" />, <Closing key="closing" />];

export function ExampleVideo({ lines }: ExampleVideoProps) {
  return (
    <AbsoluteFill
      style={{
        background: tastik.colors.background,
        color: tastik.colors.ink,
        fontFamily: tastik.font,
      }}
    >
      <Series>
        {lines.map((line, index) => (
          <Series.Sequence key={line.line} durationInFrames={frames(line)}>
            {scenes[index]}
            <Spoken voice={voice} line={line} />
          </Series.Sequence>
        ))}
      </Series>
    </AbsoluteFill>
  );
}

export function ExamplePicture() {
  const { colors, font } = capshug;
  return (
    <AbsoluteFill style={{ background: colors.background, color: colors.ink, fontFamily: font }}>
      <h1
        style={{
          margin: "100px 80px 0",
          fontSize: 100,
          letterSpacing: -3,
          lineHeight: 1.05,
          textAlign: "center",
        }}
      >
        Já tomei o remédio <span style={{ color: colors.accent }}>hoje?</span>
      </h1>
      <Phone width={760} style={{ left: 160, top: 400 }}>
        <Screenshot src={staticFile("example/capshug.webp")} />
      </Phone>
    </AbsoluteFill>
  );
}
