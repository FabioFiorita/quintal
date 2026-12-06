const googleUrlSchemePrefix = "com.googleusercontent.apps.";
const googleClientIdSuffix = ".apps.googleusercontent.com";

export function googleIosUrlScheme(iosClientId: string | undefined) {
  const prefix = iosClientId?.trim().replace(googleClientIdSuffix, "");
  return `${googleUrlSchemePrefix}${prefix || "not-configured"}`;
}

export function nativeSignInPlugins(iosClientId: string | undefined) {
  return [
    "expo-apple-authentication",
    [
      "@react-native-google-signin/google-signin",
      { iosUrlScheme: googleIosUrlScheme(iosClientId) },
    ],
  ] satisfies (string | [string, unknown])[];
}
