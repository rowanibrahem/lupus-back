export const roundTo2Decimals = (value) => Number(Number(value ?? 0).toFixed(2));

export const calculateProductPricing = (originalPriceEgp, partnerDiscountPercent = 0) => {
  const original = Number(originalPriceEgp ?? 0);
  const discount = Math.max(0, Math.min(100, Number(partnerDiscountPercent ?? 0)));
  const discountedPriceEgp = roundTo2Decimals(original * (1 - discount / 100));
  const savingsEgp = roundTo2Decimals(original - discountedPriceEgp);
  return {
    discountedPriceEgp,
    savingsEgp,
  };
};

export const formatCareProduct = (product) => {
  const { discountedPriceEgp, savingsEgp } = calculateProductPricing(
    product.originalPriceEgp,
    product.partnerDiscountPercent
  );

  return {
    id: product.id,
    nameAr: product.nameAr,
    nameEn: product.nameEn,
    brand: product.brand,
    category: product.category,
    subtitleAr: product.subtitleAr,
    subtitleEn: product.subtitleEn,
    whySafeAr: product.whySafeAr,
    whySafeEn: product.whySafeEn,
    highlightsAr: Array.isArray(product.highlightsAr) ? product.highlightsAr : [],
    highlightsEn: Array.isArray(product.highlightsEn) ? product.highlightsEn : [],
    originalPriceEgp: product.originalPriceEgp,
    partnerDiscountPercent: product.partnerDiscountPercent,
    discountedPriceEgp,
    savingsEgp,
    promoCode: product.promoCode ?? null,
    rating: product.rating,
    reviewsCount: product.reviewsCount,
    inStock: product.inStock,
    isActive: product.isActive,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
};

export const formatCareBundleProductSummary = (product) => {
  const { discountedPriceEgp, savingsEgp } = calculateProductPricing(
    product.originalPriceEgp,
    product.partnerDiscountPercent
  );

  return {
    id: product.id,
    nameAr: product.nameAr,
    nameEn: product.nameEn,
    brand: product.brand,
    category: product.category,
    subtitleAr: product.subtitleAr,
    subtitleEn: product.subtitleEn,
    originalPriceEgp: product.originalPriceEgp,
    partnerDiscountPercent: product.partnerDiscountPercent,
    discountedPriceEgp,
    savingsEgp,
    inStock: product.inStock,
    isActive: product.isActive,
  };
};

export const formatCareBundle = (bundle) => {
  const bundleItems = Array.isArray(bundle.items) ? bundle.items : [];
  const products = bundleItems
    .map((item) => item.product)
    .filter(Boolean)
    .map(formatCareBundleProductSummary);
  const productIds = products.map((p) => p.id);
  const savingsEgp = Math.max(
    0,
    roundTo2Decimals(bundle.originalPriceEgp - bundle.bundlePriceEgp)
  );

  return {
    id: bundle.id,
    titleAr: bundle.titleAr,
    titleEn: bundle.titleEn,
    descAr: bundle.descAr,
    descEn: bundle.descEn,
    originalPriceEgp: bundle.originalPriceEgp,
    bundlePriceEgp: bundle.bundlePriceEgp,
    savingsEgp,
    isActive: bundle.isActive,
    productIds,
    products,
    createdAt: bundle.createdAt,
    updatedAt: bundle.updatedAt,
  };
};

export const formatCareOrderItem = (item) => ({
  id: item.id,
  orderId: item.orderId,
  productId: item.productId ?? null,
  productNameAr: item.productNameAr,
  productNameEn: item.productNameEn,
  unitOriginalPriceEgp: item.unitOriginalPriceEgp,
  unitDiscountedPriceEgp: item.unitDiscountedPriceEgp,
  quantity: item.quantity,
  lineTotalEgp: item.lineTotalEgp,
});

export const formatCareOrder = (order) => ({
  id: order.id,
  patientId: order.patientId,
  status: order.status,
  deliveryAddress: order.deliveryAddress,
  phone: order.phone,
  notes: order.notes ?? null,
  promoCode: order.promoCode ?? null,
  subtotalEgp: order.subtotalEgp,
  savingsEgp: order.savingsEgp,
  deliveryFeeEgp: order.deliveryFeeEgp,
  totalEgp: order.totalEgp,
  items: Array.isArray(order.items) ? order.items.map(formatCareOrderItem) : [],
  createdAt: order.createdAt,
  updatedAt: order.updatedAt,
  ...(order.patient
    ? {
        patient: {
          id: order.patient.id,
          name: order.patient.user?.name ?? null,
          phone: order.patient.user?.phone ?? null,
          email: order.patient.user?.email ?? null,
        },
      }
    : {}),
});
