/**
 * Shopee Malaysia seller fee / profit calculator.
 *
 * Fee rates below follow public Shopee Malaysia seller-fee guidance
 * (October 2026 edition, cross-checked 2026-11-17). Rates change over
 * time — always confirm the current rates and your category commission
 * in Shopee Seller Centre before pricing. See docs/fees.md.
 *
 * Fee structure:
 *   - Transaction fee: 3.78% of what the buyer pays (incl. shipping),
 *     already includes 8% SST — do NOT add SST again.
 *   - Platform support fee: RM0.54 per order, already includes SST.
 *   - Category commission: 0%–17% depending on category, EXCLUDES SST,
 *     so the effective rate is commission × 1.08.
 *   - New sellers: commission waived for the first 120 days after the
 *     first listing or the first 200 completed orders (whichever first);
 *     platform support fee waived for the first 60 days.
 *   - Cashback Programme (optional): extra 5.94% service fee (incl. SST);
 *     commission may be slightly lower for participants.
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
    cashbackFeeRate: 0.0594,    // 5.94%, SST included, optional programme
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
    return Math.round((n + Number.EPSILON) * 100) / 100;
  }

  function checkStage(stage) {
    if (stage !== STAGES.FIRST_60 && stage !== STAGES.DAYS_61_120 && stage !== STAGES.AFTER) {
      throw new RangeError('stage must be one of: first60, d61_120, after');
    }
  }

  function checkCommission(commissionRate) {
    if (typeof commissionRate !== 'number' || isNaN(commissionRate) ||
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
    var orders = completedOrders || 0;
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
   * @param {boolean} [opts.cashback] enrolled in Cashback Programme (default false)
   * @returns {Object} fee breakdown, take-home amount and profit (RM, 2dp)
   */
  function calculate(opts) {
    opts = opts || {};
    var price = opts.price;
    var cost = opts.cost || 0;
    var commissionRate = opts.commissionRate;
    var stage = opts.stage || STAGES.AFTER;
    var cashback = !!opts.cashback;

    if (typeof price !== 'number' || isNaN(price) || price < 0) {
      throw new RangeError('price must be a non-negative number (RM)');
    }
    checkCommission(commissionRate);
    checkStage(stage);

    var commission = stage === STAGES.AFTER
      ? price * commissionRate * (1 + RATES.sstRate)
      : 0;
    var transactionFee = price * RATES.transactionFeeRate;
    var platformFee = stage === STAGES.FIRST_60 ? 0 : RATES.platformSupportFee;
    var cashbackFee = cashback ? price * RATES.cashbackFeeRate : 0;
    var totalFees = commission + transactionFee + platformFee + cashbackFee;
    var takeHome = price - totalFees;
    var profit = takeHome - cost;

    return {
      price: round2(price),
      commission: round2(commission),
      transactionFee: round2(transactionFee),
      platformFee: round2(platformFee),
      cashbackFee: round2(cashbackFee),
      totalFees: round2(totalFees),
      takeHome: round2(takeHome),
      cost: round2(cost),
      profit: round2(profit),
      marginPct: price > 0 ? round2(profit / price * 100) : 0,
      stage: stage,
      cashback: cashback
    };
  }

  /**
   * Reverse pricing: what selling price leaves `targetNet` RM after
   * platform fees (before product cost)?
   *   price = (targetNet + platformFee) / (1 − commission×1.08 − 3.78% − cashback?)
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
    var cashback = !!opts.cashback;

    if (typeof targetNet !== 'number' || isNaN(targetNet) || targetNet < 0) {
      throw new RangeError('targetNet must be a non-negative number (RM)');
    }
    checkCommission(commissionRate);
    checkStage(stage);

    var commission = stage === STAGES.AFTER
      ? commissionRate * (1 + RATES.sstRate)
      : 0;
    var platformFee = stage === STAGES.FIRST_60 ? 0 : RATES.platformSupportFee;
    var denom = 1 - commission - RATES.transactionFeeRate -
      (cashback ? RATES.cashbackFeeRate : 0);
    if (denom <= 0) return null;
    return round2((targetNet + platformFee) / denom);
  }

  return {
    RATES: RATES,
    STAGES: STAGES,
    stageFor: stageFor,
    calculate: calculate,
    priceForTargetNet: priceForTargetNet
  };
});
