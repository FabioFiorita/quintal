# Verify the Capshug site

Use `--app capshug` with the [verify-site skill](SKILL.md). The site is static: the home
page sends people to the App Store, and the privacy policy and terms are the same
documents the phone app shows, from `@capshug/i18n/legal`, with a section for the
website.

```sh
v open /
v integrations
v app-store
v open /privacy
v open /pt-BR/support
v throw probe
v integrations
```

`app-store` prints every link to the App Store with its label. The run builds with the
local integrations: `integrations` prints what analytics and error reporting recorded in
`window.__capshug`, a `page_viewed` per page and the thrown error.
