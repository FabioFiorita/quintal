# Verify the Capshug site

Use `--app capshug` with the [verify-site skill](SKILL.md). The site is static: the home
page sends people to the App Store, and the privacy policy and terms are the same
documents the phone app shows, from `@capshug/i18n/legal`, with a section for the
website. The hero has a playable Today card with four chips for how often a medicine is
taken; `features` prints each chip with its example medicine, and where the call to action
leads. Take pops a bubble from the pack, which turns amber with Refill when less than a
week is left. On a phone width the sticky bar appears once the hero's button scrolls away.

```sh
v open /
v integrations
v click button "Every few hours"
v click button "Take Amoxicillin 500 mg"
v click button "Every day"
v click button "Take Losartan 50 mg"
v click button "Refill"
v call-to-action hero "Download on the App Store"
v call-to-action final "Download on the App Store"
v app-store
v open /privacy
v open /pt-BR/support
v throw probe
v integrations
```

`app-store` prints every link to the App Store with its label. The run builds with the
local integrations: `integrations` prints what analytics and error reporting recorded in
`window.__capshug`: a `page_viewed` per page, a `hero_choice_chosen` per chip, a
`call_to_action_clicked` per call to action and the thrown error.
