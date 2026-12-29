const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  DEFAULT_DELIVERY_FEE,
  DEFAULT_SURGE_FEE,
  ZAIKA_COINS_REQUIRED,
  roundCurrency,
  generateOrderId,
  calculateGroceryItemUnitPrice,
  calculateAddonTotal,
  validateGroceryItemEligibility,
  validateFoodOrderItem,
  checkMinimumOrder,
  calculateDeliveryFee,
  calculateSurgeFee,
  validateCouponApplicability,
  calculateCouponDiscount,
  calculateZaikaCoinsDiscount,
  calculateOrderTotals,
  calculateDeliveryCommission,
} = require('../services/orderPricingService');

describe('orderPricingService', () => {
  it('rounds currency to 2 decimal places accurately', () => {
    assert.equal(roundCurrency(10.456), 10.46);
    assert.equal(roundCurrency(99.994), 99.99);
    assert.equal(roundCurrency('42.5'), 42.5);
  });

  it('generates deterministic order IDs when suffix provided', () => {
    assert.equal(generateOrderId(1700000000000, 42), 'ORD170000000000042');
    assert.match(generateOrderId(), /^ORD\d{13}\d{1,3}$/);
  });

  it('uses grocery discountPrice only when strictly lower than MRP', () => {
    assert.equal(calculateGroceryItemUnitPrice({ price: 100, discountPrice: 80 }), 80);
    assert.equal(calculateGroceryItemUnitPrice({ price: 100, discountPrice: 120 }), 100);
    assert.equal(calculateGroceryItemUnitPrice({ price: 100, discountPrice: 0 }), 100);
    assert.equal(calculateGroceryItemUnitPrice({ price: 100 }), 100);
  });

  it('sums addon prices safely ignoring malformed entries', () => {
    assert.equal(calculateAddonTotal([{ price: 20 }, { price: '15.5' }, { price: null }, {}]), 35.5);
    assert.equal(calculateAddonTotal(null), 0);
  });

  it('validates grocery stock and per-user quantity caps', () => {
    const missing = validateGroceryItemEligibility({ name: 'Milk', quantity: 1 }, null);
    assert.equal(missing.valid, false);

    const capped = validateGroceryItemEligibility(
      { name: 'Oil', quantity: 3 },
      { name: 'Oil', stock: 10, maxQuantityPerUser: 2, price: 150 }
    );
    assert.equal(capped.valid, false);
    assert.match(capped.message, /up to 2/);

    const noStock = validateGroceryItemEligibility(
      { name: 'Atta', quantity: 5 },
      { name: 'Atta', stock: 3, maxQuantityPerUser: 0, price: 220 }
    );
    assert.equal(noStock.valid, false);
    assert.match(noStock.message, /only 3 left/);

    const ok = validateGroceryItemEligibility(
      { name: 'Atta', quantity: 2 },
      { name: 'Atta', stock: 5, maxQuantityPerUser: 3, price: 220, discountPrice: 199 }
    );
    assert.equal(ok.valid, true);
    assert.equal(ok.unitPrice, 199);
    assert.equal(ok.totalPrice, 398);
  });

  it('blocks food price tampering and overrides base item price with DB price', () => {
    const dbItem = { _id: 'm1', name: 'Paneer Tikka', price: 240 };

    const tampered = validateFoodOrderItem({ name: 'Paneer Tikka', price: 10, quantity: 1 }, dbItem, 'Spice Hub');
    assert.equal(tampered.valid, false);

    const inflated = validateFoodOrderItem({ name: 'Paneer Tikka', price: 999, quantity: 2 }, dbItem, 'Spice Hub');
    assert.equal(inflated.valid, true);
    assert.equal(inflated.validatedItem.price, 240);
    assert.equal(inflated.lineTotal, 480);

    const withAddon = validateFoodOrderItem(
      { name: 'Paneer Tikka (with Cheese)', price: 280, quantity: 1, addons: [{ name: 'Cheese', price: 40 }] },
      dbItem,
      'Spice Hub'
    );
    assert.equal(withAddon.valid, true);
    assert.equal(withAddon.validatedItem.price, 280);
  });

  it('validates minimum order threshold with structured error payload', () => {
    assert.equal(checkMinimumOrder(150, 100, 'Gaon Mart').met, true);
    const fail = checkMinimumOrder(75, 100, 'Gaon Mart');
    assert.equal(fail.met, false);
    assert.equal(fail.shortfall, 25);
    assert.equal(fail.errorBody.errorType, 'MIN_ORDER_NOT_MET');
  });

  it('computes delivery fee with threshold and rain/surge mode', () => {
    assert.equal(calculateDeliveryFee(100, null), DEFAULT_DELIVERY_FEE);
    assert.equal(calculateDeliveryFee(100, { customerDeliveryFee: 25, freeDeliveryThreshold: 299 }), 25);
    assert.equal(calculateDeliveryFee(299, { customerDeliveryFee: 25, freeDeliveryThreshold: 299 }), 0);

    assert.equal(calculateSurgeFee(null), 0);
    assert.equal(calculateSurgeFee({ isRainModeActive: true }), DEFAULT_SURGE_FEE);
    assert.equal(calculateSurgeFee({ isRainModeActive: true, surgeFeeValue: 30 }), 30);
  });

  it('validates coupons and computes percentage cap, flat cap, and free delivery', () => {
    const expired = validateCouponApplicability({ isActive: false, minOrder: 0 }, { subtotal: 200, orderType: 'food', restaurantId: 'r1' });
    assert.equal(expired.valid, false);

    const minFail = validateCouponApplicability({ isActive: true, code: 'SAVE50', minOrder: 300 }, { subtotal: 200, orderType: 'food', restaurantId: 'r1' });
    assert.equal(minFail.valid, false);

    const restFail = validateCouponApplicability(
      { isActive: true, minOrder: 100, applicableRestaurants: ['r2'] },
      { subtotal: 200, orderType: 'food', restaurantId: 'r1' }
    );
    assert.equal(restFail.valid, false);

    assert.deepEqual(
      calculateCouponDiscount({ type: 'percentage', discount: 50, maxDiscount: 100 }, 500, 25),
      { couponDiscount: 100, deliveryFee: 25 }
    );
    assert.deepEqual(
      calculateCouponDiscount({ type: 'flat', discount: 200 }, 120, 25),
      { couponDiscount: 120, deliveryFee: 25 }
    );
    assert.deepEqual(
      calculateCouponDiscount({ type: 'free_delivery' }, 200, 25),
      { couponDiscount: 0, deliveryFee: 0 }
    );
  });

  it('applies ZaikaCoins only when requested, fee > 0, and enough coins exist', () => {
    const applied = calculateZaikaCoinsDiscount({ useZaikaCoins: true, deliveryFee: 25, availableCoins: ZAIKA_COINS_REQUIRED });
    assert.equal(applied.applied, true);
    assert.equal(applied.deliveryFee, 0);
    assert.equal(applied.coinsToDeduct, ZAIKA_COINS_REQUIRED);

    const insufficient = calculateZaikaCoinsDiscount({ useZaikaCoins: true, deliveryFee: 25, availableCoins: 5 });
    assert.equal(insufficient.applied, false);
    assert.equal(insufficient.deliveryFee, 25);

    const alreadyFree = calculateZaikaCoinsDiscount({ useZaikaCoins: true, deliveryFee: 0, availableCoins: 20 });
    assert.equal(alreadyFree.applied, false);
  });

  it('computes non-negative final totals and delivery commission', () => {
    assert.equal(calculateOrderTotals({ subtotal: 200, deliveryFee: 25, surgeFee: 15, couponDiscount: 50 }).totalAmount, 190);
    assert.equal(calculateOrderTotals({ subtotal: 50, deliveryFee: 0, surgeFee: 0, couponDiscount: 100 }).totalAmount, 0);
    assert.equal(calculateDeliveryCommission(500, 12), 60);
  });
});
