import type { Topic } from "@porcelain/contracts";

export const storyLine = ({ story }: Pick<Topic, "story">) =>
  [story?.why, story?.now].filter(Boolean).join(" ");
