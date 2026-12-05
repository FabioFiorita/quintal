export type AchievementTrack = "onTimeTotal" | "onTimeStreak" | "takenTotal";

export type AchievementCounts = Record<AchievementTrack, number>;

export interface BadgeTarget<Badge extends string> {
  badge: Badge;
  track: AchievementTrack;
  target: number;
}

export interface EarnedBadge<Badge extends string> {
  badge: Badge;
  earnedAt: string;
}

export interface TrackProgress<Badge extends string> {
  current: number;
  next: { badge: Badge; target: number } | null;
}

export interface Achievements<Badge extends string> {
  earned: EarnedBadge<Badge>[];
  progress: Record<AchievementTrack, TrackProgress<Badge>>;
}

export function badgesReached<Badge extends string>(
  targets: readonly BadgeTarget<Badge>[],
  counts: AchievementCounts,
): Badge[] {
  return targets.filter(({ track, target }) => counts[track] >= target).map(({ badge }) => badge);
}

function progressOf<Badge extends string>(
  targets: readonly BadgeTarget<Badge>[],
  earned: ReadonlySet<Badge>,
  track: AchievementTrack,
  current: number,
): TrackProgress<Badge> {
  const next = targets
    .filter((target) => target.track === track && !earned.has(target.badge))
    .sort((a, b) => a.target - b.target)[0];
  return { current, next: next ? { badge: next.badge, target: next.target } : null };
}

export function achievementsOf<Badge extends string>(
  targets: readonly BadgeTarget<Badge>[],
  counts: AchievementCounts,
  earned: readonly EarnedBadge<Badge>[],
): Achievements<Badge> {
  const order = new Map(targets.map(({ badge }, index) => [badge, index]));
  const known = earned.filter(({ badge }) => order.has(badge));
  const earnedBadges = new Set(known.map(({ badge }) => badge));
  return {
    earned: [...known].sort(
      (a, b) =>
        a.earnedAt.localeCompare(b.earnedAt) ||
        (order.get(a.badge) ?? 0) - (order.get(b.badge) ?? 0),
    ),
    progress: {
      onTimeTotal: progressOf(targets, earnedBadges, "onTimeTotal", counts.onTimeTotal),
      onTimeStreak: progressOf(targets, earnedBadges, "onTimeStreak", counts.onTimeStreak),
      takenTotal: progressOf(targets, earnedBadges, "takenTotal", counts.takenTotal),
    },
  };
}
