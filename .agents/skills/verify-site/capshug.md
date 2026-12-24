# Verify the Capshug site

Use `--app capshug` with the [verify-site skill](SKILL.md). The hero has a playable Today card with a chip per
way of taking a medicine. Take pops a bubble from the pack, which turns amber with Refill when less than a week
is left. On a phone width the sticky bar appears once the hero's button scrolls away. The privacy policy and
terms are the phone app's documents from `@capshug/i18n/legal`, with a section for the website.

Until `onAppStore` in `apps/capshug/site/src/site.ts` is true, the site says the app is coming soon, `app-store`
prints an empty list and there is no sticky bar. Once it's true, also run:

```sh
v call-to-action hero "Download on the App Store"
v call-to-action final "Download on the App Store"
```

```sh
v open /
v click button "Every few hours"
v click button "Take Amoxicillin 500 mg"
v click button "Every day"
v click button "Take Losartan 50 mg"
v click button "Refill"
v app-store            # every link to the App Store with its label
v open /privacy
v open /pt-BR/support
v throw probe
v integrations         # page_viewed, hero_choice_chosen, call_to_action_clicked and the error
```
