export function en<const Name extends string>(name: Name) {
  return {
    "download.button": `Download ${name} {{version}}`,
    "download.checking": "Finding the latest version…",
    "download.description": `Download ${name} for your Mac.`,
    "download.failed": `${name} couldn't find the latest version just now.`,
    "download.install": `Open the file you downloaded, then move ${name} to your Applications folder.`,
    "download.notYet.lead": `Until it is, use ${name} in your browser.`,
    "download.notYet.title": "The Mac app isn't out yet",
    "download.notYet.web": `Open ${name} on the web`,
    "download.requirement": "For Macs with Apple silicon.",
    "download.title": `${name} for Mac`,
    "privacy.services.github": "Mac app downloads and updates",
  } as const;
}
