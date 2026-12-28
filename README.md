# Shopee MY Seller Toolkit

Shopee 马来西亚卖家定价与上架工具包 · Pricing and listing toolkit for Shopee Malaysia sellers.

[中文](#中文) · [English](#english)

▶ Live demo: https://li199802-leo.github.io/shopee-my-seller-toolkit/pricing-tool.html
▶ 在线演示：https://li199802-leo.github.io/shopee-my-seller-toolkit/pricing-tool.html

---

## 中文

### 这是什么

一个给 Shopee 马来西亚卖家用的小型开源工具包，解决新卖家最容易算错的一件事：**平台到底扣多少费、到手还剩多少、想赚 X 该卖多少钱**。

很多卖家定价时只看售价，忽略了佣金还要另加 8% SST、交易费按买家实付（含运费）算、新卖家免佣期一过利润结构完全变样。这个工具包把费率口径一次说清，并给出可直接用的计算器。

### 功能

- **`fee-calculator.js`** — 纯 JS 费率/利润计算模块，Node 和浏览器都能引用，无依赖：
  - 佣金含税换算（类目佣金 0–17% 另加 8% SST）
  - 新卖家三阶段：前 60 天（免佣金、免平台支持费）／第 61–120 天（免佣金）／优惠期过后
  - 预售单服务费 2.16%（2% + SST）可选
  - 小店免平台支持费（近 30 天净订单 ≤100 单，或 ≤200 单且 GMV ≤ RM3,000）
  - Cashback Programme 服务费可选：平日 5.94%，活动日 8.10%（两模式每件封顶 RM108，含 SST）；符合条件的小微卖家（上月 ≤200 单且 GMV ≤ RM3,000）费率降 3 个百分点（平日 2.70% / 活动日 4.86%）
  - 正算到手价与利润、反推目标净到手对应的售价
- **`pricing-tool.html`** — 单文件网页工具，浏览器打开即用（无需联网、无需安装）：到手价/利润计算器、反推定价、标题生成器（180 字符检查）、描述模板、9 张图拍摄清单、发布前自查清单。
- **`docs/fees.md`** — 费率结构说明：每项费怎么算、SST 含在哪里、新卖家优惠的时间线。

### 费率口径（2026 年 10 月公开指引，2026-11-17 核对；预售费/小店免支持费/Cashback 活动日 2026-12-15 补充核对）

| 费用 | 口径 |
|---|---|
| 交易费 | 3.78%（已含 8% SST，不要再加一次；向上取整到分），按买家实付（含运费）算 |
| 平台支持费 | 每单 RM0.54（已含 SST）；新卖家前 60 天免，小店（近 30 天净订单 ≤100 单，或 ≤200 单且 GMV ≤ RM3,000）也免 |
| 类目佣金 | 0%–17% 按类目，**未含 SST**，有效费率 = 佣金 × 1.08 |
| 新卖家优惠 | 首个商品上架后 120 天内或 200 单完成订单前免佣金（先到为准）；平台支持费前 60 天免 |
| 预售服务费 | 预售单另收 2% + 8% SST = 2.16%，按售价算 |
| Cashback Programme | 可选：平日另付 5.94%（5.5% + SST），活动日 8.10%（7.5% + SST），两模式每件封顶 RM108（含 SST；未税封顶 RM100）；小微卖家优惠（上月 ≤200 单且 GMV ≤ RM3,000，2026-08-14 起）费率降 3 个百分点：平日 2.70%、活动日 4.86%，佣金可能略低 |

### 用法

Node：

```js
const fees = require('./fee-calculator.js');

// 售价 RM100、成本 RM60、类目佣金 10%、优惠期过后
const r = fees.calculate({ price: 100, cost: 60, commissionRate: 0.10, stage: 'after' });
console.log(r.takeHome); // 84.88
console.log(r.profit);   // 24.88

// 想净到手 RM40（未扣成本），佣金 10%，优惠期过后，该卖多少？
console.log(fees.priceForTargetNet({ targetNet: 40, commissionRate: 0.10, stage: 'after' }));
// 47.47

// 预售单 / 小店免支持费 / Cashback 活动日（RM100、佣金 10%、优惠期过后）
console.log(fees.calculate({ price: 100, commissionRate: 0.10, stage: 'after', preOrder: true }).takeHome); // 82.72
console.log(fees.calculate({ price: 100, commissionRate: 0.10, stage: 'after', smallSeller: true }).takeHome); // 85.42
console.log(fees.calculate({ price: 100, commissionRate: 0.10, stage: 'after', cashback: 'campaign' }).takeHome); // 76.78

// 按上架天数和完成订单数判断自己在哪个阶段
console.log(fees.stageFor(30, 12)); // 'first60'
```

浏览器：直接打开 `pricing-tool.html`；或在页面里引入 `fee-calculator.js` 后使用全局对象 `ShopeeMYFees`（API 与上面相同）。

### 免责声明

费率会变。本工具包的费率口径来自 2026 年 10 月的公开卖家费用指引（2026-11-17 核对，2026-12-15 补充预售费/小店免支持费/Cashback 活动日费率），仅供定价参考；**实际费率、类目佣金和优惠资格以 Shopee Seller Centre 公布的最新信息为准**，上架前请再确认自己类目的佣金率。本项目与 Shopee 无关，非官方工具。

---

## English

### What is this

A small open-source toolkit for Shopee Malaysia sellers, built around the one calculation new sellers most often get wrong: **how much the platform actually deducts, what you take home, and what price you need to hit a target margin.**

Sellers commonly price by sticker price alone and miss that category commission carries an extra 8% SST, that the transaction fee is charged on the buyer's total payment (including shipping), and that the profit structure changes completely once the new-seller waivers expire. This toolkit documents the fee structure once, clearly, and ships calculators you can use as-is.

### Features

- **`fee-calculator.js`** — dependency-free fee/profit module for Node and the browser:
  - Commission with SST gross-up (category commission 0–17%, plus 8% SST)
  - Three new-seller stages: first 60 days (commission + platform fee waived) / days 61–120 (commission waived) / after the waiver period
  - Optional pre-order service fee 2.16% (2% + SST)
  - Small-seller platform support fee waiver (net orders in the last 30 days <= 100, or <= 200 with GMV <= RM3,000)
  - Optional Cashback Programme service fee: 5.94% on normal days, 8.10% on campaign days (both capped at RM108 per item incl. SST); eligible MSME sellers (<= 200 orders and GMV <= RM3,000 last month) pay 3pp less (2.70% / 4.86%)
  - Forward take-home/profit calculation and reverse pricing from a target net
- **`pricing-tool.html`** — single-file web tool, just open it in a browser (no network, no install): take-home/profit calculator, reverse pricing, listing-title builder with 180-character check, description template, 9-photo shot list, pre-publish checklist.
- **`docs/fees.md`** — fee structure explained: how each fee is charged, where SST sits, and the new-seller waiver timeline.

### Fee rates (public guidance, October 2026; cross-checked 2026-11-17, pre-order / small-seller waiver / Cashback campaign rates added 2026-12-15)

| Fee | Rate |
|---|---|
| Transaction fee | 3.78% (8% SST already included — do not add it again; rounded up to the nearest sen), charged on the buyer's total payment incl. shipping |
| Platform support fee | RM0.54 per order (SST included); waived for new sellers' first 60 days and for small sellers (net orders in the last 30 days <= 100, or <= 200 with GMV <= RM3,000) |
| Category commission | 0%–17% by category, **SST excluded** — effective rate = commission × 1.08 |
| New-seller waivers | Commission waived for the first 120 days after the first listing or the first 200 completed orders (whichever comes first); platform support fee waived for the first 60 days |
| Pre-order service fee | Pre-order listings pay an extra 2% + 8% SST = 2.16% of the selling price |
| Cashback Programme | Optional; 5.94% (5.5% + SST) on normal days, 8.10% (7.5% + SST) on campaign days, both capped at RM108 per item incl. SST (RM100 before SST); MSME discount since 2026-08-14 (<= 200 orders and GMV <= RM3,000 last month) cuts the rate by 3pp to 2.70% / 4.86%; commission may be slightly lower |

### Usage

Node:

```js
const fees = require('./fee-calculator.js');

// RM100 price, RM60 cost, 10% category commission, after the waiver period
const r = fees.calculate({ price: 100, cost: 60, commissionRate: 0.10, stage: 'after' });
console.log(r.takeHome); // 84.88
console.log(r.profit);   // 24.88

// Price needed to net RM40 after platform fees (before product cost)
console.log(fees.priceForTargetNet({ targetNet: 40, commissionRate: 0.10, stage: 'after' }));
// 47.47

// Pre-order / small-seller waiver / Cashback campaign day (RM100, 10% commission, after waivers)
console.log(fees.calculate({ price: 100, commissionRate: 0.10, stage: 'after', preOrder: true }).takeHome); // 82.72
console.log(fees.calculate({ price: 100, commissionRate: 0.10, stage: 'after', smallSeller: true }).takeHome); // 85.42
console.log(fees.calculate({ price: 100, commissionRate: 0.10, stage: 'after', cashback: 'campaign' }).takeHome); // 76.78

// Which waiver stage are you in?
console.log(fees.stageFor(30, 12)); // 'first60'
```

Browser: open `pricing-tool.html` directly, or include `fee-calculator.js` in a page and use the global `ShopeeMYFees` object (same API as above).

### Disclaimer

Rates change. The rates in this toolkit follow public seller-fee guidance from October 2026 (cross-checked 2026-11-17; pre-order fee, small-seller support-fee waiver and Cashback campaign rate added 2026-12-15) and are for pricing reference only; **the rates, category commissions and waiver eligibility published in Shopee Seller Centre are authoritative** — confirm your category's commission before listing. This project is not affiliated with Shopee and is not an official tool.

## Tests / 测试

`npm test`（Node.js 18+，无需安装依赖 / no dependencies to install）

## License

MIT — see [LICENSE](LICENSE).
