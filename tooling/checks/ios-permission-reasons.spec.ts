import { expect, test } from "vitest";
import { untranslatedPermissionReasons } from "./ios-permission-reasons.ts";

const infoPlist = {
  CFBundleDisplayName: "Tastik",
  NSCameraUsageDescription: "Tastik attaches the photos you take to your list items.",
  NSMicrophoneUsageDescription: "Tastik listens while you dictate an item.",
};

test("names a missing, blank, untranslated or stale reason", () => {
  expect(
    untranslatedPermissionReasons(
      {
        ios: {
          infoPlist: { ...infoPlist, NSFaceIDUsageDescription: "Allow Tastik to use Face ID." },
        },
        locales: {
          "pt-BR": {
            ios: {
              NSMicrophoneUsageDescription: " ",
              NSFaceIDUsageDescription: "Allow Tastik to use Face ID.",
              NSContactsUsageDescription: "O Tastik lê seus contatos.",
            },
          },
        },
      },
      "pt-BR",
    ),
  ).toEqual([
    "NSCameraUsageDescription has no pt-BR reason, so iOS asks in English.",
    "NSMicrophoneUsageDescription has no pt-BR reason, so iOS asks in English.",
    "NSFaceIDUsageDescription's pt-BR reason is the English one.",
    "NSContactsUsageDescription has a pt-BR reason but the app never asks for it. Delete it.",
  ]);
});
