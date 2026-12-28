import { mediaSides, type MediaSide } from "@porcelain/contracts/rules";
import { cn } from "cn";
import { useRef, useState } from "react";
import { Button, IconButton } from "./button.tsx";
import { PauseIcon, PlayIcon } from "./icons.ts";
import { Segments } from "./segments.tsx";

export interface Recording {
  readonly src: string;
  readonly poster: string | undefined;
  readonly look: string;
}

export interface TwinWords {
  readonly before: string;
  readonly after: string;
  readonly side: string;
  readonly play: string;
  readonly pause: string;
  readonly position: string;
  readonly speed: string;
  readonly missing: string;
  readonly layout: string;
  readonly beside: string;
  readonly stacked: string;
}

export const twinLayouts = ["beside", "stacked"] as const;
type TwinLayout = (typeof twinLayouts)[number];

const enoughToPlay = 3;
const drift = 0.2;

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

const furthest = (videos: readonly HTMLVideoElement[]) =>
  videos.reduce((far, video) => ((video.duration || 0) > (far.duration || 0) ? video : far));

export function TwinPlayer({
  recordings,
  layout,
  onLayout,
  words,
}: {
  recordings: Readonly<Partial<Record<MediaSide, Recording>>>;
  layout: TwinLayout | "one";
  onLayout: ((layout: TwinLayout) => void) | undefined;
  words: TwinWords;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);
  const [rate, setRate] = useState(1);
  const [shown, setShown] = useState<MediaSide>("after");

  const narrow = layout === "one";

  const videos = () => [...(stage.current?.querySelectorAll("video") ?? [])];

  const seek = (to: number) => {
    setTime(to);
    for (const video of videos()) video.currentTime = Math.min(to, video.duration || to);
  };

  const startTogether = () => {
    const waiting = videos().filter((video) => !video.ended);
    if (waiting.some((video) => video.readyState < enoughToPlay)) return;
    for (const video of waiting) {
      video.playbackRate = rate;
      void video.play().catch(() => setPlaying(false));
    }
  };

  const toggle = () => {
    if (playing) {
      for (const video of videos()) video.pause();
      setPlaying(false);
      return;
    }
    if (time >= length - 0.05) seek(0);
    setPlaying(true);
    startTogether();
  };

  const hold = () => {
    if (!playing) return;
    for (const video of videos()) video.pause();
  };

  const keepTogether = () => {
    const all = videos();
    const lead = furthest(all);
    setTime(lead.currentTime);
    for (const video of all) {
      const target = Math.min(lead.currentTime, video.duration || 0);
      if (!video.ended && !video.seeking && Math.abs(video.currentTime - target) > drift)
        video.currentTime = target;
    }
  };

  const changeRate = () => {
    const next = rate === 1 ? 2 : 1;
    setRate(next);
    for (const video of videos()) video.playbackRate = next;
  };

  return (
    <div className="flex h-full flex-col">
      {narrow ? (
        <div className="px-4 pt-3">
          <Segments
            label={words.side}
            value={shown}
            onChange={setShown}
            options={mediaSides.map((side) => ({ value: side, label: words[side] }))}
            className="w-full"
          />
        </div>
      ) : null}
      <div
        ref={stage}
        className={cn(
          "grid min-h-0 flex-1 gap-x-5 p-4",
          layout === "one" && "grid-rows-1",
          layout === "beside" && "grid-cols-2 grid-rows-[auto_minmax(0,1fr)]",
          layout === "stacked" && "grid-rows-2 gap-y-3",
        )}
      >
        {mediaSides.map((side) => {
          const recording = recordings[side];
          return (
            <figure
              key={side}
              className={cn(
                "min-h-0",
                layout === "beside" ? "row-span-2 grid grid-rows-subgrid gap-0" : "flex flex-col",
                narrow && "col-start-1 row-start-1",
                narrow && side !== shown && "invisible",
              )}
            >
              <figcaption className="pb-3 text-sm">
                {narrow ? null : <span className="block font-semibold">{words[side]}</span>}
                <span className="text-muted-foreground">{recording?.look ?? words.missing}</span>
              </figcaption>
              {recording ? (
                <div className="flex min-h-0 flex-1 justify-center">
                  <video
                    src={recording.src}
                    poster={recording.poster}
                    aria-label={recording.look || words[side]}
                    preload="auto"
                    playsInline
                    muted
                    onLoadedMetadata={() => setLength(furthest(videos()).duration || 0)}
                    onCanPlay={() => {
                      if (playing) startTogether();
                    }}
                    onWaiting={hold}
                    onTimeUpdate={keepTogether}
                    onEnded={() => {
                      if (videos().every((video) => video.ended)) setPlaying(false);
                    }}
                    className="max-h-full max-w-full self-start rounded-xl border border-edge bg-sunk"
                  />
                </div>
              ) : null}
            </figure>
          );
        })}
      </div>
      <div className="flex h-13 shrink-0 items-center gap-3 border-t px-4">
        <IconButton
          label={playing ? words.pause : words.play}
          variant="default"
          onClick={toggle}
          className="text-primary-foreground hover:bg-primary/85 hover:text-primary-foreground"
        >
          {playing ? <PauseIcon className="fill-current" /> : <PlayIcon className="fill-current" />}
        </IconButton>
        <input
          type="range"
          aria-label={words.position}
          aria-valuetext={clock(time)}
          min={0}
          max={length || 1}
          step={0.05}
          value={Math.min(time, length || 1)}
          onChange={(event) => seek(Number(event.currentTarget.value))}
          className="h-7 flex-1 cursor-pointer accent-foreground"
        />
        <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
          {clock(time)} / {clock(length)}
        </span>
        <Button compact variant="ghost" aria-label={words.speed} onClick={changeRate}>
          {rate}×
        </Button>
        {onLayout && layout !== "one" ? (
          <Segments
            label={words.layout}
            value={layout}
            onChange={onLayout}
            options={twinLayouts.map((one) => ({ value: one, label: words[one] }))}
          />
        ) : null}
      </div>
    </div>
  );
}
