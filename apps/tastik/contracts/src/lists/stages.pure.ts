export const stages = ["todo", "doing", "done"] as const;

export type Stage = (typeof stages)[number];

export function stageAfter(stage: Stage): Stage | undefined {
  return stage === "done" ? undefined : stages[stages.indexOf(stage) + 1];
}
