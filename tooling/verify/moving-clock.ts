const day = 86_400_000;
const units = { m: 60_000, h: 3_600_000, d: day } as const;

/** Reads a new time: an ISO date, "now", or a step such as +3d, -2h or +15m from the time given. */
export function timeAsked(asked: string, from: number, real: number) {
  if (asked === "now") return real;
  const step = /^([+-]\d+)([mhd])$/.exec(asked);
  if (step) return from + Number(step[1]) * units[step[2] as keyof typeof units];
  const at = Date.parse(asked);
  if (Number.isNaN(at))
    throw new Error("Use clock <2026-03-01T08:00-03:00 | +3d | -2h | +15m | now>.");
  return at;
}

/** Moves this process's clock and lets it run on from there, so sessions, trials and schedules all agree. */
export function movingClock() {
  const RealDate = Date;
  let ahead = 0;
  const now = () => RealDate.now() + ahead;
  globalThis.Date = new Proxy(RealDate, {
    construct: (target, args: ConstructorParameters<typeof Date>, asked) =>
      Reflect.construct(target, args.length > 0 ? args : [now()], asked) as Date,
    apply: () => new RealDate(now()).toString(),
    get: (target, key, receiver) =>
      key === "now" ? now : (Reflect.get(target, key, receiver) as unknown),
  });
  return {
    move(asked: string) {
      ahead = timeAsked(asked, now(), RealDate.now()) - RealDate.now();
    },
    read: () => new RealDate(now()).toISOString(),
  };
}
