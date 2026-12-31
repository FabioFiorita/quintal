import type { RegisterPhone } from "@porcelain/contracts";
import { useQuery } from "@tanstack/react-query";
import { keys } from "../../keys.ts";
import { usePorcelainClient } from "../../product.ts";

const anHour = 60 * 60_000;

interface ThisPhone extends Pick<RegisterPhone, "language"> {
  readonly isAllowed: boolean;
  readonly readToken: () => Promise<string | null>;
}

export function useRegisteredPhone({ language, isAllowed, readToken }: ThisPhone) {
  const client = usePorcelainClient();
  return useQuery({
    queryKey: keys.phone(language),
    queryFn: async () => {
      const pushToken = await readToken();
      if (pushToken !== null) await client.registerPhone({ pushToken, language });
      return pushToken !== null;
    },
    enabled: isAllowed,
    staleTime: anHour,
    refetchOnWindowFocus: true,
  });
}
