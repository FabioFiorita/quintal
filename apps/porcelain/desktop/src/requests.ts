import { z } from "zod";
import { appAddress } from "./window-rules.ts";

interface Frame {
  readonly url: string;
}

interface Asking {
  readonly sender: { readonly mainFrame: Frame };
  readonly senderFrame: Frame | null;
}

interface Channels {
  handle(channel: string, answer: (from: Asking, given: unknown) => unknown): void;
}

export const nothing = z.undefined();

export function answerPage<Input>(
  channels: Channels,
  channel: string,
  input: z.ZodType<Input>,
  answer: (input: Input) => unknown,
) {
  channels.handle(channel, ({ sender, senderFrame }, given) => {
    if (!senderFrame || senderFrame !== sender.mainFrame || !appAddress(senderFrame.url)) {
      throw new Error("Refused.");
    }
    return answer(input.parse(given));
  });
}
