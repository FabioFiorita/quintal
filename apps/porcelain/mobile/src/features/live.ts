import { useLiveUpdates } from "@porcelain/client";
import { useGlobalSearchParams } from "expo-router";
import { queries } from "../machine.ts";

export const useLive = () =>
  useLiveUpdates(queries, useGlobalSearchParams<{ topicId?: string }>().topicId);
