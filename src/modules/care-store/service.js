import { prisma } from '../../config/prisma.js';
import { ApiError } from '../../utils/apiError.js';
import { notifyUser } from '../notifications/notificationDispatcher.js';
import {
  calculateProductPricing,
  formatCareBundle,
  formatCareOrder,
  formatCareProduct,
  roundTo2Decimals,
} from './helpers.js';

const buildPagination = (page, limit, total) => {
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
  };
};

const getPatientProfileByUserId = async (userId) => {
  const patient = await prisma.patientProfile.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!patient) {
    throw ApiError.notFound('Patient profile not found');
  }
  return patient;
};

const getProductByIdOrThrow = async (productId) => {
  const product = await prisma.careProduct.findUnique({
    where: { id: productId },
  });
  if (!product) {
    throw ApiError.notFound('Care product not found');
  }
  return product;
};

const getBundleByIdOrThrow = async (bundleId) => {
  const bundle = await prisma.careBundle.findUnique({
    where: { id: bundleId },
  });
  if (!bundle) {
    throw ApiError.notFound('Care bundle not found');
  }
  return bundle;
};

const verifyProductsExist = async (tx, productIds) => {
  const found = await tx.careProduct.findMany({
    where: { id: { in: productIds } },
    select: { id: true },
  });
  if (found.length !== productIds.length) {
    const foundSet = new Set(found.map((p) => p.id));
    const missing = productIds.filter((id) => !foundSet.has(id));
    throw ApiError.badRequest(`Some productIds do not exist: ${missing.join(', ')}`);
  }
};

// ============================================================================
// A) Admin Dashboard Services
// ============================================================================

export const createProduct = async (payload) => {
  const product = await prisma.careProduct.create({
    data: {
      nameAr: payload.nameAr,
      nameEn: payload.nameEn,
      brand: payload.brand,
      category: payload.category,
      subtitleAr: payload.subtitleAr,
      subtitleEn: payload.subtitleEn,
      whySafeAr: payload.whySafeAr,
      whySafeEn: payload.whySafeEn,
      highlightsAr: payload.highlightsAr ?? [],
      highlightsEn: payload.highlightsEn ?? [],
      originalPriceEgp: payload.originalPriceEgp,
      partnerDiscountPercent: payload.partnerDiscountPercent ?? 0,
      promoCode: payload.promoCode ?? null,
      rating: payload.rating ?? 4.8,
      reviewsCount: payload.reviewsCount ?? 0,
      inStock: payload.inStock ?? true,
      isActive: payload.isActive ?? true,
    },
  });

  return formatCareProduct(product);
};

export const updateProduct = async (productId, payload) => {
  await getProductByIdOrThrow(productId);

  const updated = await prisma.careProduct.update({
    where: { id: productId },
    data: payload,
  });

  return formatCareProduct(updated);
};

export const deleteProduct = async (productId) => {
  await getProductByIdOrThrow(productId);

  await prisma.careProduct.delete({
    where: { id: productId },
  });

  return { id: productId };
};

export const createBundle = async (payload) => {
  const bundle = await prisma.$transaction(async (tx) => {
    await verifyProductsExist(tx, payload.productIds);

    return tx.careBundle.create({
      data: {
        titleAr: payload.titleAr,
        titleEn: payload.titleEn,
        descAr: payload.descAr,
        descEn: payload.descEn,
        originalPriceEgp: payload.originalPriceEgp,
        bundlePriceEgp: payload.bundlePriceEgp,
        isActive: payload.isActive ?? true,
        items: {
          create: payload.productIds.map((productId) => ({ productId })),
        },
      },
      include: {
        items: {
          include: {
            product: true,
          },
        },
      },
    });
  });

  return formatCareBundle(bundle);
};

export const updateBundle = async (bundleId, payload) => {
  await getBundleByIdOrThrow(bundleId);

  const { productIds, ...bundleFields } = payload;

  const updated = await prisma.$transaction(async (tx) => {
    if (productIds !== undefined) {
      await verifyProductsExist(tx, productIds);
    }

    return tx.careBundle.update({
      where: { id: bundleId },
      data: {
        ...bundleFields,
        ...(productIds !== undefined
          ? {
              items: {
                deleteMany: {},
                create: productIds.map((productId) => ({ productId })),
              },
            }
          : {}),
      },
      include: {
        items: {
          include: {
            product: true,
          },
        },
      },
    });
  });

  return formatCareBundle(updated);
};

export const deleteBundle = async (bundleId) => {
  await getBundleByIdOrThrow(bundleId);

  await prisma.careBundle.delete({
    where: { id: bundleId },
  });

  return { id: bundleId };
};

export const adminListOrders = async ({ page, limit, status }) => {
  const where = status ? { status } : {};
  const skip = (page - 1) * limit;

  const [total, orders] = await Promise.all([
    prisma.careOrder.count({ where }),
    prisma.careOrder.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        items: true,
        patient: {
          select: {
            id: true,
            user: {
              select: {
                name: true,
                phone: true,
                email: true,
              },
            },
          },
        },
      },
    }),
  ]);

  return {
    orders: orders.map(formatCareOrder),
    pagination: buildPagination(page, limit, total),
  };
};

export const adminUpdateOrderStatus = async (orderId, status) => {
  const existing = await prisma.careOrder.findUnique({
    where: { id: orderId },
  });

  if (!existing) {
    throw ApiError.notFound('Care order not found');
  }

  if (existing.status === 'cancelled') {
    throw ApiError.badRequest('Cannot update status of a cancelled order');
  }

  const updated = await prisma.careOrder.update({
    where: { id: orderId },
    data: { status },
    include: {
      items: true,
      patient: {
        select: {
          id: true,
          userId: true,
          user: {
            select: {
              name: true,
              phone: true,
              email: true,
            },
          },
        },
      },
    },
  });

  void notifyUser({
    userId: updated.patient.userId,
    title: 'تحديث حالة طلب متجر الرعاية',
    body: `تم تحديث حالة طلبك إلى ${status}`,
    type: 'careOrder',
    data: { orderId: updated.id, status },
  });

  return formatCareOrder(updated);
};

// ============================================================================
// B) Patient & Storefront Services
// ============================================================================

export const listProducts = async ({ page, limit, category, search, inStockOnly, sort }) => {
  const where = { isActive: true };

  if (category) {
    where.category = category;
  }

  if (inStockOnly === 'true') {
    where.inStock = true;
  }

  if (search) {
    where.OR = [
      { nameAr: { contains: search, mode: 'insensitive' } },
      { nameEn: { contains: search, mode: 'insensitive' } },
      { brand: { contains: search, mode: 'insensitive' } },
      { subtitleAr: { contains: search, mode: 'insensitive' } },
      { subtitleEn: { contains: search, mode: 'insensitive' } },
    ];
  }

  if (sort === 'lowestPrice') {
    const allProducts = await prisma.careProduct.findMany({ where });
    const formatted = allProducts
      .map(formatCareProduct)
      .sort((a, b) => a.discountedPriceEgp - b.discountedPriceEgp);

    const total = formatted.length;
    const skip = (page - 1) * limit;
    return {
      products: formatted.slice(skip, skip + limit),
      pagination: buildPagination(page, limit, total),
    };
  }

  let orderBy = [{ createdAt: 'desc' }];
  if (sort === 'highestDiscount') {
    orderBy = [{ partnerDiscountPercent: 'desc' }, { createdAt: 'desc' }];
  } else if (sort === 'topRated') {
    orderBy = [{ rating: 'desc' }, { reviewsCount: 'desc' }, { createdAt: 'desc' }];
  }

  const skip = (page - 1) * limit;
  const [total, products] = await Promise.all([
    prisma.careProduct.count({ where }),
    prisma.careProduct.findMany({
      where,
      skip,
      take: limit,
      orderBy,
    }),
  ]);

  return {
    products: products.map(formatCareProduct),
    pagination: buildPagination(page, limit, total),
  };
};

export const getProductDetails = async (productId) => {
  const product = await prisma.careProduct.findUnique({
    where: { id: productId },
  });

  if (!product || !product.isActive) {
    throw ApiError.notFound('Care product not found');
  }

  return formatCareProduct(product);
};

export const listBundles = async () => {
  const bundles = await prisma.careBundle.findMany({
    where: { isActive: true },
    orderBy: { createdAt: 'desc' },
    include: {
      items: {
        include: {
          product: true,
        },
      },
    },
  });

  return bundles.map(formatCareBundle);
};

const mergeQuantities = (entries, idKey, label) => {
  const map = new Map();
  for (const entry of entries) {
    const id = entry[idKey];
    const nextQty = (map.get(id) ?? 0) + entry.quantity;
    if (nextQty > 20) {
      throw ApiError.badRequest(`Total quantity for ${label} ${id} cannot exceed 20`);
    }
    map.set(id, nextQty);
  }
  return map;
};

export const createOrder = async (userId, payload) => {
  const patient = await getPatientProfileByUserId(userId);

  const quantityByProductId = mergeQuantities(payload.items ?? [], 'productId', 'product');
  const quantityByBundleId = mergeQuantities(payload.bundles ?? [], 'bundleId', 'bundle');

  const requestedProductIds = [...quantityByProductId.keys()];
  const requestedBundleIds = [...quantityByBundleId.keys()];

  const createdOrder = await prisma.$transaction(async (tx) => {
    const [products, bundles] = await Promise.all([
      requestedProductIds.length > 0
        ? tx.careProduct.findMany({ where: { id: { in: requestedProductIds } } })
        : [],
      requestedBundleIds.length > 0
        ? tx.careBundle.findMany({
            where: { id: { in: requestedBundleIds } },
            include: { items: { include: { product: true } } },
          })
        : [],
    ]);

    const productMap = new Map(products.map((p) => [p.id, p]));
    const bundleMap = new Map(bundles.map((b) => [b.id, b]));

    for (const productId of requestedProductIds) {
      const product = productMap.get(productId);
      if (!product) {
        throw ApiError.badRequest(`Product not found: ${productId}`);
      }
      if (!product.isActive || !product.inStock) {
        throw ApiError.badRequest(
          `Product "${product.nameEn}" is currently unavailable or out of stock`
        );
      }
    }

    for (const bundleId of requestedBundleIds) {
      const bundle = bundleMap.get(bundleId);
      if (!bundle) {
        throw ApiError.badRequest(`Bundle not found: ${bundleId}`);
      }
      if (!bundle.isActive) {
        throw ApiError.badRequest(`Bundle "${bundle.titleEn}" is currently unavailable`);
      }
      if (!bundle.items || bundle.items.length === 0) {
        throw ApiError.badRequest(`Bundle "${bundle.titleEn}" has no products`);
      }
      for (const bundleItem of bundle.items) {
        const prod = bundleItem.product;
        if (!prod || !prod.isActive || !prod.inStock) {
          throw ApiError.badRequest(
            `Bundle "${bundle.titleEn}" contains an unavailable or out-of-stock product`
          );
        }
      }
    }

    let subtotalEgp = 0;
    let discountedSubtotalEgp = 0;
    const orderItemsData = [];

    for (const [productId, quantity] of quantityByProductId.entries()) {
      const product = productMap.get(productId);
      const { discountedPriceEgp } = calculateProductPricing(
        product.originalPriceEgp,
        product.partnerDiscountPercent
      );

      const lineOriginalTotal = roundTo2Decimals(product.originalPriceEgp * quantity);
      const lineTotalEgp = roundTo2Decimals(discountedPriceEgp * quantity);

      subtotalEgp = roundTo2Decimals(subtotalEgp + lineOriginalTotal);
      discountedSubtotalEgp = roundTo2Decimals(discountedSubtotalEgp + lineTotalEgp);

      orderItemsData.push({
        productId: product.id,
        productNameAr: product.nameAr,
        productNameEn: product.nameEn,
        unitOriginalPriceEgp: product.originalPriceEgp,
        unitDiscountedPriceEgp: discountedPriceEgp,
        quantity,
        lineTotalEgp,
      });
    }

    for (const [bundleId, quantity] of quantityByBundleId.entries()) {
      const bundle = bundleMap.get(bundleId);
      const unitOriginalPriceEgp = roundTo2Decimals(bundle.originalPriceEgp);
      const unitDiscountedPriceEgp = roundTo2Decimals(bundle.bundlePriceEgp);

      const lineOriginalTotal = roundTo2Decimals(unitOriginalPriceEgp * quantity);
      const lineTotalEgp = roundTo2Decimals(unitDiscountedPriceEgp * quantity);

      subtotalEgp = roundTo2Decimals(subtotalEgp + lineOriginalTotal);
      discountedSubtotalEgp = roundTo2Decimals(discountedSubtotalEgp + lineTotalEgp);

      orderItemsData.push({
        productId: null,
        productNameAr: bundle.titleAr,
        productNameEn: bundle.titleEn,
        unitOriginalPriceEgp,
        unitDiscountedPriceEgp,
        quantity,
        lineTotalEgp,
      });
    }

    const savingsEgp = roundTo2Decimals(Math.max(0, subtotalEgp - discountedSubtotalEgp));
    const deliveryFeeEgp = 0;
    const totalEgp = roundTo2Decimals(discountedSubtotalEgp + deliveryFeeEgp);

    return tx.careOrder.create({
      data: {
        patientId: patient.id,
        status: 'pending',
        deliveryAddress: payload.deliveryAddress,
        phone: payload.phone,
        notes: payload.notes ?? null,
        promoCode: payload.promoCode ?? null,
        subtotalEgp,
        savingsEgp,
        deliveryFeeEgp,
        totalEgp,
        items: {
          create: orderItemsData,
        },
      },
      include: {
        items: true,
      },
    });
  });

  return formatCareOrder(createdOrder);
};

export const listMyOrders = async (userId, { page, limit, status }) => {
  const patient = await getPatientProfileByUserId(userId);
  const where = {
    patientId: patient.id,
    ...(status ? { status } : {}),
  };
  const skip = (page - 1) * limit;

  const [total, orders] = await Promise.all([
    prisma.careOrder.count({ where }),
    prisma.careOrder.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        items: true,
      },
    }),
  ]);

  return {
    orders: orders.map(formatCareOrder),
    pagination: buildPagination(page, limit, total),
  };
};

export const cancelMyOrder = async (userId, orderId) => {
  const patient = await getPatientProfileByUserId(userId);

  const existing = await prisma.careOrder.findUnique({
    where: { id: orderId },
  });

  if (!existing) {
    throw ApiError.notFound('Care order not found');
  }

  if (existing.patientId !== patient.id) {
    throw ApiError.forbidden('You can only cancel your own orders');
  }

  if (!['pending', 'confirmed'].includes(existing.status)) {
    throw ApiError.badRequest('Only pending or confirmed orders can be cancelled');
  }

  const updated = await prisma.careOrder.update({
    where: { id: orderId },
    data: { status: 'cancelled' },
    include: {
      items: true,
    },
  });

  return formatCareOrder(updated);
};
