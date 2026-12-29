const crypto = require('crypto');

const DEFAULT_DELIVERY_FEE = 20;
const DEFAULT_SURGE_FEE = 15;
const MIN_GROCERY_ORDER = 100;
const ZAIKA_COINS_REQUIRED = 10;

/**
 * Round a currency value to 2 decimal places.
 */
const roundCurrency = (value) => Math.round(Number(value) * 100) / 100;

/**
 * Generate a unique order ID matching Order model format (ORD<timestamp><0-999>).
 */
const generateOrderId = (timestamp = Date.now(), randomSuffix = undefined) => {
  const suffix = randomSuffix !== undefined ? randomSuffix : crypto.randomInt(0, 1000);
  return `ORD${timestamp}${suffix}`;
};

/**
 * Compute effective unit price for a GroceryItem (uses discountPrice only when strictly lower).
 */
const calculateGroceryItemUnitPrice = (groceryItem) => {
  if (groceryItem && groceryItem.discountPrice && groceryItem.discountPrice < groceryItem.price) {
    return groceryItem.discountPrice;
  }
  return groceryItem.price;
};

/**
 * Sum numeric addon prices.
 */
const calculateAddonTotal = (addons) => {
  if (!Array.isArray(addons)) return 0;
  return roundCurrency(
    addons.reduce((sum, addon) => sum + (Number(addon?.price) || 0), 0)
  );
};

/**
 * Pure validation helper for a grocery item against its DB record (zero DB calls).
 */
const validateGroceryItemEligibility = (item, existingItem) => {
  if (!existingItem) {
    return { valid: false, message: `Item not available: ${item.name}` };
  }
  const qty = Number(item.quantity);
  if (existingItem.maxQuantityPerUser > 0 && qty > existingItem.maxQuantityPerUser) {
    return {
      valid: false,
      message: `You can only order up to ${existingItem.maxQuantityPerUser} of ${existingItem.name}`
    };
  }
  if (existingItem.stock < qty) {
    return {
      valid: false,
      message: `Insufficient stock for ${existingItem.name} (only ${existingItem.stock} left)`
    };
  }
  const unitPrice = calculateGroceryItemUnitPrice(existingItem);
  return {
    valid: true,
    unitPrice,
    quantity: qty,
    totalPrice: unitPrice * qty
  };
};

/**
 * Pure validation and server-side pricing helper for a food menu item (zero DB calls).
 */
const validateFoodOrderItem = (item, dbItem, restaurantName) => {
  if (!dbItem) {
    return {
      valid: false,
      message: `Menu item not found in ${restaurantName}: ${item.name}`
    };
  }
  const qty = Number(item.quantity);
  const hasAddonsSuffix = typeof item.name === 'string' && item.name.includes('(with ');
  const clientPrice = Number(item.price);
  if (clientPrice < dbItem.price) {
    return {
      valid: false,
      message: `Invalid price for ${dbItem.name}. Please refresh your cart.`
    };
  }
  const serverUnitPrice = hasAddonsSuffix ? clientPrice : dbItem.price;
  const lineTotal = serverUnitPrice * qty;
  return {
    valid: true,
    lineTotal,
    validatedItem: {
      menuItemId: dbItem._id,
      name: item.name,
      price: serverUnitPrice,
      quantity: qty,
      totalPrice: lineTotal,
      addons: Array.isArray(item.addons) ? item.addons : []
    }
  };
};

/**
 * Validate minimum order threshold and return standardized error payload if not met.
 */
const checkMinimumOrder = (subtotal, minimumAmount, restaurantName, customMessage = null) => {
  if (subtotal >= minimumAmount) {
    return { met: true };
  }
  const shortfall = minimumAmount - subtotal;
  return {
    met: false,
    shortfall,
    errorBody: {
      success: false,
      message: customMessage || `Minimum order amount is ₹${minimumAmount}. Add ₹${shortfall} more to your cart.`,
      errorType: 'MIN_ORDER_NOT_MET',
      data: {
        currentAmount: subtotal,
        minimumAmount,
        shortfall,
        restaurantName
      }
    }
  };
};

/**
 * Calculate tiered delivery fee using AppConfig values.
 */
const calculateDeliveryFee = (subtotal, config = null) => {
  let fee = config?.customerDeliveryFee !== undefined ? config.customerDeliveryFee : DEFAULT_DELIVERY_FEE;
  if (config?.freeDeliveryThreshold && subtotal >= config.freeDeliveryThreshold) {
    fee = 0;
  }
  return fee;
};

/**
 * Calculate rain/surge fee using AppConfig values.
 */
const calculateSurgeFee = (config = null) => {
  if (config?.isRainModeActive) {
    return config?.surgeFeeValue || DEFAULT_SURGE_FEE;
  }
  return 0;
};

/**
 * Validate whether a coupon can be applied to the given order context (zero DB calls).
 */
const validateCouponApplicability = (couponDoc, { subtotal, orderType, restaurantId }) => {
  const isValid = couponDoc && (typeof couponDoc.isValid === 'function' ? couponDoc.isValid() : Boolean(couponDoc.isActive));
  if (!isValid) {
    return { valid: false, message: 'Invalid or expired coupon code' };
  }
  if (subtotal < couponDoc.minOrder) {
    return {
      valid: false,
      message: `Minimum order of ₹${couponDoc.minOrder} required for coupon ${couponDoc.code}`
    };
  }
  if (
    orderType === 'food' &&
    couponDoc.applicableRestaurants &&
    couponDoc.applicableRestaurants.length > 0 &&
    !couponDoc.applicableRestaurants.some((r) => r.toString() === String(restaurantId))
  ) {
    return { valid: false, message: 'Coupon is not valid for this restaurant' };
  }
  return { valid: true };
};

/**
 * Calculate coupon discount and resulting delivery fee (zero DB calls).
 */
const calculateCouponDiscount = (couponDoc, subtotal, deliveryFee) => {
  let couponDiscount = 0;
  let updatedDeliveryFee = deliveryFee;

  if (couponDoc) {
    if (couponDoc.type === 'percentage') {
      couponDiscount = (subtotal * couponDoc.discount) / 100;
      if (couponDoc.maxDiscount) {
        couponDiscount = Math.min(couponDiscount, couponDoc.maxDiscount);
      }
    } else if (couponDoc.type === 'flat') {
      couponDiscount = Math.min(couponDoc.discount, subtotal);
    } else if (couponDoc.type === 'free_delivery') {
      updatedDeliveryFee = 0;
    }
    couponDiscount = roundCurrency(couponDiscount);
  }

  return {
    couponDiscount,
    deliveryFee: updatedDeliveryFee
  };
};

/**
 * Calculate ZaikaCoins free-delivery discount (zero DB calls).
 */
const calculateZaikaCoinsDiscount = ({
  useZaikaCoins = false,
  deliveryFee = 0,
  availableCoins = ZAIKA_COINS_REQUIRED,
  coinCost = ZAIKA_COINS_REQUIRED
}) => {
  if (useZaikaCoins && deliveryFee > 0 && availableCoins >= coinCost) {
    return {
      applied: true,
      deliveryFee: 0,
      coinsToDeduct: coinCost,
      discount: deliveryFee
    };
  }
  return {
    applied: false,
    deliveryFee,
    coinsToDeduct: 0,
    discount: 0
  };
};

/**
 * Compute final server-authoritative order totals.
 */
const calculateOrderTotals = ({ subtotal, deliveryFee, surgeFee = 0, couponDiscount = 0 }) => {
  const totalAmount = Math.max(0, roundCurrency(subtotal + deliveryFee + surgeFee - couponDiscount));
  return {
    subtotal,
    deliveryFee,
    surgeFee,
    couponDiscount,
    totalAmount
  };
};

/**
 * Calculate delivery partner commission for a delivered order.
 */
const calculateDeliveryCommission = (totalAmount, commissionPercent) => {
  return (totalAmount * commissionPercent) / 100;
};

module.exports = {
  DEFAULT_DELIVERY_FEE,
  DEFAULT_SURGE_FEE,
  MIN_GROCERY_ORDER,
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
  calculateDeliveryCommission
};
