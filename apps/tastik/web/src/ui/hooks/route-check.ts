import { useRouter } from "@tanstack/react-router";
import { useEffect } from "react";

export function useRouteCheckWhen(changed: boolean) {
  const router = useRouter();
  useEffect(() => {
    if (changed) void router.invalidate();
  }, [changed, router]);
}
