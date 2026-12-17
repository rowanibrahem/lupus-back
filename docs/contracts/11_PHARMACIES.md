# Lupus Care Backend — Pharmacies & Pharmacy Portal API Contract (Flutter Integration Guide)

> **Source of Truth:** This document reflects the exact implemented Prisma models, Zod validation schemas, business logic rules, prescription file upload rules, Socket.IO events, and all 18 REST endpoints under `/api/v1/pharmacies` matching Flutter's `lib/features/pharmacies` and `lib/features/pharmacy_portal` screens.

---

## 1. Overview & Conventions

- **Base URL (Local):** `http://localhost:5000/api/v1/pharmacies` *(Android Emulator: `http://10.0.2.2:5000/api/v1/pharmacies`)*
- **Swagger UI:** `http://localhost:5000/api-docs` (Tag: `Pharmacies`)
- **Authentication & Role Access:**
  - Every endpoint requires `Authorization: Bearer <accessToken>`.
  - **Pharmacy Portal endpoints** (`/portal/*`) require `role === "PHARMACY"`.
  - **Patient Reservation & Prescription endpoints** (`/reservations/me`, `/reservations/:orderId/cancel`, `POST /:pharmacyId/reservations`, `POST /:pharmacyId/prescriptions`) require `role === "PATIENT"`.
  - **Pharmacy–Patient Chat endpoints** (`/chats`, `/chats/:peerUserId/messages`) allow `role === "PHARMACY"` or `role === "PATIENT"` (one side must be `PHARMACY` and the other `PATIENT`).
  - **Directory & Details** (`GET /`, `GET /:pharmacyId`) allow any authenticated user.
- **Pharmacy–Patient Chat:** Implemented under `/api/v1/pharmacies/chats` (REST) + `pharmacy:message:send` / `pharmacy:message:new` / `pharmacy:typing` (Socket.IO) reusing `ChatThread` (`type = "PHARMACY_PATIENT"`), `ChatParticipant`, and `ChatMessage`.
- **Timestamps:** ISO-8601 UTC strings (e.g., `"2026-12-16T21:40:00.000Z"`).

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
      "path": "body.quantity",
      "message": "quantity must not exceed 20"
    }
  ]
}
```

---

## 2. Enums

### `MedicineAvailability`
```json
["inStock", "lowStock", "outOfStock"]
```

### `PharmacyMedicineCategory`
```json
["lupusCore", "immunosuppressant", "supplements", "painRelief", "general"]
```

### `ReservationFulfillment`
```json
["pickup", "delivery"]
```

### `ReservationStatus`
```json
["pending", "confirmed", "preparing", "ready", "cancelled"]
```
- **Pharmacy Portal updatable statuses:** `"confirmed" | "preparing" | "ready" | "cancelled"` (cannot update an already `"cancelled"` order).
- **Patient cancellation:** Allowed only when current status is `"pending"` or `"confirmed"`.

### Directory `sort` Query Values
```json
["topRated", "newest", "nearest"]
```

---

## 3. Core Business Rules & Computed Fields

1. **PharmacyMedicine:**
   - `isAvailable`: computed boolean (`availability !== "outOfStock"`).
2. **PharmacyProfile:**
   - Always includes `userId` (needed to open chat via `/chats/:peerUserId/messages`).
   - `availableMedsCount`: count of medicines with `availability !== "outOfStock"`.
   - `hasLupusCoreMedsAvailable`: `true` if any available medicine has `category` in `["lupusCore", "immunosuppressant"]`.
3. **PharmacyReservation (Medicine Reservation & Prescription Order):**
   - `prescriptionStorageKey` is **never** exposed in any response.
   - `isPrescriptionOrder`: `Boolean(prescriptionFileUrl || prescriptionFileName)`.
   - `totalPriceEgp`: `(unitPriceEgp * quantity) + (fulfillment === "delivery" ? deliveryFeeEgp : 0)`.
   - Server sets `unitPriceEgp` from `PharmacyMedicine.priceEgp` and `deliveryFeeEgp` from `PharmacyProfile.deliveryFee` (or `0` for `pickup`).
   - For medicine reservations (`POST /:pharmacyId/reservations`):
     - Pharmacy must have `isOpenNow === true` (`400` if closed).
     - Medicine must belong to the pharmacy (`404` if not) and `availability !== "outOfStock"` (`400` if out of stock).
     - If `fulfillment === "delivery"`, pharmacy must have `hasDelivery === true` and `deliveryAddress` must be provided (`400` otherwise).
   - For prescription uploads (`POST /:pharmacyId/prescriptions`, `multipart/form-data`):
     - Single file in field `prescription` (`pdf`, `jpg`, `jpeg`, `png`, `webp`; max `5MB`).
     - Uploaded to `prescriptions` folder via `storageService` (with automatic orphan cleanup if DB save fails).

---

## 4. Pharmacy Portal Endpoints (`PHARMACY` only)

### 4.1 Get Portal Dashboard
`GET /api/v1/pharmacies/portal/dashboard`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Pharmacy portal dashboard retrieved successfully",
  "data": {
    "pharmacy": {
      "id": "uuid",
      "userId": "uuid",
      "pharmacyName": "صيدلية الشفاء التخصصية",
      "pharmacistName": "د. أحمد محمود",
      "area": "المعادي",
      "contactNumber": "01012345678",
      "address": "شارع 9، المعادي، القاهرة",
      "workingHours": "9 ص - 12 ص",
      "isOpenNow": true,
      "is24Hours": false,
      "hasDelivery": true,
      "deliveryFee": 20,
      "deliveryEta": "30 - 45 دقيقة",
      "isLupusPartner": true,
      "lupusDiscountPercent": 10,
      "rating": 4.8,
      "reviewsCount": 42,
      "latitude": 29.9602,
      "longitude": 31.2569,
      "distanceKm": null,
      "availableMedsCount": 12,
      "hasLupusCoreMedsAvailable": true,
      "createdAt": "2026-12-16T21:00:00.000Z",
      "updatedAt": "2026-12-16T21:30:00.000Z"
    },
    "isOpenNow": true,
    "pendingOrdersCount": 3,
    "availableMedsCount": 10,
    "lowOrOutMedsCount": 2,
    "recentOrders": []
  }
}
```

### 4.2 Toggle Open Status
`PATCH /api/v1/pharmacies/portal/status`

**Body:**
```json
{
  "isOpenNow": false
}
```
**Response `200 OK`:** `{ "success": true, "message": "...", "data": { "pharmacy": { ... } } }`

### 4.3 Update Portal Profile
`PATCH /api/v1/pharmacies/portal/profile`

**Body (at least 1 field required):**
```json
{
  "pharmacyName": "صيدلية الشفاء التخصصية",
  "pharmacistName": "د. أحمد محمود",
  "area": "المعادي",
  "address": "شارع 9، المعادي، القاهرة",
  "contactNumber": "01012345678",
  "workingHours": "24 ساعة",
  "is24Hours": true,
  "hasDelivery": true,
  "deliveryFee": 25,
  "deliveryEta": "30 - 45 دقيقة",
  "isLupusPartner": true,
  "lupusDiscountPercent": 15,
  "latitude": 29.9602,
  "longitude": 31.2569
}
```
**Errors:** `400` if empty body or `lupusDiscountPercent` outside `0..100`.

### 4.4 List Portal Medicines
`GET /api/v1/pharmacies/portal/medicines?page=1&limit=20&search=&category=&availability=`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Pharmacy medicines retrieved successfully",
  "data": {
    "medicines": [
      {
        "id": "uuid",
        "pharmacyId": "uuid",
        "name": "بلاكوينيل 200 مجم",
        "nameEn": "Plaquenil 200mg",
        "scientificName": "Hydroxychloroquine",
        "strength": "200 mg • 60 قرص",
        "priceEgp": 185,
        "availability": "inStock",
        "isAvailable": true,
        "category": "lupusCore",
        "requiresPrescription": true,
        "alternative": "هيدروكوينيل 200 مجم",
        "createdAt": "2026-12-16T21:00:00.000Z",
        "updatedAt": "2026-12-16T21:00:00.000Z"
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

### 4.5 Add Medicine to Inventory
`POST /api/v1/pharmacies/portal/medicines`

**Body:**
```json
{
  "name": "بلاكوينيل 200 مجم",
  "nameEn": "Plaquenil 200mg",
  "scientificName": "Hydroxychloroquine",
  "strength": "200 mg • 60 قرص",
  "priceEgp": 185,
  "availability": "inStock",
  "category": "lupusCore",
  "requiresPrescription": true,
  "alternative": "هيدروكوينيل 200 مجم"
}
```
**Response `201 Created`:** `{ "success": true, "message": "...", "data": { "medicine": { ... } } }`

### 4.6 Update Medicine
`PATCH /api/v1/pharmacies/portal/medicines/:medicineId`

**Body (at least 1 field required — e.g. quick availability toggle):**
```json
{
  "availability": "lowStock",
  "priceEgp": 195
}
```
**Errors:** `400` empty body, `403` not owned by pharmacy, `404` medicine not found.

### 4.7 Delete Medicine
`DELETE /api/v1/pharmacies/portal/medicines/:medicineId`

**Response `200 OK`:** `{ "success": true, "message": "...", "data": { "deletedId": "uuid" } }`

### 4.8 List Portal Orders
`GET /api/v1/pharmacies/portal/orders?page=1&limit=20&status=pending&type=prescription`
- `type`: `"medicine"` | `"prescription"`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Pharmacy orders retrieved successfully",
  "data": {
    "orders": [
      {
        "id": "uuid",
        "pharmacyId": "uuid",
        "patientId": "uuid",
        "medicineId": null,
        "medicineName": "طلب صرف روشتة طبية",
        "strength": null,
        "quantity": 1,
        "unitPriceEgp": 0,
        "deliveryFeeEgp": 20,
        "totalPriceEgp": 20,
        "fulfillment": "delivery",
        "status": "pending",
        "deliveryAddress": "15 شارع التحرير، الدقي",
        "notes": "يرجى التأكد من الجرعة",
        "isPrescriptionOrder": true,
        "prescriptionFileUrl": "/uploads/prescriptions/...",
        "prescriptionFileName": "rx.jpg",
        "pharmacistReply": null,
        "suggestedAlternative": null,
        "pharmacy": {
          "id": "uuid",
          "userId": "uuid",
          "pharmacyName": "صيدلية الشفاء التخصصية",
          "address": "شارع 9، المعادي",
          "contactNumber": "01012345678"
        },
        "patient": {
          "id": "uuid",
          "userId": "uuid",
          "name": "سارة أحمد",
          "phone": "01098765432"
        },
        "createdAt": "2026-12-16T21:10:00.000Z",
        "updatedAt": "2026-12-16T21:10:00.000Z"
      }
    ],
    "pagination": { "page": 1, "limit": 20, "total": 1, "totalPages": 1, "hasNextPage": false }
  }
}
```

### 4.9 Update Portal Order
`PATCH /api/v1/pharmacies/portal/orders/:orderId`

**Body (at least 1 field required):**
```json
{
  "status": "confirmed",
  "unitPriceEgp": 240,
  "pharmacistReply": "الروشتة جاهزة وتم تسعير الأدوية، سيتم التوصيل خلال 35 دقيقة",
  "suggestedAlternative": null
}
```
**Errors:** `400` if order is already `cancelled` or empty body, `403` not owned, `404` not found.

---

## 5. Patient Reservations Endpoints (`PATIENT` only)

### 5.1 List My Reservations
`GET /api/v1/pharmacies/reservations/me?page=1&limit=20&status=`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Your pharmacy reservations retrieved successfully",
  "data": {
    "reservations": [],
    "pagination": { "page": 1, "limit": 20, "total": 0, "totalPages": 0, "hasNextPage": false }
  }
}
```

### 5.2 Cancel My Reservation
`PATCH /api/v1/pharmacies/reservations/:orderId/cancel`

**Response `200 OK`:** `{ "success": true, "message": "Reservation cancelled successfully", "data": { "reservation": { ... } } }`
**Errors:** `400` if status is not `pending` or `confirmed`, `403` not owned, `404` not found.

---

## 6. Pharmacy–Patient Chat (`PHARMACY` & `PATIENT`)

### 6.1 List Chats
`GET /api/v1/pharmacies/chats`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Pharmacy chats retrieved successfully",
  "data": {
    "chats": [
      {
        "threadId": "uuid",
        "peer": {
          "userId": "uuid",
          "name": "د. أحمد محمود",
          "role": "PHARMACY",
          "pharmacyName": "صيدلية الشفاء التخصصية",
          "isOnline": true,
          "lastSeenAt": "2026-12-16T21:30:00.000Z"
        },
        "lastMessage": {
          "id": "uuid",
          "text": "الدواء متوفر ويمكننا تجهيزه الآن",
          "senderId": "uuid",
          "createdAt": "2026-12-16T21:31:00.000Z"
        },
        "unreadCount": 1
      }
    ]
  }
}
```

### 6.2 Get / Init Chat Messages
`GET /api/v1/pharmacies/chats/:peerUserId/messages?page=1&limit=30`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Pharmacy chat messages retrieved successfully",
  "data": {
    "threadId": "uuid",
    "peer": {
      "userId": "uuid",
      "name": "د. أحمد محمود",
      "role": "PHARMACY",
      "pharmacyName": "صيدلية الشفاء التخصصية",
      "isOnline": true,
      "lastSeenAt": "2026-12-16T21:30:00.000Z"
    },
    "messages": [
      {
        "id": "uuid",
        "threadId": "uuid",
        "senderId": "uuid",
        "text": "هل دواء بلاكوينيل 200 متوفر حالياً؟",
        "attachedMedicine": {
          "id": "uuid",
          "name": "بلاكوينيل 200 مجم",
          "priceEgp": 185,
          "strength": "200 mg • 60 قرص"
        },
        "isFromPharmacy": false,
        "isMe": true,
        "createdAt": "2026-12-16T21:30:00.000Z"
      }
    ],
    "pagination": { "page": 1, "limit": 30, "total": 1, "totalPages": 1, "hasNextPage": false }
  }
}
```

### 6.3 Send Chat Message (REST)
`POST /api/v1/pharmacies/chats/:peerUserId/messages`

**Body:**
```json
{
  "text": "هل دواء بلاكوينيل 200 متوفر حالياً؟",
  "attachedMedicineId": "uuid (optional)"
}
```
**Response `201 Created`:** `{ "success": true, "message": "Message sent successfully", "data": { "message": { ... } } }`
Also emits `pharmacy:message:new` to the peer via Socket.IO.

### 6.4 Socket.IO Real-Time Events

Connect with JWT in `auth: { token: accessToken }` or `Authorization: Bearer <accessToken>`.

- **Client → Server: `pharmacy:message:send`**
  - Payload: `{ "peerUserId": "uuid", "text": "مرحباً", "attachedMedicineId": "uuid (optional)" }`
  - Ack: `{ "success": true, "data": { "message": { ... } } }` or `{ "success": false, "statusCode": 400, "message": "..." }`
- **Server → Client: `pharmacy:message:new`**
  - Payload: `PharmacyChatMessage` (`id`, `threadId`, `senderId`, `text`, `attachedMedicine`, `isFromPharmacy`, `isMe`, `createdAt`)
- **Client → Server / Server → Client: `pharmacy:typing`**
  - Client emits: `{ "peerUserId": "uuid", "isTyping": true }`
  - Peer receives: `{ "userId": "sender-uuid", "isTyping": true }`

---

## 7. Pharmacies Directory, Details, Reservation & Prescription Upload

### 7.1 Browse & Search Pharmacies
`GET /api/v1/pharmacies?page=1&limit=20&search=&area=&openNow=true&open24Hours=&hasDelivery=&lupusMeds=&lat=30.0444&lng=31.2357&sort=topRated`

- `search` searches across `pharmacyName`, `area`, `address`, and **available medicines** (`name`, `nameEn`, `scientificName`).
- When `lat` and `lng` are provided, `distanceKm` is calculated using the Haversine formula (or `null` if coordinates are missing); `sort=nearest` sorts closest-first.
- When `search` is provided, each pharmacy object includes `matchingMedicines: PharmacyMedicine[]`.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Pharmacies directory retrieved successfully",
  "data": {
    "pharmacies": [
      {
        "id": "uuid",
        "userId": "uuid",
        "pharmacyName": "صيدلية الشفاء التخصصية",
        "area": "المعادي",
        "isOpenNow": true,
        "hasDelivery": true,
        "deliveryFee": 20,
        "availableMedsCount": 12,
        "hasLupusCoreMedsAvailable": true,
        "matchingMedicines": []
      }
    ],
    "pagination": { "page": 1, "limit": 20, "total": 1, "totalPages": 1, "hasNextPage": false }
  }
}
```

### 7.2 Get Pharmacy Details & Inventory
`GET /api/v1/pharmacies/:pharmacyId?medicineSearch=&category=`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Pharmacy details retrieved successfully",
  "data": {
    "pharmacy": { ... },
    "medicines": [ ... ]
  }
}
```

### 7.3 Reserve a Medicine (`PATIENT` only)
`POST /api/v1/pharmacies/:pharmacyId/reservations`

**Body:**
```json
{
  "medicineId": "uuid",
  "quantity": 2,
  "fulfillment": "delivery",
  "deliveryAddress": "15 شارع التحرير، الدقي، الجيزة",
  "notes": "الاتصال قبل الوصول"
}
```
**Response `201 Created`:** `{ "success": true, "message": "Medicine reservation created successfully", "data": { "reservation": { ... } } }`
**Errors:** `400` pharmacy closed / medicine out of stock / delivery not supported / missing `deliveryAddress`, `404` pharmacy or medicine not found.

### 7.4 Upload Prescription (`PATIENT` only, `multipart/form-data`)
`POST /api/v1/pharmacies/:pharmacyId/prescriptions`

**Form Data:**
- `prescription`: File (`pdf`, `jpg`, `jpeg`, `png`, `webp`; max `5MB`) — **required**
- `fulfillment`: `"pickup"` | `"delivery"` — **required**
- `deliveryAddress`: string (required if `fulfillment === "delivery"`)
- `notes`: string (optional)

**Response `201 Created`:** `{ "success": true, "message": "Prescription order submitted successfully", "data": { "reservation": { ... } } }`
**Errors:** `400` missing or invalid file / >5MB / pharmacy closed / missing `deliveryAddress`, `404` pharmacy not found.
