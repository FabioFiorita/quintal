import { useLiveUpdates } from "@porcelain/client";
import { useQueryClient } from "@tanstack/react-query";
import { useParams } from "@tanstack/react-router";

export const useConnection = () =>
  useLiveUpdates(useQueryClient(), useParams({ strict: false }).topicId);
