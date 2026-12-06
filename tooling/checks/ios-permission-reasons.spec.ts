import { expect, test } from "vitest";
import { permissionReasons, untranslatedPermissionReasons } from "./ios-permission-reasons.ts";

const infoPlist = {
  CFBundleDisplayName: "Tastik",
  NSCameraUsageDescription: "Tastik attaches the photos you take to your list items.",
  NSMicrophoneUsageDescription: "Tastik listens while you dictate an item.",
};

test("reads only the usage descriptions iOS shows in permission prompts", () => {
  expect(Object.keys(permissionReasons(infoPlist))).toEqual([
    "NSCameraUsageDescription",
    "NSMicrophoneUsageDescription",
  ]);
});

test("passes when every prompt has its own translation", () => {
  const ios = {
    NSCameraUsageDescription: "O Tastik anexa as fotos que você tirar.",
    NSMicrophoneUsageDescription: "O Tastik ouve enquanto você dita.",
  };
  expect(
    untranslatedPermissionReasons({ ios: { infoPlist }, locales: { "pt-BR": { ios } } }, "pt-BR"),
  ).toEqual([]);
});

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

test("refuses a locale file path, because Expo only warns when the file is missing or broken", () => {
  expect(
    untranslatedPermissionReasons(
      { ios: { infoPlist }, locales: { "pt-BR": "./locales/pt-BR.json" } },
      "pt-BR",
    ),
  ).toEqual([expect.stringContaining('locales["pt-BR"] must be an object in app.config.ts')]);
});
