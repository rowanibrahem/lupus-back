# Lupus Care Backend — Labs & Admin Dashboard API Contract (Phase 13)

> **Source of Truth:** This document reflects the exact implemented Prisma models, Zod validation schemas, server-side pricing rules, and all 16 REST endpoints under `/api/v1/labs` matching Flutter's `LabModel`, `LabTestOfferModel`, `LabReviewModel`, `LabBookingModel`, and the Admin Dashboard.

---

## 1. Overview & Conventions

- **Base URL (Local):** `http://localhost:5000/api/v1/labs` *(Android Emulator: `http://10.0.2.2:5000/api/v1/labs`)*
- **Swagger UI:** `http://localhost:5000/api-docs` (Tag: `Labs`)
- **Authentication & Role Access:**
  - Every endpoint requires `Authorization: Bearer <accessToken>`.
  - **Admin Dashboard endpoints** (`/admin/*`) require `role === "ADMIN"`.
  - **Patient booking & review creation & self-list endpoints** (`/bookings/me`, `/bookings/:bookingId/cancel`, `POST /:labId/bookings`, `POST /:labId/reviews`) require `role === "PATIENT"`.
  - **Directory, Lab Details & Review Helpful Toggle** (`GET /`, `GET /:labId`, `POST /:labId/reviews/:reviewId/helpful`) allow any authenticated user.
- **Date & Time Formats:**
  - `bookingDate`: `"YYYY-MM-DD"` (stored as PostgreSQL `DATE`).
  - `createdAt`, `updatedAt`: ISO-8601 UTC strings (e.g., `"2026-12-16T22:00:00.000Z"`).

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
      "path": "body.address",
      "message": "address is required when sampleMethod is homeSample"
    }
  ]
}
```

---

## 2. Enums

### `UserRole` (Updated)
```json
["PATIENT", "DOCTOR", "PHARMACY", "FAMILY", "ORGANIZATION", "ADMIN"]
```

### `LabSampleMethod`
```json
["branch", "homeSample"]
```

### `LabBookingStatus`
```json
["pending", "confirmed", "sampleCollected", "completed", "cancelled"]
```
- **Admin updatable statuses:** `"confirmed" | "sampleCollected" | "completed" | "cancelled"` (cannot update a `"cancelled"` booking).
- **Patient cancellation:** Allowed only when current status is `"pending"` or `"confirmed"`.

### Directory `sort` Query Values
```json
["highestDiscount", "topRated", "newest", "nearest"]
```

---

## 3. Core Business Rules

1. **Discount & Server-Side Pricing:**
   - Effective discount: `appliedDiscountPercent = lab.isPartner ? lab.discountPercent : 0`.
   - Test offer `discountedPriceEgp`: `round2(originalPriceEgp * (1 - appliedDiscountPercent / 100))`.
   - Booking `finalPriceEgp` (computed exclusively by the server):
     ```
     finalPriceEgp = round2(discountedPriceEgp + (sampleMethod === "homeSample" ? lab.homeSampleFeeEgp : 0))
     ```
   - `promoCode` on booking is copied from `lab.promoCode` when `appliedDiscountPercent > 0`, otherwise `null`.
2. **Home Sample Validation (`POST /:labId/bookings`):**
   - `bookingDate` must be `>= today` (`400` if in the past).
   - If `sampleMethod === "homeSample"`:
     - `lab.hasHomeSample` must be `true` (`400` otherwise).
     - `address` must be provided and non-empty (`400` otherwise).
3. **Directory Search (`GET /api/v1/labs?search=...`):**
   - Searches across lab `nameAr`, `nameEn`, `cityAr`, `cityEn`, `addressAr`, `addressEn` **AND** offered tests (`nameAr`, `nameEn`, `code`).
   - When `search` is provided, each returned lab includes `matchingTests` containing the matching test offers (with `discountedPriceEgp`).
4. **Ratings:**
   - `averageRating`: rounded to 1 decimal place (`0` if no reviews).
   - `reviewsCount`: total review count.
   - `ratingBreakdown`: `{ "1": 0, "2": 0, "3": 1, "4": 3, "5": 10 }`.

---

## 4. Admin Dashboard Endpoints (`ADMIN` only)

### 4.1 Create Lab
`POST /api/v1/labs/admin`

**Request Body:**
```json
{
  "nameAr": "معامل المختبر",
  "nameEn": "Al Mokhtabar Labs",
  "cityAr": "القاهرة",
  "cityEn": "Cairo",
  "addressAr": "15 شارع التحرير، الدقي",
  "addressEn": "15 El Tahrir St, Dokki",
  "workingHoursAr": "يومياً 8 ص - 11 م",
  "workingHoursEn": "Daily 8 AM - 11 PM",
  "phone": "19014",
  "isOpenNow": true,
  "hasHomeSample": true,
  "homeSampleFeeEgp": 50,
  "isPartner": true,
  "discountPercent": 20,
  "promoCode": "LUPUS20",
  "latitude": 30.0385,
  "longitude": 31.2121
}
```

**Response `201 Created`:**
```json
{
  "success": true,
  "message": "Lab created successfully",
  "data": {
    "lab": {
      "id": "b7f2c1a0-1111-4222-8333-444455556666",
      "nameAr": "معامل المختبر",
      "nameEn": "Al Mokhtabar Labs",
      "cityAr": "القاهرة",
      "cityEn": "Cairo",
      "addressAr": "15 شارع التحرير، الدقي",
      "addressEn": "15 El Tahrir St, Dokki",
      "workingHoursAr": "يومياً 8 ص - 11 م",
      "workingHoursEn": "Daily 8 AM - 11 PM",
      "phone": "19014",
      "isOpenNow": true,
      "hasHomeSample": true,
      "homeSampleFeeEgp": 50,
      "isPartner": true,
      "discountPercent": 20,
      "promoCode": "LUPUS20",
      "latitude": 30.0385,
      "longitude": 31.2121,
      "distanceKm": null,
      "averageRating": 0,
      "reviewsCount": 0,
      "testsCount": 0,
      "createdAt": "2026-12-16T22:00:00.000Z",
      "updatedAt": "2026-12-16T22:00:00.000Z"
    }
  }
}
```

### 4.2 Update Lab
`PATCH /api/v1/labs/admin/:labId`
- Partial body of any lab fields (at least one required). Returns `200 OK` with `{ lab }`, or `404` if not found.

### 4.3 Delete Lab
`DELETE /api/v1/labs/admin/:labId`
- Deletes lab and cascades tests, bookings, and reviews. Returns `200 OK` with `{ id }`, or `404` if not found.

### 4.4 Add Single Test Offer
`POST /api/v1/labs/admin/:labId/tests`

**Request Body:**
```json
{
  "nameAr": "تحليل الأجسام المضادة للنواة (ANA)",
  "nameEn": "Antinuclear Antibody (ANA)",
  "code": "ANA",
  "category": "lupus",
  "originalPriceEgp": 450,
  "resultEtaAr": "خلال 24 ساعة",
  "resultEtaEn": "Within 24 hours"
}
```

**Response `201 Created`:**
```json
{
  "success": true,
  "message": "Lab test offer created successfully",
  "data": {
    "test": {
      "id": "a1b2c3d4-1111-4222-8333-444455556666",
      "labId": "b7f2c1a0-1111-4222-8333-444455556666",
      "nameAr": "تحليل الأجسام المضادة للنواة (ANA)",
      "nameEn": "Antinuclear Antibody (ANA)",
      "code": "ANA",
      "category": "lupus",
      "originalPriceEgp": 450,
      "discountedPriceEgp": 360,
      "resultEtaAr": "خلال 24 ساعة",
      "resultEtaEn": "Within 24 hours",
      "createdAt": "2026-12-16T22:05:00.000Z"
    }
  }
}
```

### 4.5 Bulk Import Test Offers (up to 200 items — Excel Import)
`POST /api/v1/labs/admin/:labId/tests/bulk`

**Request Body:**
```json
{
  "tests": [
    {
      "nameAr": "صورة دم كاملة (CBC)",
      "nameEn": "Complete Blood Count (CBC)",
      "code": "CBC",
      "category": "general",
      "originalPriceEgp": 200,
      "resultEtaAr": "خلال 6 ساعات",
      "resultEtaEn": "Within 6 hours"
    },
    {
      "nameAr": "سرعة الترسيب (ESR)",
      "nameEn": "Erythrocyte Sedimentation Rate (ESR)",
      "code": "ESR",
      "category": "lupus",
      "originalPriceEgp": 120,
      "resultEtaAr": "خلال 4 ساعات",
      "resultEtaEn": "Within 4 hours"
    }
  ]
}
```

**Response `201 Created`:**
```json
{
  "success": true,
  "message": "2 lab test offers created successfully",
  "data": {
    "labId": "b7f2c1a0-1111-4222-8333-444455556666",
    "insertedCount": 2,
    "tests": [
      {
        "id": "...",
        "labId": "b7f2c1a0-1111-4222-8333-444455556666",
        "nameAr": "صورة دم كاملة (CBC)",
        "nameEn": "Complete Blood Count (CBC)",
        "code": "CBC",
        "category": "general",
        "originalPriceEgp": 200,
        "discountedPriceEgp": 160,
        "resultEtaAr": "خلال 6 ساعات",
        "resultEtaEn": "Within 6 hours",
        "createdAt": "2026-12-16T22:06:00.000Z"
      }
    ]
  }
}
```

### 4.6 Update Test Offer
`PATCH /api/v1/labs/admin/:labId/tests/:testId`
- Partial update of test fields (`nameAr`, `nameEn`, `code`, `category`, `originalPriceEgp`, `resultEtaAr`, `resultEtaEn`). Returns `200 OK` with `{ test }`.

### 4.7 Delete Test Offer
`DELETE /api/v1/labs/admin/:labId/tests/:testId`
- Returns `200 OK` with `{ id, labId }`.

### 4.8 List All Lab Bookings
`GET /api/v1/labs/admin/bookings?page=1&limit=20&labId=&status=&date=2026-12-20`
- Returns `200 OK` with `{ bookings, pagination }`. Each booking includes `lab` and `patient` (`id`, `name`, `phone`, `email`).

### 4.9 Update Booking Status
`PATCH /api/v1/labs/admin/bookings/:bookingId/status`

**Request Body:**
```json
{
  "status": "confirmed"
}
```
- Allowed values: `confirmed`, `sampleCollected`, `completed`, `cancelled`.
- Returns `400` if booking is already `cancelled`.

---

## 5. Patient & Directory Endpoints

### 5.1 List My Lab Bookings (`PATIENT` only)
`GET /api/v1/labs/bookings/me?page=1&limit=20&status=pending`
- Returns `200 OK` with `{ bookings, pagination }`.

### 5.2 Cancel My Lab Booking (`PATIENT` owner only)
`PATCH /api/v1/labs/bookings/:bookingId/cancel`
- Allowed only when status is `pending` or `confirmed` (`400` otherwise; `403` if not owner).
- Returns `200 OK` with `{ booking }`.

### 5.3 Search & Filter Labs Directory
`GET /api/v1/labs?page=1&limit=20&search=ANA&city=Cairo&partnerOnly=true&homeSampleOnly=true&openNow=true&lat=30.0444&lng=31.2357&sort=nearest`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Labs retrieved successfully",
  "data": {
    "labs": [
      {
        "id": "b7f2c1a0-1111-4222-8333-444455556666",
        "nameAr": "معامل المختبر",
        "nameEn": "Al Mokhtabar Labs",
        "cityAr": "القاهرة",
        "cityEn": "Cairo",
        "addressAr": "15 شارع التحرير، الدقي",
        "addressEn": "15 El Tahrir St, Dokki",
        "workingHoursAr": "يومياً 8 ص - 11 م",
        "workingHoursEn": "Daily 8 AM - 11 PM",
        "phone": "19014",
        "isOpenNow": true,
        "hasHomeSample": true,
        "homeSampleFeeEgp": 50,
        "isPartner": true,
        "discountPercent": 20,
        "promoCode": "LUPUS20",
        "latitude": 30.0385,
        "longitude": 31.2121,
        "distanceKm": 2.4,
        "averageRating": 4.8,
        "reviewsCount": 5,
        "testsCount": 12,
        "matchingTests": [
          {
            "id": "...",
            "labId": "b7f2c1a0-1111-4222-8333-444455556666",
            "nameAr": "تحليل الأجسام المضادة للنواة (ANA)",
            "nameEn": "Antinuclear Antibody (ANA)",
            "code": "ANA",
            "category": "lupus",
            "originalPriceEgp": 450,
            "discountedPriceEgp": 360,
            "resultEtaAr": "خلال 24 ساعة",
            "resultEtaEn": "Within 24 hours",
            "createdAt": "2026-12-16T22:05:00.000Z"
          }
        ],
        "createdAt": "2026-12-16T22:00:00.000Z",
        "updatedAt": "2026-12-16T22:00:00.000Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 1,
      "totalPages": 1,
      "hasNextPage": false
    }
  }
}
```

### 5.4 Get Lab Details
`GET /api/v1/labs/:labId?testSearch=ANA&category=lupus`
- Returns `200 OK` with `{ lab: { ...summary, ratingBreakdown, tests, reviews } }`.

### 5.5 Create Lab Booking (`PATIENT` only)
`POST /api/v1/labs/:labId/bookings`

**Request Body:**
```json
{
  "testId": "a1b2c3d4-1111-4222-8333-444455556666",
  "sampleMethod": "homeSample",
  "bookingDate": "2026-12-20",
  "timeSlot": "10:00 ص",
  "address": "22 شارع جامعة الدول، المهندسين"
}
```

**Response `201 Created`:**
```json
{
  "success": true,
  "message": "Lab booking created successfully",
  "data": {
    "booking": {
      "id": "...",
      "labId": "b7f2c1a0-1111-4222-8333-444455556666",
      "testId": "a1b2c3d4-1111-4222-8333-444455556666",
      "patientId": "...",
      "testNameAr": "تحليل الأجسام المضادة للنواة (ANA)",
      "testNameEn": "Antinuclear Antibody (ANA)",
      "sampleMethod": "homeSample",
      "bookingDate": "2026-12-20",
      "timeSlot": "10:00 ص",
      "originalPriceEgp": 450,
      "appliedDiscountPercent": 20,
      "homeSampleFeeEgp": 50,
      "finalPriceEgp": 410,
      "promoCode": "LUPUS20",
      "address": "22 شارع جامعة الدول، المهندسين",
      "status": "pending",
      "createdAt": "2026-12-16T22:10:00.000Z",
      "updatedAt": "2026-12-16T22:10:00.000Z"
    }
  }
}
```

### 5.6 Create Lab Review (`PATIENT` only)
`POST /api/v1/labs/:labId/reviews`

**Request Body:**
```json
{
  "rating": 5,
  "comment": "سحب العينة كان سريع ونتيجة التحليل دقيقة.",
  "reviewerName": "سارة أحمد",
  "tags": ["دقة النتائج", "سرعة الخدمة"]
}
```
- `reviewerName` is optional (max 100 chars). When omitted or empty, falls back to the authenticated patient's name.
- Returns `201 Created` with `{ review }` (including `reviewerName`).

### 5.7 Toggle Helpful Vote on Lab Review
`POST /api/v1/labs/:labId/reviews/:reviewId/helpful`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Lab review helpful vote toggled successfully",
  "data": {
    "reviewId": "...",
    "helpfulCount": 1,
    "isMarkedHelpfulByMe": true
  }
}
```

---

## 6. Common Error Cases

| HTTP Status | Scenario |
|---|---|
| `400 Bad Request` | Zod validation failed (e.g. `> 200` tests in bulk, `rating` outside `1..5`, `bookingDate` in the past, `homeSample` without `address`, `homeSample` on lab with `hasHomeSample: false`, cancelling a `completed` booking, updating a `cancelled` booking) |
| `401 Unauthorized` | Missing, expired, or invalid Bearer access token |
| `403 Forbidden` | Non-`ADMIN` calling `/admin/*`, non-`PATIENT` creating booking/review or listing `/bookings/me`, or patient cancelling another patient's booking |
| `404 Not Found` | `labId`, `testId`, `bookingId`, or `reviewId` does not exist |
