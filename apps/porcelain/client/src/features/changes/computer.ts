import { useComputerWith } from "../account/account.ts";
import { useTopic } from "../topics/topics.ts";

export const useIsComputerOff = (topicId: string) =>
  useComputerWith(useTopic(topicId).data?.topic.projectId)?.online === false;
