export const chapterMilestones = [50, 200, 500, 1000] as const;
export const partsOfDay = ["morning", "afternoon", "evening", "night"] as const;

export type ChapterMilestone = (typeof chapterMilestones)[number];
export type PartOfDay = (typeof partsOfDay)[number];
