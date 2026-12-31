import { porcelain } from "@porcelain/client";
import { webSocialSignIn } from "@quintal/web";
import { useRouteContext } from "@tanstack/react-router";

export const { useSocialSignIn, useAddSocial } = webSocialSignIn({
  account: porcelain,
  useWay: () => useRouteContext({ from: "__root__" }),
});
