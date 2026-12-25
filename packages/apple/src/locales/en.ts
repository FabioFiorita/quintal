export function en<const Name extends string>(name: Name) {
  return {
    "widget.offline": "You're offline. Try again when you're back online.",
    "widget.signIn": `Open ${name} to sign in`,
  } as const;
}
