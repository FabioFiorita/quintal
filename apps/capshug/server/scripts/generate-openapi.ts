import { writeFile } from "node:fs/promises";
import { URL } from "node:url";
import { openApiDocument } from "../src/app.ts";

await writeFile(
  new URL("../openapi.json", import.meta.url),
  JSON.stringify(openApiDocument(), null, 2) + "\n",
);
