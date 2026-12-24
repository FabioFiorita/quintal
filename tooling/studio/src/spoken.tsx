import { Audio } from "@remotion/media";
import { staticFile, useVideoConfig } from "remotion";
import type { Line } from "./voice.ts";

export async function readVoice(name: string): Promise<Line[]> {
  const response = await fetch(staticFile(`${name}.json`));
  if (!response.ok)
    throw new Error(`public/${name}.json is missing. AGENTS.md says how to make it.`);
  return response.json();
}

export function Spoken({ voice, line }: { voice: string; line: Line }) {
  const { fps } = useVideoConfig();
  return (
    <Audio
      src={staticFile(`${voice}.mp3`)}
      trimBefore={Math.round(line.start * fps)}
      trimAfter={Math.round(line.end * fps)}
    />
  );
}
