# Lupus Care Backend — Care Store & Admin Dashboard API Contract (Phase 14)

> **Source of Truth:** This document reflects the exact implemented Prisma models, Zod validation schemas, server-side pricing rules, and all 14 REST endpoints under `/api/v1/care-store` matching Flutter's `CareProductModel`, `CareBundleModel`, `CareCartItemModel`, and the Admin Dashboard.

---

## 1. Overview & Conventions

- **Base URL (Local):** `http://localhost:5000/api/v1/care-store` *(Android Emulator: `http://10.0.2.2:5000/api/v1/care-store`)*
- **Swagger UI:** `http://localhost:5000/api-docs` (Tag: `Care Store`)
- **Authentication & Role Access:**
  - Every endpoint requires `Authorization: Bearer <accessToken>`.
  - **Admin Dashboard endpoints** (`/admin/*`) require `role === "ADMIN"`.
  - **Patient Order endpoints** (`POST /orders`, `GET /orders/me`, `PATCH /orders/:orderId/cancel`) require `role === "PATIENT"`.
  - **Storefront Browsing endpoints** (`GET /products`, `GET /products/:productId`, `GET /bundles`) allow any authenticated user.
- **Timestamps:** ISO-8601 UTC strings (e.g., `"2026-12-16T22:00:00.000Z"`).

### Unified Response Envelope

**Success:**
```json
{
  "success": true,
  "message": "Human-readable status message",
  "data": {}
}
```

**Error:**
```json
{
  "success": false,
  "message": "Error summary message",
  "errors": [
    {
      "path": "body.deliveryAddress",
      "message": "deliveryAddress is required"
    }
  ]
}
```

---

## 2. Enums

### `CareProductCategory`
```json
["sunblock", "supplements", "skincare", "protectionGear"]
```

### `CareOrderStatus`
```json
["pending", "confirmed", "shipping", "delivered", "cancelled"]
```
- **Admin updatable statuses:** `"confirmed" | "shipping" | "delivered" | "cancelled"` (cannot update a `"cancelled"` order).
- **Patient cancellation:** Allowed only when current status is `"pending"` or `"confirmed"`.

### Storefront Product `sort` Query Values
```json
["highestDiscount", "lowestPrice", "topRated"]
```

---

## 3. Core Business Rules & Computed Fields

1. **Product Computed Pricing:**
   - `discountedPriceEgp = Number((originalPriceEgp * (1 - partnerDiscountPercent / 100)).toFixed(2))`
   - `savingsEgp = Number((originalPriceEgp - discountedPriceEgp).toFixed(2))`
2. **Bundle Computed Fields:**
   - `savingsEgp = Math.max(0, Number((originalPriceEgp - bundlePriceEgp).toFixed(2)))`
   - `productIds`: array of UUIDs of included products.
   - `products`: concise product summaries (`id`, `nameAr`, `nameEn`, `brand`, `category`, `subtitleAr`, `subtitleEn`, `originalPriceEgp`, `partnerDiscountPercent`, `discountedPriceEgp`, `savingsEgp`, `inStock`, `isActive`).
3. **Server-Side Order Calculation (`POST /orders`):**
   - Executed inside `prisma.$transaction`.
   - Accepts `items` (individual products) and/or `bundles` (monthly bundles); at least one entry in `items` or `bundles` is required.
   - For `items`: fetches all requested `productIds` from the database and verifies each exists and has `isActive === true && inStock === true` (`400` otherwise).
   - For `bundles`: fetches all requested `bundleIds` and verifies each exists, has `isActive === true`, has at least 1 product, and all of its included products have `isActive === true && inStock === true` (`400` otherwise). Each bundle is priced at `bundle.bundlePriceEgp` (with `bundle.originalPriceEgp` as its original unit price) and recorded in `CareOrderItem` with `productId: null`.
   - Duplicate `productId` or `bundleId` entries are merged and validated so total quantity per entry does not exceed `20`.
   - Server computes `unitOriginalPriceEgp`, `unitDiscountedPriceEgp`, `lineTotalEgp`, `subtotalEgp`, `savingsEgp`, `deliveryFeeEgp` (`0`), and `totalEgp` (client prices are never trusted).

---

## 4. Admin Dashboard Endpoints (`ADMIN` only)

### 4.1 Create Product
`POST /api/v1/care-store/admin/products`

**Request Body:**
```json
{
  "nameAr": "واقي شمس لاروش بوزيه أنثيليوس SPF 50+",
  "nameEn": "La Roche-Posay Anthelios Invisible Fluid SPF 50+",
  "brand": "La Roche-Posay",
  "category": "sunblock",
  "subtitleAr": "حماية فائقة من الأشعة فوق البنفسجية UVA/UVB",
  "subtitleEn": "Ultra-high broad-spectrum UVA/UVB protection",
  "whySafeAr": "خالٍ من العطور والبارابين ومناسب للبشرة الحساسة لمرضى الذئبة",
  "whySafeEn": "Fragrance-free, paraben-free, non-comedogenic for photosensitive lupus skin",
  "highlightsAr": ["SPF 50+", "مقاوم للماء", "خالٍ من العطور"],
  "highlightsEn": ["SPF 50+", "Water resistant", "Fragrance-free"],
  "originalPriceEgp": 850,
  "partnerDiscountPercent": 20,
  "promoCode": "LUPUSSUN20",
  "rating": 4.9,
  "reviewsCount": 42,
  "inStock": true,
  "isActive": true
}
```

**Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Care product created successfully",
  "data": {
    "product": {
      "id": "b6d9f1a0-7b2e-4f4a-9c5d-111111111111",
      "nameAr": "واقي شمس لاروش بوزيه أنثيليوس SPF 50+",
      "nameEn": "La Roche-Posay Anthelios Invisible Fluid SPF 50+",
      "brand": "La Roche-Posay",
      "category": "sunblock",
      "subtitleAr": "حماية فائقة من الأشعة فوق البنفسجية UVA/UVB",
      "subtitleEn": "Ultra-high broad-spectrum UVA/UVB protection",
      "whySafeAr": "خالٍ من العطور والبارابين ومناسب للبشرة الحساسة لمرضى الذئبة",
      "whySafeEn": "Fragrance-free, paraben-free, non-comedogenic for photosensitive lupus skin",
      "highlightsAr": ["SPF 50+", "مقاوم للماء", "خالٍ من العطور"],
      "highlightsEn": ["SPF 50+", "Water resistant", "Fragrance-free"],
      "originalPriceEgp": 850,
      "partnerDiscountPercent": 20,
      "discountedPriceEgp": 680,
      "savingsEgp": 170,
      "promoCode": "LUPUSSUN20",
      "rating": 4.9,
      "reviewsCount": 42,
      "inStock": true,
      "isActive": true,
      "createdAt": "2026-12-16T22:00:00.000Z",
      "updatedAt": "2026-12-16T22:00:00.000Z"
    }
  }
}
```

### 4.2 Update Product
`PATCH /api/v1/care-store/admin/products/:productId`

- Accepts any subset of product fields (at least one field required).
- Returns `200 OK` with `{ product }` or `404` if not found.

### 4.3 Delete Product
`DELETE /api/v1/care-store/admin/products/:productId`

- Returns `200 OK` with `{ "id": "<productId>" }` or `404` if not found.

### 4.4 Create Bundle
`POST /api/v1/care-store/admin/bundles`

**Request Body:**
```json
{
  "titleAr": "باقة الحماية اليومية من الشمس",
  "titleEn": "Daily Sun Protection Bundle",
  "descAr": "مجموعة متكاملة للحماية من الأشعة فوق البنفسجية طوال اليوم",
  "descEn": "Complete daily UV protection routine for lupus patients",
  "originalPriceEgp": 1500,
  "bundlePriceEgp": 1150,
  "isActive": true,
  "productIds": [
    "b6d9f1a0-7b2e-4f4a-9c5d-111111111111",
    "c7e0a2b1-8c3f-4a5b-8d6e-222222222222"
  ]
}
```

**Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Care bundle created successfully",
  "data": {
    "bundle": {
      "id": "d8f1b3c2-9d4a-4b6c-7e8f-333333333333",
      "titleAr": "باقة الحماية اليومية من الشمس",
      "titleEn": "Daily Sun Protection Bundle",
      "descAr": "مجموعة متكاملة للحماية من الأشعة فوق البنفسجية طوال اليوم",
      "descEn": "Complete daily UV protection routine for lupus patients",
      "originalPriceEgp": 1500,
      "bundlePriceEgp": 1150,
      "savingsEgp": 350,
      "isActive": true,
      "productIds": [
        "b6d9f1a0-7b2e-4f4a-9c5d-111111111111",
        "c7e0a2b1-8c3f-4a5b-8d6e-222222222222"
      ],
      "products": [
        {
          "id": "b6d9f1a0-7b2e-4f4a-9c5d-111111111111",
          "nameAr": "واقي شمس لاروش بوزيه أنثيليوس SPF 50+",
          "nameEn": "La Roche-Posay Anthelios Invisible Fluid SPF 50+",
          "brand": "La Roche-Posay",
          "category": "sunblock",
          "subtitleAr": "حماية فائقة من الأشعة فوق البنفسجية UVA/UVB",
          "subtitleEn": "Ultra-high broad-spectrum UVA/UVB protection",
          "originalPriceEgp": 850,
          "partnerDiscountPercent": 20,
          "discountedPriceEgp": 680,
          "savingsEgp": 170,
          "inStock": true,
          "isActive": true
        }
      ],
      "createdAt": "2026-12-16T22:05:00.000Z",
      "updatedAt": "2026-12-16T22:05:00.000Z"
    }
  }
}
```

### 4.5 Update Bundle
`PATCH /api/v1/care-store/admin/bundles/:bundleId`

- Accepts any subset of bundle fields including `productIds` (replaces bundle items atomically when provided).
- Returns `200 OK` with `{ bundle }`.

### 4.6 Delete Bundle
`DELETE /api/v1/care-store/admin/bundles/:bundleId`

- Returns `200 OK` with `{ "id": "<bundleId>" }`.

### 4.7 List All Store Orders
`GET /api/v1/care-store/admin/orders?page=1&limit=20&status=pending`

- Returns `{ orders, pagination }` where each order includes `items` and `patient` (`id`, `name`, `phone`, `email`).

### 4.8 Update Order Status
`PATCH /api/v1/care-store/admin/orders/:orderId/status`

**Request Body:**
```json
{
  "status": "confirmed"
}
```
- Allowed values: `"confirmed"`, `"shipping"`, `"delivered"`, `"cancelled"`.
- Returns `400` if order is already `"cancelled"`.

---

## 5. Patient & Storefront Endpoints

### 5.1 List Active Products
`GET /api/v1/care-store/products?page=1&limit=20&category=sunblock&search=SPF&inStockOnly=true&sort=highestDiscount`

- Always filters `isActive === true`.
- `search` matches `nameAr`, `nameEn`, `brand`, `subtitleAr`, `subtitleEn` (case-insensitive).
- `sort`: `highestDiscount` | `lowestPrice` | `topRated` (defaults to newest).
- Returns `200 OK` with `{ products, pagination }`.

### 5.2 Get Single Product Details
`GET /api/v1/care-store/products/:productId`

- Returns `200 OK` with `{ product }`, or `404` if not found or inactive.

### 5.3 List Active Monthly Bundles
`GET /api/v1/care-store/bundles`

- Returns `200 OK` with `{ bundles }` (where `isActive === true`), each including `savingsEgp`, `productIds`, and `products`.

### 5.4 Create Order from Cart (`PATIENT` only)
`POST /api/v1/care-store/orders`

- At least one entry in `items` or `bundles` is required.
- Bundles are priced at `bundlePriceEgp` rather than the sum of individual product prices.

**Request Body:**
```json
{
  "items": [
    {
      "productId": "b6d9f1a0-7b2e-4f4a-9c5d-111111111111",
      "quantity": 2
    }
  ],
  "bundles": [
    {
      "bundleId": "d8f1b3c2-9d4a-4b6c-7e8f-333333333333",
      "quantity": 1
    }
  ],
  "deliveryAddress": "15 شارع التحرير، الدقي، الجيزة",
  "phone": "+201001234567",
  "notes": "الاتصال قبل الوصول بنصف ساعة",
  "promoCode": "LUPUSSUN20"
}
```

**Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Care order created successfully",
  "data": {
    "order": {
      "id": "e9a2c4d3-1e5b-4c7d-8f9a-444444444444",
      "patientId": "f0b3d5e4-2f6c-4d8e-9a0b-555555555555",
      "status": "pending",
      "deliveryAddress": "15 شارع التحرير، الدقي، الجيزة",
      "phone": "+201001234567",
      "notes": "الاتصال قبل الوصول بنصف ساعة",
      "promoCode": "LUPUSSUN20",
      "subtotalEgp": 1700,
      "savingsEgp": 340,
      "deliveryFeeEgp": 0,
      "totalEgp": 1360,
      "items": [
        {
          "id": "a1b2c3d4-3a7d-4e9f-0b1c-666666666666",
          "orderId": "e9a2c4d3-1e5b-4c7d-8f9a-444444444444",
          "productId": "b6d9f1a0-7b2e-4f4a-9c5d-111111111111",
          "productNameAr": "واقي شمس لاروش بوزيه أنثيليوس SPF 50+",
          "productNameEn": "La Roche-Posay Anthelios Invisible Fluid SPF 50+",
          "unitOriginalPriceEgp": 850,
          "unitDiscountedPriceEgp": 680,
          "quantity": 2,
          "lineTotalEgp": 1360
        }
      ],
      "createdAt": "2026-12-16T22:10:00.000Z",
      "updatedAt": "2026-12-16T22:10:00.000Z"
    }
  }
}
```

### 5.5 List My Orders (`PATIENT` only)
`GET /api/v1/care-store/orders/me?page=1&limit=20&status=pending`

- Returns `200 OK` with `{ orders, pagination }`.

### 5.6 Cancel My Order (`PATIENT` owner only)
`PATCH /api/v1/care-store/orders/:orderId/cancel`

- Allowed only when `status === "pending"` or `status === "confirmed"`.
- Returns `200 OK` with `{ order }`.

---

## 6. Error Reference

| HTTP Status | Scenario |
| :--- | :--- |
| `400 Bad Request` | Zod validation failed (missing fields, invalid UUID, `quantity` outside `1..20`, empty update body), product unavailable/out of stock, invalid `productIds` in bundle, or order cannot be cancelled/updated in current status. |
| `401 Unauthorized` | Missing, expired, or invalid Bearer token. |
| `403 Forbidden` | Non-ADMIN calling `/admin/*`, non-PATIENT calling `/orders` or `/orders/me`, or PATIENT trying to cancel another patient's order. |
| `404 Not Found` | Product, bundle, order, or patient profile not found. |
