import { webSocialSignIn } from "@quintal/web";
import { tastik } from "@tastik/client";
import { useRouteContext } from "@tanstack/react-router";

export const { useSocialSignIn, useAddSocial } = webSocialSignIn({
  account: tastik,
  useWay: () => useRouteContext({ from: "__root__" }),
});
