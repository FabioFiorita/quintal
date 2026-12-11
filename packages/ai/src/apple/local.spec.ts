import { createLocalAppleModel } from "./local.ts";
import { testAppleModel } from "./testing.ts";

testAppleModel("the local Apple model", () => {
  const local = createLocalAppleModel();
  return {
    model: local.model,
    answer: (output) => local.answer(output),
    breakDown: () => local.breakDown(),
    setAvailable: (available) => local.setAvailable(available),
    sent: () =>
      local.requests.map(({ instructions, prompt, images }) => ({
        instructions,
        prompt,
        images: [...(images ?? [])],
      })),
  };
});
