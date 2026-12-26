import { expect, test } from "vitest";
import { readWrangler } from "./deploy.ts";
import { products } from "./products.ts";

test.each(products)(
  "only %s's production server sends email through Resend; the others keep it in their database",
  (product) => {
    const local = readWrangler(new URL(`../../apps/${product}/server/`, import.meta.url));
    const email = ({ vars, secrets }: typeof local = {}) => ({
      keeps: vars?.KEEP_EMAILS === "true",
      needsResend: secrets?.required?.includes("RESEND_API_KEY") ?? false,
    });
    expect({
      local: email(local),
      development: email(local.env?.development),
      production: email(local.env?.production),
    }).toEqual({
      local: { keeps: true, needsResend: false },
      development: { keeps: true, needsResend: false },
      production: { keeps: false, needsResend: true },
    });
  },
);
