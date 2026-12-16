const { toCents, fromCents } = require('../utils/apiResponse');

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const DAY_NAMES = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday',
];

const LOCATION_PROVINCE_ALIASES = {
  'metro manila': 'Metro Manila',
  'ncr': 'Metro Manila',
  'tawi-tawi': 'Tawi-Tawi',
  'tawi tawi': 'Tawi-Tawi',
  'zamboanga del sur': 'Zamboanga del Sur',
  'cebu': 'Cebu',
  'davao del sur': 'Davao del Sur',
};

const LOCATION_REGION_ALIASES = {
  'ncr': 'National Capital Region (NCR)',
  'national capital region': 'National Capital Region (NCR)',
  'national capital region (ncr)': 'National Capital Region (NCR)',
  'barmm': 'Bangsamoro Autonomous Region in Muslim Mindanao (BARMM)',
  'bangsamoro autonomous region in muslim mindanao (barmm)': 'Bangsamoro Autonomous Region in Muslim Mindanao (BARMM)',
  'region vii': 'Central Visayas (Region VII)',
  'central visayas': 'Central Visayas (Region VII)',
  'central visayas (region vii)': 'Central Visayas (Region VII)',
  'region ix': 'Zamboanga Peninsula (Region IX)',
  'zamboanga peninsula': 'Zamboanga Peninsula (Region IX)',
  'zamboanga peninsula (region ix)': 'Zamboanga Peninsula (Region IX)',
  'region xi': 'Davao Region (Region XI)',
  'davao region': 'Davao Region (Region XI)',
  'davao region (region xi)': 'Davao Region (Region XI)',
};

const PAYMENT_CATEGORY_MAP = {
  'Cash on Delivery': 'Cash',
  GCash: 'E-Wallet',
  'Bank Transfer': 'Bank',
};

const normalizeText = (value, fallback = 'Unknown') => {
  if (value === null || value === undefined) {
    return fallback;
  }
  const trimmed = String(value).trim().replace(/\s+/g, ' ');
  return trimmed.length > 0 ? trimmed : fallback;
};

const normalizeLocationValue = (value, aliasMap = null, fallback = 'Unknown') => {
  const cleaned = normalizeText(value, fallback);
  if (aliasMap) {
    const mapped = aliasMap[cleaned.toLowerCase()];
    if (mapped) {
      return mapped;
    }
  }
  return cleaned;
};

const standardizeDate = (rawDate) => {
  const parsed = rawDate instanceof Date ? rawDate : new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  const year = parsed.getUTCFullYear();
  const month = parsed.getUTCMonth() + 1;
  const day = parsed.getUTCDate();
  const dayOfWeek = parsed.getUTCDay();

  const dateKey = year * 10000 + month * 100 + day;
  const fullDate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  return {
    date_key: dateKey,
    full_date: fullDate,
    day_of_month: day,
    day_name: DAY_NAMES[dayOfWeek],
    month_number: month,
    month_name: MONTH_NAMES[month - 1],
    quarter: Math.ceil(month / 3),
    year_number: year,
    is_weekend: dayOfWeek === 0 || dayOfWeek === 6 ? 1 : 0,
  };
};

const transformSalesRecords = (rawRows = []) => {
  const seenOrderItemIds = new Set();
  const records = [];
  const rejected = [];
  let duplicatesRemoved = 0;

  for (const row of rawRows) {
    const orderItemId = Number(row.source_order_item_id);
    if (!Number.isInteger(orderItemId) || orderItemId <= 0) {
      rejected.push({ row, reason: 'Invalid source_order_item_id' });
      continue;
    }

    if (seenOrderItemIds.has(orderItemId)) {
      duplicatesRemoved += 1;
      continue;
    }
    seenOrderItemIds.add(orderItemId);

    const productId = Number(row.source_product_id);
    const userId = Number(row.source_user_id);
    const quantity = Number(row.quantity);

    if (!Number.isInteger(productId) || productId <= 0 || !Number.isInteger(userId) || userId <= 0) {
      rejected.push({ source_order_item_id: orderItemId, reason: 'Missing or invalid product/user identifier' });
      continue;
    }

    if (!Number.isInteger(quantity) || quantity <= 0) {
      rejected.push({ source_order_item_id: orderItemId, reason: 'Invalid quantity' });
      continue;
    }

    const unitPriceCents = toCents(row.unit_price);
    const discountCents = Math.max(0, toCents(row.discount_amount || 0));
    if (unitPriceCents < 0) {
      rejected.push({ source_order_item_id: orderItemId, reason: 'Negative unit_price' });
      continue;
    }

    const dateDim = standardizeDate(row.placed_at || row.paid_at);
    if (!dateDim) {
      rejected.push({ source_order_item_id: orderItemId, reason: 'Invalid transaction date' });
      continue;
    }

    const grossCents = unitPriceCents * quantity;
    const clampedDiscountCents = Math.min(grossCents, discountCents);
    const totalSalesCents = grossCents - clampedDiscountCents;

    const firstName = normalizeText(row.first_name, 'Customer');
    const lastName = normalizeText(row.last_name, '');
    const fullName = normalizeText(`${firstName} ${lastName}`, 'Customer');

    const paymentMethod = normalizeText(row.payment_method, 'Cash on Delivery');
    const paymentCategory = PAYMENT_CATEGORY_MAP[paymentMethod] || 'Other';

    records.push({
      source_order_item_id: orderItemId,
      date: dateDim,
      product: {
        source_product_id: productId,
        sku: normalizeText(row.sku, `SKU-${productId}`),
        product_name: normalizeText(row.product_name_snapshot, `Product #${productId}`),
        category_name: normalizeText(row.category_name_snapshot, 'Uncategorized'),
        brand_name: normalizeText(row.brand_name_snapshot, 'Unbranded'),
        current_price: fromCents(toCents(row.current_price || row.unit_price)).toFixed(2),
      },
      customer: {
        source_user_id: userId,
        full_name: fullName,
        email: normalizeText(row.email, `user${userId}@example.com`).toLowerCase(),
      },
      location: {
        city: normalizeLocationValue(row.shipping_city, null, 'Unknown City'),
        province: normalizeLocationValue(row.shipping_province, LOCATION_PROVINCE_ALIASES, 'Unknown Province'),
        region: normalizeLocationValue(row.shipping_region, LOCATION_REGION_ALIASES, 'Unknown Region'),
      },
      payment: {
        payment_method: paymentMethod,
        payment_category: paymentCategory,
      },
      measures: {
        quantity,
        unit_price: fromCents(unitPriceCents).toFixed(2),
        discount_amount: fromCents(clampedDiscountCents).toFixed(2),
        total_sales: fromCents(totalSalesCents).toFixed(2),
      },
    });
  }

  return {
    records,
    rejected,
    stats: {
      extractedCount: rawRows.length,
      transformedCount: records.length,
      rejectedCount: rejected.length,
      duplicatesRemoved,
    },
  };
};

module.exports = {
  transformSalesRecords,
  standardizeDate,
  normalizeLocationValue,
};
