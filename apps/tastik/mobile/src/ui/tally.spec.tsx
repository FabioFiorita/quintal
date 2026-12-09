import {
  forgetRecordedTimings,
  recordedTimings,
  setReducedMotion,
} from "@quintal/mobile-testing/react-native-reanimated";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { afterEach, describe, expect, test } from "vitest";
import { Tally } from "./tally.tsx";

const lines = () => [...document.querySelectorAll("line")];
const offsets = () => lines().map((line) => line.getAttribute("stroke-dashoffset"));

describe("the tally on a list in the first run", () => {
  const { render } = useScreenRoot();

  afterEach(() => {
    setReducedMotion(false);
    forgetRecordedTimings();
  });

  test("draws four strokes and the slash, and ends whole", async () => {
    render(<Tally count={5} />);
    await expect.poll(() => recordedTimings.length).toBe(5);
    await expect.poll(offsets).toEqual(["0", "0", "0", "0", "0"]);
  });

  test("appears whole at once, with nothing moving, for people who asked the phone for reduced motion", async () => {
    setReducedMotion(true);
    render(<Tally count={5} />);
    await expect.poll(offsets).toEqual(["0", "0", "0", "0", "0"]);
    expect(recordedTimings).toEqual([]);
  });
});
