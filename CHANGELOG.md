# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.3] - 2026-12-28

### Fixed

- Transaction fee rounding: Shopee rounds the 3.78% transaction fee
  **up** to the nearest sen, not to the nearest sen. `calculate()` and
  the demo page now use a `ceil2` for this component (other components
  still round to nearest, exact-sen amounts such as RM3.78 on RM100 are
  unchanged). Example: a RM30 order in the first 60 days now shows a
  RM1.14 transaction fee and RM28.86 take-home (previously RM1.13 /
  RM28.87). `priceForTargetNet()` now steps the suggested price up by
  the sen until the forward calculation actually reaches the target, so
  netting RM40 at 10% commission after waivers suggests RM47.47
  (RM47.46 would take home RM39.99), not RM47.46. The four verified
  RM100 examples are unchanged (84.88 / 82.72 / 85.42 / 76.78).

### Added

- Regression test suite (`test/fee-calculator.test.js`, built-in
  `node:test`, no dependencies) covering the verified examples,
  Cashback rates and RM108/item cap, transaction-fee rounding up,
  new-seller stages, rounding reconciliation, reverse pricing and
  input validation; `package.json` with `npm test` (Node.js 18+).

## [0.2.2] - 2026-12-21

### Fixed

- Cashback Programme cap: the cap is RM100 per item **before** SST, i.e.
  **RM108 per item incl. SST**, and it applies on normal days too.
  Previously campaign days capped at RM100 (understating the fee by
  RM8/item on high-value orders) and normal days had no cap at all.
  `RATES.cashbackCapPerItem = 108` is now shared by both modes
  (`cashbackCampaignCapPerItem` kept as a deprecated alias, also 108);
  reverse pricing (`priceForTargetNet`) handles the cap piecewise for
  both modes. Example: a RM2,000 single-item order now pays RM108
  Cashback fee on normal and campaign days alike.

### Added

- Cashback MSME discount (since 2026-08-14): eligible local Marketplace
  sellers (<= 200 orders and GMV <= RM3,000 in the last calendar month)
  pay 3 percentage points less before SST — 2.70% normal days / 4.86%
  campaign days incl. SST, same RM108/item cap. Enable with
  `cashbackMsmeDiscount: true` (demo page toggle added). Note this
  eligibility differs from the platform-support-fee small-seller waiver.
- Regression: the four verified examples are unchanged (RM100 / 10%
  commission after waivers → take-home RM84.88, pre-order RM82.72,
  small-seller waiver RM85.42, Cashback campaign day RM76.78).

## [0.2.1] - 2026-12-16

### Fixed

- Rounding reconciliation: `calculate()` now rounds each fee component
  to the sen first and derives `totalFees`, `takeHome` and `profit`
  from the rounded components, so the displayed breakdown always sums
  to the total (previously e.g. RM10 / 10% commission / Cashback
  campaign day + pre-order showed components summing to RM3.03 against
  a RM3.02 total). Verified examples unchanged: RM100 / 10% commission
  after waivers → take-home RM84.88, pre-order RM82.72, small-seller
  waiver RM85.42, Cashback campaign day RM76.78.
- Input validation: `calculate()` rejects negative, `NaN` or infinite
  `cost` (previously silently treated as 0) and infinite `price`;
  `priceForTargetNet()` rejects infinite `targetNet`; `quantity` must
  be a finite positive integer; `stageFor()` rejects negative, `NaN`
  or infinite days/orders. All throw `RangeError`.
- `round2` is now sign-aware, so negative amounts (losses) round the
  same way as positive ones, and `-0` is normalized to `0`.
- `pricing-tool.html` (live demo): same rounding reconciliation and
  the same input validation as the library (price > 0, cost >= 0,
  commission 0%–17%, quantity a positive integer, target net >= 0);
  invalid input now shows a warning instead of calculating.

## [0.2.0] - 2026-12-15

### Added

- Pre-order service fee: `calculate()` / `priceForTargetNet()` accept
  `preOrder: true` for the extra 2% + 8% SST = 2.16% charged on
  pre-order listings.
- Small-seller platform support fee waiver: `smallSeller: true`
  (alias `supportFeeWaived`) waives the RM0.54/order fee for sellers
  with net orders in the last 30 days <= 100, or <= 200 with
  GMV <= RM3,000 — not just new sellers' first 60 days.
- Cashback Programme campaign-day rate: `cashback: 'campaign'` applies
  7.5% + 8% SST = 8.10%, capped at RM100 per item (`quantity` option,
  default 1). `cashback: true` / `'normal'` keep the normal-day 5.94%
  rate, so existing calls are unchanged. Reverse pricing handles the
  cap piecewise.
- `pricing-tool.html`: toggles for pre-order and small-seller waiver,
  Cashback normal/campaign selector and per-order quantity.
- README (bilingual) and `docs/fees.md` updated with the three fees,
  cross-checked 2026-12-15.

## [0.1.0] - 2026-12-14

### Added

- `fee-calculator.js`: dependency-free Shopee Malaysia fee/profit calculator
  for Node and the browser. Category commission with 8% SST gross-up,
  three new-seller waiver stages (first 60 days / days 61–120 / after),
  optional Cashback Programme 5.94% fee, forward take-home/profit
  calculation and reverse pricing from a target net.
- `pricing-tool.html`: single-file offline web tool — take-home/profit
  calculator, reverse pricing, listing-title builder with 180-character
  check, description template, 9-photo shot list and pre-publish checklist.
- `docs/fees.md`: fee structure documentation (transaction fee 3.78%
  SST-inclusive, platform support fee RM0.54/order, category commission
  0–17% plus SST, new-seller waiver timeline), per public seller-fee
  guidance from October 2026, cross-checked 2026-11-17.
- Bilingual (Chinese/English) README with usage examples and disclaimer.
