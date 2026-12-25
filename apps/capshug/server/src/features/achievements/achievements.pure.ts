import type {
  Achievements,
  AchievementTrack,
  Badge,
  EarnedBadge,
  TrackProgress,
} from "@capshug/contracts";
import { badgeTargets } from "@capshug/contracts/rules";

export type AchievementCounts = Record<AchievementTrack, number>;

export function badgesReached(counts: AchievementCounts): Badge[] {
  return badgeTargets
    .filter(({ track, target }) => counts[track] >= target)
    .map(({ badge }) => badge);
}

function progressOf(
  earned: ReadonlySet<Badge>,
  track: AchievementTrack,
  current: number,
): TrackProgress {
  const next = badgeTargets
    .filter((target) => target.track === track && !earned.has(target.badge))
    .sort((a, b) => a.target - b.target)[0];
  return { current, next: next ? { badge: next.badge, target: next.target } : null };
}

export function achievementsOf(
  counts: AchievementCounts,
  earned: readonly EarnedBadge[],
): Achievements {
  const order = new Map(badgeTargets.map(({ badge }, index) => [badge, index]));
  const known = earned.filter(({ badge }) => order.has(badge));
  const earnedBadges = new Set(known.map(({ badge }) => badge));
  return {
    earned: [...known].sort(
      (a, b) =>
        a.earnedAt.localeCompare(b.earnedAt) ||
        (order.get(a.badge) ?? 0) - (order.get(b.badge) ?? 0),
    ),
    progress: {
      onTimeTotal: progressOf(earnedBadges, "onTimeTotal", counts.onTimeTotal),
      onTimeStreak: progressOf(earnedBadges, "onTimeStreak", counts.onTimeStreak),
      takenTotal: progressOf(earnedBadges, "takenTotal", counts.takenTotal),
    },
  };
}
