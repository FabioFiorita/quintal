export type Tone = "good" | "waiting" | "quiet";

const looks: Record<Tone, string> = {
  good: "bg-celadon ring-3 ring-celadon/20",
  waiting: "bg-amber ring-3 ring-amber/20",
  quiet: "bg-groove",
};

export const StatusDot = ({ tone }: { tone: Tone }) => (
  <span aria-hidden="true" className={`size-2 rounded-full transition-colors ${looks[tone]}`} />
);
