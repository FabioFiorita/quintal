const achievementTargets = {
  onTimeTotal: [10, 25, 50, 100, 200, 300, 400, 500, 1000],
  onTimeStreak: [3, 7, 14, 30, 60, 90, 180, 365],
  takenTotal: [10, 25, 50, 100, 200, 300, 400, 500, 1000],
} as const;

export type AchievementTrack = keyof typeof achievementTargets;

export const achievementTracks = Object.keys(achievementTargets) as AchievementTrack[];

export type Badge = {
  [Track in AchievementTrack]: `${Track}${(typeof achievementTargets)[Track][number]}`;
}[AchievementTrack];

export const badgeTargets = achievementTracks.flatMap((track) =>
  achievementTargets[track].map((target: number) => ({
    badge: `${track}${target}` as Badge,
    track,
    target,
  })),
);

export const badges = badgeTargets.map(({ badge }) => badge) as [Badge, ...Badge[]];
