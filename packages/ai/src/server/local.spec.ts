import { createLocalAiModel } from "./local.ts";
import { testAiModel } from "../models/testing.ts";

testAiModel("the local model", () => {
  const local = createLocalAiModel();
  return {
    model: local.model,
    answer: (output) => local.answer(output),
    breakDown: () => {
      local.unreachable = true;
    },
    sent: () =>
      local.requests.map(({ instructions, prompt, images }) => ({
        instructions,
        prompt,
        images: [...(images ?? [])],
      })),
  };
});
