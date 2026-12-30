import { useWhenReady } from "@quintal/ui/mobile";
import { useNavigation, useRouter } from "expo-router";
import { useState } from "react";
import type { ImportAnswer } from "../client/offer.ts";

export function useLeaveImport({
  offered,
  remember,
}: {
  offered: boolean;
  remember: (answer: ImportAnswer) => Promise<unknown>;
}) {
  const router = useRouter();
  const navigation = useNavigation();
  const [leaving, setLeaving] = useState(false);
  useWhenReady(leaving && !offered ? "left" : undefined, () => {
    const stack = navigation.getState();
    const importUnder = stack?.routes[stack.index - 1]?.name === "import";
    if (router.canGoBack() && !importUnder) return router.back();
    if (importUnder) router.dismissAll();
    router.replace("/");
  });
  return {
    leaving,
    leave: (answer: ImportAnswer) => {
      setLeaving(true);
      void remember(answer);
    },
  };
}
