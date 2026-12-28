'use strict';

// Regression tests for fee-calculator.js. Run with: npm test
// (Node.js 18+; uses the built-in node:test runner, no dependencies.)

const test = require('node:test');
const assert = require('node:assert/strict');
const fees = require('../fee-calculator.js');

const base = { price: 100, commissionRate: 0.10, stage: 'after' };

test('verified examples: RM100, 10% commission, after waivers', () => {
  const r = fees.calculate({ ...base, cost: 60 });
  assert.equal(r.commission, 10.80);
  assert.equal(r.transactionFee, 3.78);
  assert.equal(r.platformFee, 0.54);
  assert.equal(r.totalFees, 15.12);
  assert.equal(r.takeHome, 84.88);
  assert.equal(r.profit, 24.88);
  assert.equal(fees.calculate({ ...base, preOrder: true }).takeHome, 82.72);
  assert.equal(fees.calculate({ ...base, smallSeller: true }).takeHome, 85.42);
  assert.equal(fees.calculate({ ...base, cashback: 'campaign' }).takeHome, 76.78);
});

test('cashback normal day and MSME discount rates', () => {
  assert.equal(fees.calculate({ ...base, cashback: 'normal' }).takeHome, 78.94);
  assert.equal(fees.calculate({ ...base, cashback: 'normal', cashbackMsmeDiscount: true }).takeHome, 82.18);
  assert.equal(fees.calculate({ ...base, cashback: 'campaign', cashbackMsmeDiscount: true }).takeHome, 80.02);
});

test('cashback cap is RM108 per item incl. SST in both modes', () => {
  const big = { price: 2000, commissionRate: 0, stage: 'after' };
  assert.equal(fees.calculate({ ...big, cashback: 'normal' }).cashbackFee, 108);
  assert.equal(fees.calculate({ ...big, cashback: 'campaign' }).cashbackFee, 108);
  assert.equal(fees.calculate({ ...big, cashback: 'campaign', quantity: 2 }).cashbackFee, 162);
});

test('transaction fee rounds UP to the sen', () => {
  // RM30 x 3.78% = RM1.134 -> RM1.14, not RM1.13.
  const r = fees.calculate({ price: 30, commissionRate: 0.10, stage: 'first60' });
  assert.equal(r.transactionFee, 1.14);
  assert.equal(r.takeHome, 28.86);
  assert.equal(fees.calculate({ price: 30, commissionRate: 0.10, stage: 'd61_120' }).takeHome, 28.32);
  // Exact-sen amounts stay put: RM100 -> RM3.78, RM50 -> RM1.89.
  assert.equal(fees.calculate(base).transactionFee, 3.78);
  assert.equal(fees.calculate({ price: 50, commissionRate: 0, stage: 'first60' }).transactionFee, 1.89);
});

test('new-seller stages', () => {
  assert.equal(fees.calculate({ ...base, stage: 'first60' }).takeHome, 96.22);
  assert.equal(fees.calculate({ ...base, stage: 'd61_120' }).takeHome, 95.68);
  assert.equal(fees.stageFor(60, 0), 'first60');
  assert.equal(fees.stageFor(61, 0), 'd61_120');
  assert.equal(fees.stageFor(120, 199), 'd61_120');
  assert.equal(fees.stageFor(121, 0), 'after');
  assert.equal(fees.stageFor(30, 200), 'after');
});

test('rounding reconciliation: components sum to the total', () => {
  const r = fees.calculate({ price: 10, commissionRate: 0.10, stage: 'after', cashback: 'campaign', preOrder: true });
  assert.equal(r.totalFees, 3.03);
  assert.equal(r.takeHome, 6.97);
});

test('reverse pricing reaches the target net', () => {
  // RM47.46 would take home only RM39.99 once the transaction fee
  // rounds up, so the suggested price is RM47.47.
  assert.equal(fees.priceForTargetNet({ targetNet: 40, commissionRate: 0.10, stage: 'after' }), 47.47);
  assert.equal(fees.calculate({ price: 47.46, commissionRate: 0.10, stage: 'after' }).takeHome, 39.99);
  assert.equal(fees.calculate({ price: 47.47, commissionRate: 0.10, stage: 'after' }).takeHome, 40.00);
});

test('input validation throws RangeError', () => {
  assert.throws(() => fees.calculate({ price: 100, cost: -1, commissionRate: 0.10 }), RangeError);
  assert.throws(() => fees.calculate({ price: 100, commissionRate: 0.18 }), RangeError);
  assert.throws(() => fees.calculate({ ...base, quantity: 0 }), RangeError);
  assert.throws(() => fees.calculate({ ...base, quantity: 1.5 }), RangeError);
  assert.throws(() => fees.stageFor(-1), RangeError);
});
