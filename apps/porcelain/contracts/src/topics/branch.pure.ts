import type { Topic } from "./schemas.ts";

export const onAnotherBranch = ({
  worktreePath,
  branch,
  checkedOutBranch,
}: Pick<Topic, "worktreePath" | "branch" | "checkedOutBranch">) =>
  worktreePath !== null && checkedOutBranch !== branch;
