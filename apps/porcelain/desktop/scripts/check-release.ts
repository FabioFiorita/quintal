import { checkRelease } from "../../../../tooling/release/mac-check.ts";

await checkRelease(
  { name: "Porcelain 2", image: "Porcelain-2", scheme: "porcelain-v2" },
  process.argv[2],
);
