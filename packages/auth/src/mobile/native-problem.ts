import { wordsFor } from "../client/screen-product.ts";
import { AppleSignInUnfinished } from "../native-sign-in/native-sign-in.ts";
import type { AccountScreenProduct } from "./wording.ts";

export function nativeSignInProblem(product: AccountScreenProduct, error: unknown) {
  return error instanceof AppleSignInUnfinished
    ? wordsFor(product)("signIn.appleUnfinished")
    : product.failure(error).message;
}
