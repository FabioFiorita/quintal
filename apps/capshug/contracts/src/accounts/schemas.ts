import { z } from "zod";
import { deviceLanguages } from "../reminders/schemas.ts";

export const appOpenedSchema = z.object({
  language: z
    .enum(deviceLanguages)
    .describe("The app's language, used for the emails sent to an account nobody opens."),
});

export type AppOpened = z.infer<typeof appOpenedSchema>;
