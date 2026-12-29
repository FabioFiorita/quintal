import { checkRelease } from "../../../../tooling/release/mac-check.ts";

await checkRelease({ name: "Tastik", image: "Tastik", scheme: "tastik" }, process.argv[2]);
