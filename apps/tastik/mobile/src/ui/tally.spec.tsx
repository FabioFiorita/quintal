import {
  forgetRecordedTimings,
  recordedTimings,
  setReducedMotion,
} from "@quintal/mobile-testing/react-native-reanimated";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { afterEach, describe, expect, test } from "vitest";
import { TallyDrawing } from "./tally.tsx";

const lines = () => [...document.querySelectorAll("line")];

describe("the tally while the first list is set up", () => {
  const { render } = useScreenRoot();

  afterEach(() => {
    setReducedMotion(false);
    forgetRecordedTimings();
  });

  test("draws four strokes one after another, then the slash, and ends whole", async () => {
    render(<TallyDrawing />);
    await expect.poll(() => recordedTimings.map(({ delay }) => delay)).toEqual([0, 300, 600, 900, 1200]);
    expect(lines()).toHaveLength(5);
    for (const line of lines()) expect(line.getAttribute("stroke-dashoffset")).toBe("0");
  });

  test("appears whole at once, with nothing moving, for people who asked the phone for reduced motion", async () => {
    setReducedMotion(true);
    render(<TallyDrawing />);
    await expect.poll(() => lines().length).toBe(5);
    for (const line of lines()) expect(line.getAttribute("stroke-dashoffset")).toBe("0");
    expect(recordedTimings).toEqual([]);
  });
});
