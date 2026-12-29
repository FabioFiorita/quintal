import { createHmac } from "node:crypto";
import { later } from "../../access/secrets.ts";
import type { DaemonContext } from "../../context.ts";
import { joined } from "../../joined.ts";
import type { Link } from "../account/link-file.ts";

const hoursUntilSentAgain = 20;

export const isVideo = ({ headers }: Response) =>
  headers.get("content-type")?.startsWith("video/") ?? false;

export function createClips() {
  const sentUntil = new Map<string, string>();
  return async function addressOf(
    { token, now, account }: DaemonContext,
    { origin }: Link,
    visit: string,
    file: Response,
  ) {
    const type = file.headers.get("content-type") ?? "";
    const video = await file.arrayBuffer();
    const madeFor = (purpose: string) =>
      createHmac("sha256", token).update(`${purpose}\n`).update(Buffer.from(video)).digest("hex");
    const [clip, key] = [madeFor("clip"), madeFor("clip key")];
    await joined(sentUntil, clip, async () => {
      if ((sentUntil.get(clip) ?? "") > now()) return;
      await account.keepClip({ clip, key, type, video });
      sentUntil.set(clip, later(now(), hoursUntilSentAgain));
    });
    return `${origin}/api/clips/${clip}?${new URLSearchParams({ visit, key }).toString()}`;
  };
}

export function allowClips(headers: Headers, { origin }: Link) {
  const policy = headers.get("content-security-policy");
  headers.set("content-security-policy", `${policy}; media-src 'self' data: blob: ${origin}`);
}
