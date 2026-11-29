import { RuleTester } from "oxlint/plugins-dev";
import { describe, it } from "vitest";
import { imports } from "./frontend-boundaries.ts";

RuleTester.describe = describe;
RuleTester.it = it;

new RuleTester().run("frontend boundaries", imports, {
  valid: [
    {
      filename: "/repo/apps/example/web/src/ui/button.ts",
      code: 'import "@ui-sdk/react/button";',
    },
    {
      filename: "/repo/apps/example/mobile/src/ui/hooks/measure.ts",
      code: 'import { useLayoutEffect } from "react";',
    },
  ],
  invalid: [
    {
      filename: "/repo/apps/example/web/src/routes/index.tsx",
      code: 'import { useEffect as sync } from "react";',
      errors: [{ message: /useSyncExternalStore/ }],
    },
    {
      filename: "/repo/apps/example/mobile/src/ui/button.ts",
      code: 'import { useCallback } from "react";',
      errors: [{ message: /React Compiler/ }],
    },
    {
      filename: "/repo/apps/example/web/src/routes/index.tsx",
      code: 'const icon = import("lucide-react");',
      errors: [{ message: /src\/ui/ }],
    },
  ],
});
