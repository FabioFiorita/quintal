import { describe } from "vitest";
import { createLocalPhotos } from "./local.ts";
import { testPhotoPicker } from "./testing.ts";

describe("local photo picker", () => {
  testPhotoPicker(() => createLocalPhotos());
});
