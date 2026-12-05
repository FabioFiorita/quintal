import { expect, test } from "vitest";
import type { FileSharing, SharedFile } from "./share.ts";

interface Recorder {
  sharing: FileSharing;
  shared(): readonly SharedFile[];
}

const report = (text: string) => new TextEncoder().encode(`%PDF-1.7\n${text}\n%%EOF`);

export function testFileSharing(create: () => Recorder | Promise<Recorder>) {
  test("shares a file with its name, type and bytes", async () => {
    const recorder = await create();
    await recorder.sharing.share({
      name: "capshug-report.pdf",
      type: "application/pdf",
      bytes: report("week"),
    });
    expect(recorder.shared()).toEqual([
      { name: "capshug-report.pdf", type: "application/pdf", bytes: report("week") },
    ]);
  });

  test("sharing the same name again shares the new bytes", async () => {
    const recorder = await create();
    const file = { name: "capshug-report.pdf", type: "application/pdf" };
    await recorder.sharing.share({ ...file, bytes: report("a long month of doses") });
    await recorder.sharing.share({ ...file, bytes: report("year") });
    expect(recorder.shared().map(({ bytes }) => new TextDecoder().decode(bytes))).toEqual([
      "%PDF-1.7\na long month of doses\n%%EOF",
      "%PDF-1.7\nyear\n%%EOF",
    ]);
  });
}
