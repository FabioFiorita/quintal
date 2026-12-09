import { Redirect } from "expo-router";

export function OpenFirstScreenOnUnknownLink() {
  return <Redirect href="/" />;
}
