import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export interface Line {
  line: string;
  start: number;
  end: number;
}

interface Word {
  text: string;
  start: number;
  end: number;
}

interface Silence {
  start: number;
  end: number;
}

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
  words: readonly Word[],
  silences: readonly Silence[],
): Line[] {
  const sent = lines.map((line) => pronounced(line).split(/\s+/));
  if (sent.flat().join(" ") !== words.map(({ text }) => text).join(" "))
    throw new Error("The words are not the ones in the script. Send the text this script prints.");
  let from = 0;
  const estimated = lines.map((line, index) => {
    const said = words.slice(from, from + (sent[index]?.length ?? 0));
    from += said.length;
    return { line, start: said[0]?.start ?? 0, end: said.at(-1)?.end ?? 0 };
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

if (import.meta.main) {
  const [script, name] = process.argv.slice(2);
  if (!script) throw new Error("node src/voice.ts <script.txt> [name in public/]");
  const lines = readFileSync(script, "utf8")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  if (name) {
    const out = join(import.meta.dirname, "../public", name);
    const words = JSON.parse(readFileSync(0, "utf8")) as Word[];
    const spoken = cutLines(lines, words, silencesIn(`${out}.mp3`));
    writeFileSync(`${out}.json`, `${JSON.stringify(spoken, null, 2)}\n`);
    console.log(`${out}.json, ${spoken.at(-1)?.end.toFixed(1)} s`);
  } else {
    console.log(lines.map(pronounced).join("\n\n"));
  }
}
