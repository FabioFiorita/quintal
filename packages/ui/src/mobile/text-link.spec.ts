import { expectTypeOf, test } from "vitest";
import type { TextFieldProps } from "./text-field.tsx";
import type { TextLinkProps } from "./text-link.tsx";

const field = { label: "Password", value: "", onChange: (_value: string) => undefined };
const forgotPassword = { label: "Forgot password?", onPress: () => undefined };

test("a text link only opens a page in the app or a web address, so no action can look like a link", () => {
  expectTypeOf<{ label: string; href: "/account/privacy" }>().toExtend<TextLinkProps>();
  expectTypeOf<{ label: string; url: string }>().toExtend<TextLinkProps>();
  expectTypeOf<{ label: string; onPress: () => void }>().not.toExtend<TextLinkProps>();
});

test("Forgot password is the one action drawn as a link, and only a password field has it", () => {
  expectTypeOf<
    typeof field & { keyboard: "password"; forgotPassword: typeof forgotPassword }
  >().toExtend<TextFieldProps>();
  expectTypeOf<
    typeof field & { keyboard: "newPassword"; forgotPassword: typeof forgotPassword }
  >().not.toExtend<TextFieldProps>();
  expectTypeOf<
    typeof field & { forgotPassword: typeof forgotPassword }
  >().not.toExtend<TextFieldProps>();
});
