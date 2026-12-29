import { clock, changeSides, type ChangeSide } from "@porcelain/contracts/rules";
import { Empty, EmptyDescription } from "@quintal/ui/shadcn/empty";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import { Slider } from "@quintal/ui/shadcn/slider";
import { cn } from "cn";
import { type Ref, useImperativeHandle, useRef, useState } from "react";
import { Button, IconButton } from "./button.tsx";
import { CircleAlertIcon, PauseIcon, PlayIcon } from "./icons.ts";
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
  readonly failed: string;
  readonly retry: string;
  readonly layout: string;
  readonly beside: string;
  readonly stacked: string;
}

export interface TwinControls {
  readonly pause: () => number;
  readonly playFrom: (seconds: number) => void;
}

export const twinLayouts = ["beside", "stacked"] as const;
type TwinLayout = (typeof twinLayouts)[number];

const enoughToPlay = 3;
const drift = 0.2;

const lengthOf = (video: HTMLVideoElement) => video.duration || 0;

const furthest = (videos: readonly HTMLVideoElement[]) =>
  videos.toSorted((one, other) => lengthOf(other) - lengthOf(one))[0];

export function TwinPlayer({
  ref,
  recordings,
  layout,
  onLayout,
  onRetry,
  words,
}: {
  ref: Ref<TwinControls>;
  recordings: Readonly<Partial<Record<ChangeSide, Recording>>>;
  layout: TwinLayout | "one";
  onLayout: ((layout: TwinLayout) => void) | undefined;
  onRetry: () => Promise<unknown>;
  words: TwinWords;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);
  const [rate, setRate] = useState(1);
  const [shown, setShown] = useState<ChangeSide>("after");
  const [failed, setFailed] = useState<readonly ChangeSide[]>([]);

  const narrow = layout === "one";

  const playable = changeSides.some((side) => recordings[side] && !failed.includes(side));

  const videos = () =>
    [...(stage.current?.querySelectorAll("video") ?? [])].filter(({ error }) => error === null);

  const measure = () => {
    const longest = furthest(videos());
    if (longest) setLength(lengthOf(longest));
  };

  const giveUpOn = (side: ChangeSide) => {
    setFailed((sides) => [...sides, side]);
    measure();
    if (videos().length === 0) setPlaying(false);
    else if (playing) startTogether();
  };

  const retry = async (side: ChangeSide) => {
    await onRetry();
    setFailed((sides) => sides.filter((one) => one !== side));
  };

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

  const pause = () => {
    for (const video of videos()) video.pause();
    setPlaying(false);
    return furthest(videos())?.currentTime ?? 0;
  };

  const playFrom = (seconds: number) => {
    seek(seconds);
    setPlaying(true);
    startTogether();
  };

  useImperativeHandle(ref, () => ({ pause, playFrom }));

  const toggle = () => {
    if (playing) pause();
    else playFrom(time >= length - 0.05 ? 0 : time);
  };

  const hold = () => {
    if (!playing) return;
    for (const video of videos()) video.pause();
  };

  const keepTogether = () => {
    const all = videos();
    const lead = furthest(all);
    if (!lead) return;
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
            options={changeSides.map((side) => ({ value: side, label: words[side] }))}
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
        {changeSides.map((side) => {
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
              {recording && failed.includes(side) ? (
                <Failed words={words} name={words[side]} onRetry={() => retry(side)} />
              ) : null}
              {recording && !failed.includes(side) ? (
                <div className="flex min-h-0 flex-1 justify-center">
                  <video
                    src={recording.src}
                    poster={recording.poster}
                    aria-label={recording.look || words[side]}
                    preload="auto"
                    playsInline
                    muted
                    onLoadedMetadata={(event) => {
                      measure();
                      const video = event.currentTarget;
                      if (time > 0) video.currentTime = Math.min(time, video.duration || time);
                    }}
                    onError={() => giveUpOn(side)}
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
          disabled={!playable}
          className="text-primary-foreground hover:bg-primary/85 hover:text-primary-foreground"
        >
          {playing ? <PauseIcon className="fill-current" /> : <PlayIcon className="fill-current" />}
        </IconButton>
        <Field className="flex-1">
          <FieldLabel className="sr-only">{words.position}</FieldLabel>
          <Slider
            min={0}
            max={length || 1}
            step={0.05}
            format={clock}
            value={[Math.min(time, length || 1)]}
            onValueChange={(next) => seek([next].flat()[0] ?? 0)}
            className="[&_[data-slot=slider-track]]:h-1.5 [&_[data-slot=slider-track]]:bg-edge"
          />
        </Field>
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

function Failed({
  words,
  name,
  onRetry,
}: {
  words: TwinWords;
  name: string;
  onRetry: () => Promise<unknown>;
}) {
  const [trying, setTrying] = useState(false);
  return (
    <Empty
      role="status"
      className="aspect-video flex-none gap-3 self-start rounded-xl border border-solid border-edge bg-sunk p-4"
    >
      <EmptyDescription className="flex items-center gap-2 text-foreground">
        <CircleAlertIcon aria-hidden="true" className="size-4 shrink-0 text-amber-ink" />
        {words.failed}
      </EmptyDescription>
      <Button
        compact
        aria-label={`${words.retry}: ${name}`}
        loading={trying}
        onClick={() => {
          setTrying(true);
          void onRetry().finally(() => setTrying(false));
        }}
      >
        {words.retry}
      </Button>
    </Empty>
  );
}
