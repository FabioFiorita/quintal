import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export interface Line {
  line: string;
  start: number;
  end: number;
}

interface Alignment {
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}

interface Silence {
  start: number;
  end: number;
}

const api = "https://api.elevenlabs.io/v1";
const scheila = "cyD08lEy76q03ER1jZ7y";
const separator = "\n\n";

const pronunciations: Readonly<Record<string, string>> = {
  Capshug: '"/ˌkæps ˈhʌɡ/"',
  Tastik: "Tástik",
};

export function pronounced(line: string) {
  return Object.entries(pronunciations).reduce(
    (said, [word, sound]) => said.replaceAll(word, sound),
    line,
  );
}

function middle({ start, end }: Silence) {
  return (start + end) / 2;
}

export function cutLines(
  lines: readonly string[],
  { character_start_times_seconds: starts, character_end_times_seconds: ends }: Alignment,
  silences: readonly Silence[],
): Line[] {
  let from = 0;
  const estimated = lines.map((line) => {
    const said = pronounced(line);
    const last = from + said.length - 1;
    const place = { line, start: starts[from] ?? 0, end: ends[last] ?? 0 };
    from = last + 1 + separator.length;
    return place;
  });
  const cuts = estimated.slice(1).map(({ start }, index) => {
    const estimate = middle({ start: estimated[index]?.end ?? start, end: start });
    const distance = (silence: Silence) =>
      Math.max(silence.start - estimate, estimate - silence.end, 0);
    const nearest = silences
      .filter((silence) => distance(silence) < 0.4)
      .toSorted((a, b) => distance(a) - distance(b))[0];
    return nearest ? middle(nearest) : estimate;
  });
  return estimated.map(({ line, start, end }, index) => ({
    line,
    start: cuts[index - 1] ?? start,
    end: cuts[index] ?? end + 0.3,
  }));
}

function silencesIn(audio: string): Silence[] {
  const filter = "silencedetect=n=-35dB:d=0.04";
  const { error, status, stderr } = spawnSync(
    "ffmpeg",
    ["-hide_banner", "-i", audio, "-af", filter, "-f", "null", "-"],
    { encoding: "utf8" },
  );
  if (error) throw error;
  if (status !== 0) throw new Error(stderr);
  const times = (name: string) =>
    [...stderr.matchAll(new RegExp(`${name}: (-?[\\d.]+)`, "g"))].map(([, time]) => Number(time));
  const ends = times("silence_end");
  return times("silence_start").flatMap((start, index) => {
    const end = ends[index];
    return end === undefined ? [] : [{ start, end }];
  });
}

async function speak(key: string, text: string) {
  const response = await fetch(
    `${api}/text-to-speech/${scheila}/with-timestamps?output_format=mp3_44100_128`,
    {
      method: "POST",
      headers: { "xi-api-key": key, "content-type": "application/json" },
      body: JSON.stringify({ text, model_id: "eleven_v4", language_code: "pt" }),
    },
  );
  if (!response.ok) throw new Error(`ElevenLabs ${response.status}: ${await response.text()}`);
  return (await response.json()) as { audio_base64: string; alignment: Alignment };
}

if (import.meta.main) {
  const [script, name] = process.argv.slice(2);
  if (!script || !name) throw new Error("node src/voice.ts <script.txt> <name in public/>");
  const key = readFileSync(0, "utf8").trim();
  const lines = readFileSync(script, "utf8")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const { audio_base64, alignment } = await speak(key, lines.map(pronounced).join(separator));
  const out = join(import.meta.dirname, "../public", name);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(`${out}.mp3`, audio_base64, "base64");
  const spoken = cutLines(lines, alignment, silencesIn(`${out}.mp3`));
  writeFileSync(`${out}.json`, `${JSON.stringify(spoken, null, 2)}\n`);
  console.log(`${out}.mp3, ${spoken.at(-1)?.end.toFixed(1)} s`);
}
