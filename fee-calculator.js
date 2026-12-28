/**
 * Shopee Malaysia seller fee / profit calculator.
 *
 * Fee rates below follow public Shopee Malaysia seller-fee guidance
 * (October 2026 edition, cross-checked 2026-11-17; pre-order fee,
 * small-seller support-fee waiver and Cashback campaign rate added
 * 2026-12-15). Rates change over time — always confirm the current
 * rates and your category commission in Shopee Seller Centre before
 * pricing. See docs/fees.md.
 *
 * Fee structure:
 *   - Transaction fee: 3.78% of what the buyer pays (incl. shipping),
 *     already includes 8% SST — do NOT add SST again, rounded UP to the nearest sen (2 decimal places).
 *   - Platform support fee: RM0.54 per order, already includes SST.
 *     Waived for new sellers' first 60 days, and for small sellers
 *     (net orders in the last 30 days <= 100, or <= 200 with
 *     GMV <= RM3,000).
 *   - Category commission: 0%–17% depending on category, EXCLUDES SST,
 *     so the effective rate is commission × 1.08.
 *   - New sellers: commission waived for the first 120 days after the
 *     first listing or the first 200 completed orders (whichever first);
 *     platform support fee waived for the first 60 days.
 *   - Pre-order service fee: pre-order listings pay an extra
 *     2% + 8% SST = 2.16% of the selling price.
 *   - Cashback Programme (optional): extra 5.94% service fee (incl. SST)
 *     on normal days; 7.5% + 8% SST = 8.10% on campaign days. Both modes
 *     are capped at RM100 per item before SST = RM108 per item incl. SST.
 *     Since 2026-08-14 eligible MSME sellers (local Marketplace, <= 200
 *     orders and GMV <= RM3,000 in the last calendar month) pay 3 percentage
 *     points less before SST: 2.5% normal / 4.5% campaign (2.70% / 4.86%
 *     incl. SST), same RM108 cap. Commission may be slightly lower for
 *     participants.
 *
 * Works in Node.js (CommonJS) and in the browser (window.ShopeeMYFees).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ShopeeMYFees = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var RATES = {
    transactionFeeRate: 0.0378, // 3.78%, SST included
    platformSupportFee: 0.54,   // RM per order, SST included
    sstRate: 0.08,              // applied on top of category commission
    cashbackFeeRate: 0.0594,    // 5.94% (5.5% + SST), normal days, optional
    cashbackCampaignRate: 0.081, // 8.10% (7.5% + SST), campaign days
    cashbackCapPerItem: 108,        // RM cap per item incl. SST (RM100 + 8% SST), both modes
    cashbackCampaignCapPerItem: 108, // deprecated alias, kept for compatibility
    cashbackMsmeDiscountRate: 0.027,      // 2.70% (2.5% + SST), MSME normal days
    cashbackMsmeCampaignRate: 0.0486,     // 4.86% (4.5% + SST), MSME campaign days
    preOrderFeeRate: 0.0216,    // 2.16% (2% + SST), pre-order listings
    commissionMin: 0,           // category commission range (fraction)
    commissionMax: 0.17,
    newSeller: {
      commissionWaiverDays: 120,
      commissionWaiverOrders: 200,
      platformFeeWaiverDays: 60
    }
  };

  var STAGES = {
    FIRST_60: 'first60',     // commission waived, platform fee waived
    DAYS_61_120: 'd61_120',  // commission waived, platform fee applies
    AFTER: 'after'           // all fees apply
  };

  function round2(n) {
    // Sign-aware epsilon so negative values (e.g. a loss) round the
    // same way as positive ones; normalize -0 to 0.
    var eps = n >= 0 ? Number.EPSILON : -Number.EPSILON;
    var r = Math.round((n + eps) * 100) / 100;
    return r === 0 ? 0 : r;
  }

  function ceil2(n) {
    // Transaction fee is rounded UP to the sen; the small epsilon
    // keeps exact-sen amounts (e.g. RM3.78 on RM100) from being
    // pushed a sen higher by floating-point noise.
    var r = Math.ceil(n * 100 - 1e-7) / 100;
    return r === 0 ? 0 : r;
  }

  function checkNonNegativeFinite(value, name) {
    if (typeof value !== 'number' || !isFinite(value) || value < 0) {
      throw new RangeError(name + ' must be a finite non-negative number (RM)');
    }
  }

  function checkStage(stage) {
    if (stage !== STAGES.FIRST_60 && stage !== STAGES.DAYS_61_120 && stage !== STAGES.AFTER) {
      throw new RangeError('stage must be one of: first60, d61_120, after');
    }
  }

  // cashback option: false/undefined = not enrolled, true or 'normal' =
  // normal-day rate, 'campaign' = campaign-day rate. Both capped per item.
  function cashbackMode(cashback) {
    if (!cashback) return null;
    if (cashback === true || cashback === 'normal') return 'normal';
    if (cashback === 'campaign') return 'campaign';
    throw new RangeError("cashback must be false, true, 'normal' or 'campaign'");
  }

  function checkQuantity(quantity) {
    if (typeof quantity !== 'number' || !isFinite(quantity) ||
        quantity < 1 || Math.floor(quantity) !== quantity) {
      throw new RangeError('quantity must be a positive integer (default 1)');
    }
  }

  function checkCommission(commissionRate) {
    if (typeof commissionRate !== 'number' || !isFinite(commissionRate) ||
        commissionRate < RATES.commissionMin || commissionRate > RATES.commissionMax) {
      throw new RangeError('commissionRate must be a fraction between 0 and 0.17 (e.g. 0.10 for 10%)');
    }
  }

  /**
   * Which new-seller stage applies?
   * @param {number} daysSinceFirstListing days since the first product was listed
   * @param {number} [completedOrders] completed orders so far (default 0)
   * @returns {string} one of STAGES
   */
  function stageFor(daysSinceFirstListing, completedOrders) {
    if (typeof daysSinceFirstListing !== 'number' ||
        !isFinite(daysSinceFirstListing) || daysSinceFirstListing < 0) {
      throw new RangeError('daysSinceFirstListing must be a finite non-negative number');
    }
    var orders = completedOrders === undefined ? 0 : completedOrders;
    if (typeof orders !== 'number' || !isFinite(orders) || orders < 0) {
      throw new RangeError('completedOrders must be a finite non-negative number');
    }
    var commissionWaived = daysSinceFirstListing <= RATES.newSeller.commissionWaiverDays &&
      orders < RATES.newSeller.commissionWaiverOrders;
    if (!commissionWaived) return STAGES.AFTER;
    return daysSinceFirstListing <= RATES.newSeller.platformFeeWaiverDays
      ? STAGES.FIRST_60
      : STAGES.DAYS_61_120;
  }

  /**
   * Break down platform fees for one order.
   * Assumes the buyer pays the product price only (shipping excluded);
   * if the buyer also pays shipping, add it to `price` because the
   * transaction fee is charged on the buyer's total payment.
   *
   * @param {Object} opts
   * @param {number} opts.price selling price in RM
   * @param {number} [opts.cost] product + packaging + fulfilment cost in RM
   * @param {number} opts.commissionRate category commission as a fraction (0–0.17)
   * @param {string} [opts.stage] 'first60' | 'd61_120' | 'after' (default 'after')
   * @param {boolean|string} [opts.cashback] Cashback Programme: false (default),
   *   true or 'normal' for the normal-day 5.94% rate, 'campaign' for the
   *   campaign-day 8.10% rate; both capped at RM108 per item incl. SST
   * @param {boolean} [opts.cashbackMsmeDiscount] eligible MSME seller (local
   *   Marketplace, <= 200 orders and GMV <= RM3,000 last calendar month):
   *   Cashback rate drops 3pp before SST to 2.70% normal / 4.86% campaign
   * @param {boolean} [opts.preOrder] pre-order listing: extra 2.16% fee
   * @param {boolean} [opts.smallSeller] small seller (net orders in the last
   *   30 days <= 100, or <= 200 with GMV <= RM3,000): platform support fee
   *   waived. Alias: opts.supportFeeWaived
   * @param {number} [opts.quantity] items in the order (default 1); only
   *   affects the Cashback per-item cap
   * @returns {Object} fee breakdown, take-home amount and profit (RM, 2dp)
   */
  function calculate(opts) {
    opts = opts || {};
    var price = opts.price;
    var cost = opts.cost === undefined ? 0 : opts.cost;
    var commissionRate = opts.commissionRate;
    var stage = opts.stage || STAGES.AFTER;
    var mode = cashbackMode(opts.cashback);
    var preOrder = !!opts.preOrder;
    var supportFeeWaived = !!(opts.smallSeller || opts.supportFeeWaived);
    var quantity = opts.quantity === undefined ? 1 : opts.quantity;

    checkNonNegativeFinite(price, 'price');
    checkNonNegativeFinite(cost, 'cost');
    checkCommission(commissionRate);
    checkStage(stage);
    checkQuantity(quantity);

    var commission = stage === STAGES.AFTER
      ? price * commissionRate * (1 + RATES.sstRate)
      : 0;
    var transactionFee = price * RATES.transactionFeeRate;
    var platformFee = (stage === STAGES.FIRST_60 || supportFeeWaived)
      ? 0 : RATES.platformSupportFee;
    var cashbackFee = 0;
    var candidate;
    if (mode) {
      var cbRate = mode === 'campaign'
        ? (opts.cashbackMsmeDiscount ? RATES.cashbackMsmeCampaignRate : RATES.cashbackCampaignRate)
        : (opts.cashbackMsmeDiscount ? RATES.cashbackMsmeDiscountRate : RATES.cashbackFeeRate);
      cashbackFee = Math.min(price * cbRate, RATES.cashbackCapPerItem * quantity);
    }
    var preOrderFee = preOrder ? price * RATES.preOrderFeeRate : 0;

    // Round each fee component first (the transaction fee rounds UP to
    // the sen, the other components round to the nearest sen), then
    // derive the total, take-home
    // and profit from the rounded figures, so the displayed breakdown
    // always reconciles to the sen:
    //   commission + transactionFee + platformFee + cashbackFee
    //     + preOrderFee === totalFees
    //   price - totalFees === takeHome, takeHome - cost === profit
    var priceR = round2(price);
    var costR = round2(cost);
    var commissionR = round2(commission);
    var transactionFeeR = ceil2(transactionFee);
    var platformFeeR = round2(platformFee);
    var cashbackFeeR = round2(cashbackFee);
    var preOrderFeeR = round2(preOrderFee);
    var totalFees = round2(commissionR + transactionFeeR + platformFeeR +
      cashbackFeeR + preOrderFeeR);
    var takeHome = round2(priceR - totalFees);
    var profit = round2(takeHome - costR);

    return {
      price: priceR,
      commission: commissionR,
      transactionFee: transactionFeeR,
      platformFee: platformFeeR,
      cashbackFee: cashbackFeeR,
      preOrderFee: preOrderFeeR,
      totalFees: totalFees,
      takeHome: takeHome,
      cost: costR,
      profit: profit,
      marginPct: price > 0 ? round2(profit / price * 100) : 0,
      stage: stage,
      cashback: !!mode,
      cashbackMode: mode,
      cashbackMsmeDiscount: !!opts.cashbackMsmeDiscount,
      preOrder: preOrder,
      supportFeeWaived: supportFeeWaived,
      quantity: quantity
    };
  }

  /**
   * Reverse pricing: what selling price leaves `targetNet` RM after
   * platform fees (before product cost)?
   *   price = (targetNet + platformFee) /
   *     (1 − commission×1.08 − 3.78% − cashback? − preOrder 2.16%?)
   * For Cashback (either mode) the RM108-per-item cap (incl. SST) makes
   * this piecewise: below the cap the percentage rate applies; above it
   * the fee is a fixed RM108 × quantity, which moves to the numerator.
   *
   * @param {Object} opts same options as calculate(), plus:
   * @param {number} opts.targetNet desired take-home in RM (before cost)
   * @returns {number|null} suggested price in RM (2dp), or null if the
   *   combined fee rate is >= 100%
   */
  function priceForTargetNet(opts) {
    opts = opts || {};
    var targetNet = opts.targetNet;
    var commissionRate = opts.commissionRate;
    var stage = opts.stage || STAGES.AFTER;
    var mode = cashbackMode(opts.cashback);
    var preOrder = !!opts.preOrder;
    var supportFeeWaived = !!(opts.smallSeller || opts.supportFeeWaived);
    var quantity = opts.quantity === undefined ? 1 : opts.quantity;

    checkNonNegativeFinite(targetNet, 'targetNet');
    checkCommission(commissionRate);
    checkStage(stage);
    checkQuantity(quantity);

    var commission = stage === STAGES.AFTER
      ? commissionRate * (1 + RATES.sstRate)
      : 0;
    var platformFee = (stage === STAGES.FIRST_60 || supportFeeWaived)
      ? 0 : RATES.platformSupportFee;
    var baseDenom = 1 - commission - RATES.transactionFeeRate -
      (preOrder ? RATES.preOrderFeeRate : 0);

    var candidate;
    if (mode) {
      var cbRate = mode === 'campaign'
        ? (opts.cashbackMsmeDiscount ? RATES.cashbackMsmeCampaignRate : RATES.cashbackCampaignRate)
        : (opts.cashbackMsmeDiscount ? RATES.cashbackMsmeDiscountRate : RATES.cashbackFeeRate);
      var cap = RATES.cashbackCapPerItem * quantity;
      var denomUncapped = baseDenom - cbRate;
      if (denomUncapped > 0) {
        var priceUncapped = (targetNet + platformFee) / denomUncapped;
        if (priceUncapped * cbRate <= cap) {
          candidate = round2(priceUncapped);
        }
      }
      if (candidate === undefined) {
        if (baseDenom <= 0) return null;
        candidate = round2((targetNet + platformFee + cap) / baseDenom);
      }
    }

    if (!mode) {
      if (baseDenom <= 0) return null;
      candidate = round2((targetNet + platformFee) / baseDenom);
    }
    // Component rounding (incl. the transaction fee rounding up)
    // can leave the algebraic price a sen or two short; step up
    // until the forward calculation actually reaches the target.
    var guard = 0;
    while (calculate({ price: candidate, commissionRate: commissionRate,
      stage: stage, cashback: opts.cashback,
      cashbackMsmeDiscount: opts.cashbackMsmeDiscount,
      preOrder: preOrder, smallSeller: supportFeeWaived,
      quantity: quantity }).takeHome < round2(targetNet) && guard < 10000) {
      candidate = round2(candidate + 0.01);
      guard++;
    }
    return candidate;
  }

  return {
    RATES: RATES,
    STAGES: STAGES,
    stageFor: stageFor,
    calculate: calculate,
    priceForTargetNet: priceForTargetNet
  };
});
