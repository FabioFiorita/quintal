import {
  forgetRecordedTimings,
  recordedTimings,
  setReducedMotion,
} from "@quintal/mobile-testing/react-native-reanimated";
import { useScreenRoot } from "@quintal/mobile-testing/screen";
import { afterEach, describe, expect, test } from "vitest";
import { CapsuleHeart } from "./capsule-heart.tsx";

const capsules = () => [...document.querySelectorAll("[data-style]")];
const pose = (capsule: Element) => JSON.parse(capsule.getAttribute("data-style") ?? "null");
const together = [
  { transform: [{ translateX: 0 }, { rotate: "0deg" }] },
  { transform: [{ translateX: 0 }, { rotate: "0deg" }] },
];

describe("the capsule-heart on Capshug's welcome", () => {
  const { render } = useScreenRoot();

  afterEach(() => {
    setReducedMotion(false);
    forgetRecordedTimings();
  });

  test("brings the two capsules together once, and ends as one heart", async () => {
    render(<CapsuleHeart />);
    await expect.poll(() => recordedTimings).toEqual([{ to: 1, delay: 0, duration: 700 }]);
    expect(capsules().map((capsule) => pose(capsule)[1])).toEqual(together);
    expect(document.querySelectorAll("svg")).toHaveLength(2);
  });

  test("shows the finished heart at once, with nothing moving, for people who asked the phone for reduced motion", async () => {
    setReducedMotion(true);
    render(<CapsuleHeart />);
    await expect.poll(() => capsules().length).toBe(2);
    expect(capsules().map((capsule) => pose(capsule)[1])).toEqual(together);
    expect(recordedTimings).toEqual([]);
  });
});
