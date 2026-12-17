import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import * as careStoreService from './service.js';

// ============================================================================
// A) Admin Dashboard Controllers
// ============================================================================

export const createProduct = asyncHandler(async (req, res) => {
  const product = await careStoreService.createProduct(req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Care product created successfully',
    data: { product },
  });
});

export const updateProduct = asyncHandler(async (req, res) => {
  const product = await careStoreService.updateProduct(req.params.productId, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Care product updated successfully',
    data: { product },
  });
});

export const deleteProduct = asyncHandler(async (req, res) => {
  const result = await careStoreService.deleteProduct(req.params.productId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Care product deleted successfully',
    data: result,
  });
});

export const createBundle = asyncHandler(async (req, res) => {
  const bundle = await careStoreService.createBundle(req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Care bundle created successfully',
    data: { bundle },
  });
});

export const updateBundle = asyncHandler(async (req, res) => {
  const bundle = await careStoreService.updateBundle(req.params.bundleId, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Care bundle updated successfully',
    data: { bundle },
  });
});

export const deleteBundle = asyncHandler(async (req, res) => {
  const result = await careStoreService.deleteBundle(req.params.bundleId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Care bundle deleted successfully',
    data: result,
  });
});

export const adminListOrders = asyncHandler(async (req, res) => {
  const result = await careStoreService.adminListOrders(req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Care store orders retrieved successfully',
    data: result,
  });
});

export const adminUpdateOrderStatus = asyncHandler(async (req, res) => {
  const order = await careStoreService.adminUpdateOrderStatus(
    req.params.orderId,
    req.body.status
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Care order status updated successfully',
    data: { order },
  });
});

// ============================================================================
// B) Patient & Storefront Controllers
// ============================================================================

export const listProducts = asyncHandler(async (req, res) => {
  const result = await careStoreService.listProducts(req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Care products retrieved successfully',
    data: result,
  });
});

export const getProductDetails = asyncHandler(async (req, res) => {
  const product = await careStoreService.getProductDetails(req.params.productId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Care product retrieved successfully',
    data: { product },
  });
});

export const listBundles = asyncHandler(async (req, res) => {
  const bundles = await careStoreService.listBundles();
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Care bundles retrieved successfully',
    data: { bundles },
  });
});

export const createOrder = asyncHandler(async (req, res) => {
  const order = await careStoreService.createOrder(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Care order created successfully',
    data: { order },
  });
});

export const listMyOrders = asyncHandler(async (req, res) => {
  const result = await careStoreService.listMyOrders(req.user.id, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Patient care orders retrieved successfully',
    data: result,
  });
});

export const cancelMyOrder = asyncHandler(async (req, res) => {
  const order = await careStoreService.cancelMyOrder(req.user.id, req.params.orderId);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Care order cancelled successfully',
    data: { order },
  });
});
