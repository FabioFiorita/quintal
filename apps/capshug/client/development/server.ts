import { openCapshugSandbox } from "../src/sandbox.ts";
import {
  chapterWritingSchema,
  medicineReadingSchema,
  messageReadingSchema,
} from "@capshug/contracts";
import { openSandbox as openWith, type SandboxOverrides } from "@capshug/server/sandbox";
import type { Locale } from "@quintal/i18n/locales";
import type { SandboxSettings, SignedInSandbox } from "@quintal/api/sandbox/host";
import { sampleReadings, sampleReply } from "./drafts.ts";
import { addSampleMedicines, writeSampleRhythm } from "./medicines.ts";

const samplesStartedHoursAgo = 12;
const hour = 3_600_000;

const sentences = new Map<string, string[]>();

function pretendAi(): SandboxOverrides["answerAi"] {
  let photos = 0;
  return ({ schema, prompt }) => {
    if (schema === messageReadingSchema) return sampleReply(prompt);
    if (schema === medicineReadingSchema) return sampleReadings[photos++ % sampleReadings.length];
    if (schema === chapterWritingSchema) return { sentences: sentences.get(prompt) };
    return undefined;
  };
}

export function openSandbox(settings: SandboxSettings) {
  return openWith(settings, {
    answerAi: pretendAi(),
    onAccountEmail: ({ email, kind, link }) => console.info(`EMAIL ${email} ${kind} ${link}`),
  });
}

export async function openSamples(
  host: string,
  { language, timeZone, userAgent }: { language: Locale; timeZone: string; userAgent: string },
): Promise<SignedInSandbox> {
  const clock = { hoursBack: samplesStartedHoursAgo };
  const client = await openCapshugSandbox({
    host,
    newId: () => crypto.randomUUID(),
    timeZone: () => timeZone,
    language,
    userAgent,
    otherDevices: [
      {
        userAgent: "Capshug (iPad; iOS 18.2)",
        lastActiveAt: new Date(Date.now() - 72 * hour).toISOString(),
      },
    ],
    now: () => new Date(Date.now() - clock.hoursBack * hour).toISOString(),
  });
  await addSampleMedicines(client, language, clock);
  await writeSampleRhythm(client, language, (prompt, written) => sentences.set(prompt, written));
  return client.opened;
}
