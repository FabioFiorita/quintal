import {
  forgetRecordedTimings,
  recordedTimings,
  setReducedMotion,
} from "@quintal/mobile-testing/react-native-reanimated";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { afterEach, describe, expect, test } from "vitest";
import { CapsuleHeart } from "./capsule-heart.tsx";

const capsules = () => [...document.querySelectorAll("g")];
const poses = () => capsules().map((capsule) => capsule.getAttribute("transform"));
const together = ["matrix(1 0 0 1 0 0)", "matrix(1 0 0 1 0 0)"];

describe("the capsule-heart on Capshug's welcome", () => {
  const { render } = useScreenRoot();

  afterEach(() => {
    setReducedMotion(false);
    forgetRecordedTimings();
  });

  test("brings the two capsules together once, and ends as one heart", async () => {
    render(<CapsuleHeart />);
    await expect.poll(() => recordedTimings).toEqual([{ to: 1, delay: 0, duration: 700 }]);
    await expect.poll(poses).toEqual(together);
    expect(document.querySelectorAll("svg")).toHaveLength(1);
  });

  test("shows the finished heart at once, with nothing moving, for people who asked the phone for reduced motion", async () => {
    setReducedMotion(true);
    render(<CapsuleHeart />);
    await expect.poll(poses).toEqual(together);
    expect(recordedTimings).toEqual([]);
  });
});
