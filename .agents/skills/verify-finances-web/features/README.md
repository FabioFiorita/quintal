# Finances web feature map

Monthly review opens at `/` with Demo checking selected for November 2026.
Start with the `v` wrapper from the [Finances skill](../SKILL.md).

| State                | Reach it with the CLI                                                           | Expected                                                                                                                                                                                                                                         |
| -------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| November checking    | `v open /`, then `v wait 'Scheduled internet payment'`.                         | The page identifies the synthetic local demo. The account shows a reported balance of `3,240.75 BRL` and its source update time. Bank activity shows November 2026, a pending internet payment for `-109.90 BRL` and an incomplete-month notice. |
| October checking     | `v click button 'Previous month'`, then `v wait 'Monthly pay'`.                 | October shows three transactions. Monthly pay and Card payment are posted, with Card payment shown as `-485.90 BRL`. Scheduled electricity payment is pending. Card statements and the incomplete-month notice are absent.                       |
| October credit card  | `v select-account 'Demo credit card'`, then `v wait 'Community workshop'`.      | October stays selected. The balance reads Unavailable. A statement due Oct 14, 2026 shows `485.90 BRL`. The September-dated Community workshop and October Market both name that statement. Checking transactions are absent.                    |
| November credit card | `v click button 'Next month'`, then `v wait 'Transit pass'`.                    | The card stays selected. Transit pass is pending with no linked statement. The incomplete-month notice appears, and the statements section says there are no statement details for the month. October activity is absent.                        |
| December credit card | `v click button 'Next month'`, then `v wait 'No transactions for this month.'`. | December is selected. Empty statements and activity are shown with the incomplete-month notice. November activity is absent.                                                                                                                     |

Take a snapshot at each stop. For the narrow journey, open `/` in a fresh run,
set `v viewport 320 760`, and repeat the same steps. After choosing October credit
card, use `v inspect` to confirm both `viewportWidth` and `pageWidth` are 320.
Capture the month controls, account selector and statement amount. Use
`v press PageDown` to bring the transaction details into view for a second
screenshot. Finish by reading console and page errors and stopping the run.
