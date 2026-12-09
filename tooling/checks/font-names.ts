import { readFileSync } from "node:fs";
import { basename } from "node:path";

export const fontNameIds = { family: 1, postScript: 6, typographicFamily: 16 } as const;

export function fontName(file: URL, id: number): string | undefined {
  const font = readFileSync(file);
  const tables = font.readUInt16BE(4);
  for (let table = 0; table < tables; table += 1) {
    const entry = 12 + table * 16;
    if (font.toString("latin1", entry, entry + 4) !== "name") continue;
    const start = font.readUInt32BE(entry + 8);
    const strings = start + font.readUInt16BE(start + 4);
    for (let record = 0; record < font.readUInt16BE(start + 2); record += 1) {
      const at = start + 6 + record * 12;
      if (font.readUInt16BE(at + 6) !== id) continue;
      const offset = strings + font.readUInt16BE(at + 10);
      const text = Buffer.from(font.subarray(offset, offset + font.readUInt16BE(at + 8)));
      return font.readUInt16BE(at) === 1
        ? text.toString("latin1")
        : text.swap16().toString("utf16le");
    }
  }
  return undefined;
}

export function familyName(file: URL): string | undefined {
  return fontName(file, fontNameIds.typographicFamily) ?? fontName(file, fontNameIds.family);
}

export function paywallFontProblems(options: {
  family: string;
  files: readonly string[];
  androidFonts: readonly unknown[];
  base: URL;
}): string[] {
  return options.files.flatMap((file) => {
    const url = new URL(file, options.base);
    const postScript = fontName(url, fontNameIds.postScript);
    return [
      ...(options.androidFonts.includes(file)
        ? []
        : [
            `${file} isn't in expo-font's android.fonts, so it never reaches the app's assets/fonts.`,
          ]),
      ...(familyName(url) === options.family ? [] : [`${file} isn't a ${options.family} font.`]),
      ...(basename(file, ".ttf") === postScript
        ? []
        : [
            `${file} must be named ${postScript}.ttf. RevenueCat's Android paywall looks for assets/fonts/<PostScript name>.ttf and otherwise downloads the font, so a new person's first paywall shows the system font.`,
          ]),
    ];
  });
}
