# Lupus Care Backend — Communities, Donations & Organization Portal API Contract (Flutter Integration Guide)

> **Source of Truth:** This document reflects the exact implemented Prisma models, Zod validation schemas, business logic rules, serializers, Socket.IO events, and all 22 REST endpoints under `/api/v1/communities` matching Flutter's `lib/features/community_support` and `lib/features/organization_portal` screens.

---

## 1. Overview & Conventions

- **Base URL (Local):** `http://localhost:5000/api/v1/communities` *(Android Emulator: `http://10.0.2.2:5000/api/v1/communities`)*
- **Swagger UI:** `http://localhost:5000/api-docs` (Tag: `Communities`)
- **Authentication & Role Access:**
  - Every endpoint requires `Authorization: Bearer <accessToken>`.
  - **Organization Portal endpoints** (`/portal/*`) require `role === "ORGANIZATION"`.
  - **Community, Donations, Medical Cases, Contributions, and Charity Chat endpoints** allow any authenticated user (with ownership checks on delete/toggle and pair validation on chat).
- **Date & Time Formats:**
  - All timestamps (`createdAt`, `updatedAt`, `donatedAt`, `lastSeenAt`) are ISO-8601 UTC strings (e.g. `"2026-12-16T21:30:00.000Z"`).
- **Charity–Donor Chat:** Implemented under `/api/v1/communities/chats` (REST) + `charity:message:send` / `charity:message:new` / `charity:typing` (Socket.IO), reusing `ChatThread` (`type = "CHARITY_DONOR"`), `ChatParticipant`, and `ChatMessage`.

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
      "path": "body.amount",
      "message": "Donation amount must be greater than 0"
    }
  ]
}
```

---

## 2. Enums

### `DonationPaymentMethod`
```json
["creditCard", "vodafoneCash"]
```

### `DonationItemCategory`
```json
["medicine", "medicalSupplies", "other"]
```

### `ContributionStatus`
```json
["available", "delivered"]
```

### `MedicalCaseType`
```json
["medicine", "bloodDonation"]
```

### `CaseUrgency`
```json
["urgent", "normal"]
```

---

## 3. Core Business Rules & Computed Fields

1. **Financial Support Case (`FinancialSupportCase`):**
   - `remainingAmount = Math.max(0, targetAmount - collectedAmount)`
   - `progress = targetAmount <= 0 ? 0 : Math.min(1, collectedAmount / targetAmount)`
   - `percent = Math.round(progress * 100)`
   - `isCompleted = remainingAmount <= 0`
2. **Financial Donation (`POST /financial-cases/:caseId/donate`):**
   - Executed atomically inside `prisma.$transaction`.
   - Rejects with `404` if case does not exist.
   - Rejects with `400` if `remainingAmount <= 0` (already completed), `amount <= 0`, or `amount > remainingAmount` (with a message showing the remaining EGP amount).
   - Increments `collectedAmount`, creates a `DonationReceipt`, and returns `{ receipt, financialCase }`.
3. **Medical Need Case (`MedicalNeedCase`):**
   - `isLinkedToCharity`: `Boolean(organizationId)`
   - `organizationLabel`: `organization.organizationName` if linked, otherwise `"طلب مباشر من مستخدم"`
   - `requestTypeLabel`: `"التبرع بالدم"` (`bloodDonation`) or `"احتياج دواء"` (`medicine`)
   - `urgencyLabel`: `"عاجل"` (`urgent`) or `"عادي"` (`normal`)
4. **Contribution Item (`ContributionItem`):**
   - `donor`: `{ userId, name, phone }`
   - `isLinkedToCharity`: `Boolean(organizationId)`
   - `isDelivered`: `status === "delivered"`

---

## 4. Organization Portal Endpoints (`ORGANIZATION` only)

### 4.1 Get Portal Dashboard
`GET /api/v1/communities/portal/dashboard`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Organization portal dashboard retrieved successfully",
  "data": {
    "organization": {
      "id": "org-uuid",
      "userId": "user-uuid",
      "organizationName": "جمعية الأمل لدعم مرضى الذئبة",
      "address": "القاهرة - مدينة نصر",
      "contactNumber": "01012345678",
      "email": "hope@charity.org",
      "city": "القاهرة",
      "fieldOfWork": "رعاية مرضى الأمراض المناعية",
      "websiteOrFacebookLink": "https://facebook.com/hope",
      "description": "جمعية خيرية لدعم مرضى الذئبة الحمراء",
      "availableServices": ["الدعم المادي", "أدوية", "دعم نفسي"],
      "financialCasesCount": 3,
      "medicalCasesCount": 2,
      "contributionsCount": 4,
      "createdAt": "2026-12-16T20:00:00.000Z",
      "updatedAt": "2026-12-16T20:00:00.000Z"
    },
    "totalCollectedEgp": 18500,
    "financialCasesCount": 3,
    "medicalCasesCount": 2,
    "availableContributionsCount": 3,
    "receiptsCount": 14,
    "recentReceipts": [
      {
        "id": "receipt-uuid",
        "caseId": "case-uuid",
        "organizationId": "org-uuid",
        "donorUserId": "donor-uuid",
        "amount": 500,
        "method": "vodafoneCash",
        "donatedAt": "2026-12-16T21:10:00.000Z",
        "donor": { "userId": "donor-uuid", "name": "سارة محمد" },
        "financialCase": { "id": "case-uuid", "title": "توفير علاج بلاكوينيل" }
      }
    ]
  }
}
```

### 4.2 Update Portal Profile
`PATCH /api/v1/communities/portal/profile`

**Request Body:** (At least one field required; empty `{}` returns `400`)
```json
{
  "organizationName": "جمعية الأمل الخيرية",
  "description": "وصف محدث للجمعية",
  "address": "المعادي - القاهرة",
  "contactNumber": "01099998888",
  "fieldOfWork": "الدعم الطبي والمادي",
  "websiteOrFacebookLink": "https://hope-charity.org",
  "availableServices": ["الدعم المادي", "أدوية", "تحاليل طبية"]
}
```

**Response `200 OK`:** `{ "organization": { ... } }`

### 4.3 Create Financial Support Case
`POST /api/v1/communities/portal/financial-cases`

**Request Body:**
```json
{
  "title": "توفير جلسات علاج شهرية",
  "description": "مساعدة 10 مرضى في تكاليف العلاج الشهري",
  "targetAmount": 20000
}
```

**Response `201 Created`:** `{ "financialCase": { ... } }`

### 4.4 Delete Financial Support Case
`DELETE /api/v1/communities/portal/financial-cases/:caseId`

**Response `200 OK`:** `{ "deletedId": "case-uuid" }`  
**Errors:** `403` if owned by another organization, `404` if not found.

### 4.5 Create Medical Need Case (Portal)
`POST /api/v1/communities/portal/medical-cases`

**Request Body:**
```json
{
  "title": "مطلوب دواء CellCept 500mg",
  "description": "مريض بحاجة ماسة لعلبتين بشكل عاجل",
  "caseType": "medicine",
  "urgency": "urgent",
  "phone": "01012345678",
  "location": "القاهرة - شبرا",
  "customQuickMessage": "أود المساعدة في توفير هذا الدواء"
}
```

**Response `201 Created`:** `{ "medicalCase": { ... } }`

### 4.6 Delete Medical Need Case (Portal)
`DELETE /api/v1/communities/portal/medical-cases/:caseId`

**Response `200 OK`:** `{ "deletedId": "case-uuid" }`

### 4.7 List Organization Receipts
`GET /api/v1/communities/portal/receipts?page=1&limit=20`

**Response `200 OK`:** `{ "receipts": [ ... ], "pagination": { "page": 1, "limit": 20, "total": 14, "totalPages": 1, "hasNextPage": false } }`

---

## 5. Financial Cases, Donations, Medical Cases & Contributions

### 5.1 List Financial Support Cases
`GET /api/v1/communities/financial-cases?page=1&limit=20&organizationId=&onlyActive=true`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Financial support cases retrieved successfully",
  "data": {
    "financialCases": [
      {
        "id": "case-uuid",
        "organizationId": "org-uuid",
        "title": "توفير جلسات علاج شهرية",
        "description": "مساعدة 10 مرضى في تكاليف العلاج الشهري",
        "targetAmount": 20000,
        "collectedAmount": 5000,
        "remainingAmount": 15000,
        "progress": 0.25,
        "percent": 25,
        "isCompleted": false,
        "createdAt": "2026-12-16T21:00:00.000Z",
        "updatedAt": "2026-12-16T21:05:00.000Z",
        "organization": {
          "id": "org-uuid",
          "userId": "org-user-uuid",
          "organizationName": "جمعية الأمل الخيرية",
          "contactNumber": "01012345678"
        }
      }
    ],
    "pagination": { "page": 1, "limit": 20, "total": 1, "totalPages": 1, "hasNextPage": false }
  }
}
```

### 5.2 Donate to Financial Support Case
`POST /api/v1/communities/financial-cases/:caseId/donate`

**Request Body:**
```json
{
  "amount": 500,
  "method": "creditCard"
}
```

**Response `201 Created`:**
```json
{
  "success": true,
  "message": "Donation completed successfully",
  "data": {
    "receipt": {
      "id": "receipt-uuid",
      "caseId": "case-uuid",
      "organizationId": "org-uuid",
      "donorUserId": "user-uuid",
      "amount": 500,
      "method": "creditCard",
      "donatedAt": "2026-12-16T21:15:00.000Z",
      "donor": { "userId": "user-uuid", "name": "أحمد علي" },
      "financialCase": { "id": "case-uuid", "title": "توفير جلسات علاج شهرية" },
      "organization": { "id": "org-uuid", "organizationName": "جمعية الأمل الخيرية" }
    },
    "financialCase": {
      "id": "case-uuid",
      "targetAmount": 20000,
      "collectedAmount": 5500,
      "remainingAmount": 14500,
      "progress": 0.275,
      "percent": 28,
      "isCompleted": false
    }
  }
}
```
**Errors:** `400` if already completed or `amount > remainingAmount`, `404` if case not found.

### 5.3 My Donation Receipts
`GET /api/v1/communities/donations/me?page=1&limit=20`

**Response `200 OK`:** `{ "donations": [ ... ], "pagination": { ... } }`

### 5.4 List Medical Need Cases
`GET /api/v1/communities/medical-cases?page=1&limit=20&caseType=medicine&urgency=urgent&organizationId=&search=`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Medical need cases retrieved successfully",
  "data": {
    "medicalCases": [
      {
        "id": "med-case-uuid",
        "createdByUserId": "user-uuid",
        "organizationId": null,
        "title": "مطلوب متبرع بالدم فصيلة O-",
        "description": "مريضة ذئبة بمستشفى الدمرداش بحاجة لنقل دم",
        "caseType": "bloodDonation",
        "urgency": "urgent",
        "phone": "01122334455",
        "location": "مستشفى الدمرداش - العباسية",
        "customQuickMessage": null,
        "isLinkedToCharity": false,
        "organizationLabel": "طلب مباشر من مستخدم",
        "requestTypeLabel": "التبرع بالدم",
        "urgencyLabel": "عاجل",
        "createdAt": "2026-12-16T21:20:00.000Z"
      }
    ],
    "pagination": { ... }
  }
}
```

### 5.5 Create Medical Need Case
`POST /api/v1/communities/medical-cases`

**Request Body:**
```json
{
  "title": "مطلوب متبرع بالدم فصيلة O-",
  "description": "مريضة ذئبة بمستشفى الدمرداش بحاجة لنقل دم",
  "caseType": "bloodDonation",
  "urgency": "urgent",
  "phone": "01122334455",
  "location": "مستشفى الدمرداش - العباسية",
  "customQuickMessage": "أستطيع التبرع اليوم",
  "organizationId": null
}
```
**Response `201 Created`:** `{ "medicalCase": { ... } }`

### 5.6 Delete Medical Need Case
`DELETE /api/v1/communities/medical-cases/:caseId`  
Allowed for `createdByUserId` or the linked organization's user (`403` otherwise).

### 5.7 List Contributions
`GET /api/v1/communities/contributions?page=1&limit=20&category=medicine&status=available&organizationId=&search=`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Contributions retrieved successfully",
  "data": {
    "contributions": [
      {
        "id": "contrib-uuid",
        "donorUserId": "user-uuid",
        "organizationId": null,
        "title": "فائض دواء بلاكوينيل 200 مجم",
        "description": "علبتان غير مفتوحتين، صلاحية سارية",
        "phone": "01234567890",
        "category": "medicine",
        "status": "available",
        "itemName": "Plaquenil 200mg",
        "quantity": "2 علبة",
        "expiryDate": "2027-08",
        "location": "الإسكندرية - سموحة",
        "donor": {
          "userId": "user-uuid",
          "name": "منى حسن",
          "phone": "01234567890"
        },
        "isLinkedToCharity": false,
        "organizationLabel": null,
        "isDelivered": false,
        "createdAt": "2026-12-16T21:25:00.000Z",
        "updatedAt": "2026-12-16T21:25:00.000Z"
      }
    ],
    "pagination": { ... }
  }
}
```

### 5.8 Create Contribution
`POST /api/v1/communities/contributions`

**Request Body:**
```json
{
  "title": "فائض دواء بلاكوينيل 200 مجم",
  "description": "علبتان غير مفتوحتين، صلاحية سارية",
  "phone": "01234567890",
  "category": "medicine",
  "itemName": "Plaquenil 200mg",
  "quantity": "2 علبة",
  "expiryDate": "2027-08",
  "location": "الإسكندرية - سموحة",
  "organizationId": null
}
```
**Response `201 Created`:** `{ "contribution": { ... } }`

### 5.9 Toggle Contribution Status
`PATCH /api/v1/communities/contributions/:contributionId/toggle-status`  
Toggles `available` <-> `delivered`. Allowed for `donorUserId` or any user with `role === "ORGANIZATION"` (`403` otherwise).

### 5.10 Delete Contribution
`DELETE /api/v1/communities/contributions/:contributionId`  
Allowed for `donorUserId` only (`403` otherwise).

---

## 6. Charity–Donor Chat (REST + Socket.IO)

### 6.1 List Charity Chats
`GET /api/v1/communities/chats`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Charity chats retrieved successfully",
  "data": {
    "chats": [
      {
        "threadId": "thread-uuid",
        "peer": {
          "userId": "org-user-uuid",
          "name": "أحمد المدير",
          "role": "ORGANIZATION",
          "organizationName": "جمعية الأمل الخيرية",
          "isOnline": true,
          "lastSeenAt": "2026-12-16T21:20:00.000Z"
        },
        "lastMessage": {
          "id": "msg-uuid",
          "text": "أهلاً بك، كيف يمكننا مساعدتك؟",
          "senderId": "org-user-uuid",
          "createdAt": "2026-12-16T21:22:00.000Z"
        },
        "unreadCount": 1
      }
    ]
  }
}
```

### 6.2 Get / Initialize Chat Messages
`GET /api/v1/communities/chats/:peerUserId/messages?page=1&limit=30`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Charity chat messages retrieved successfully",
  "data": {
    "threadId": "thread-uuid",
    "peer": { ... },
    "messages": [
      {
        "id": "msg-uuid",
        "threadId": "thread-uuid",
        "senderId": "user-uuid",
        "text": "السلام عليكم، أود الاستفسار عن التبرع",
        "isFromOrganization": false,
        "isMe": true,
        "createdAt": "2026-12-16T21:25:00.000Z"
      }
    ],
    "pagination": { "page": 1, "limit": 30, "total": 1, "totalPages": 1, "hasNextPage": false }
  }
}
```

### 6.3 Send Chat Message (REST)
`POST /api/v1/communities/chats/:peerUserId/messages`

**Request Body:** `{ "text": "السلام عليكم" }`  
**Response `201 Created`:** `{ "message": { ... } }` (also emits `charity:message:new` to `peerUserId` via Socket.IO).

### 6.4 Socket.IO Events
Connect with JWT in `auth: { token: "Bearer <accessToken>" }`.

- **Client -> Server: `charity:message:send`**
  - Payload: `{ "peerUserId": "<uuid>", "text": "Hello" }`
  - Ack: `{ "success": true, "data": { "message": { ... } } }`
  - Emits `charity:message:new` to both sender and recipient.
- **Server -> Client: `charity:message:new`**
  - Payload: `{ "id", "threadId", "senderId", "text", "isFromOrganization", "isMe", "createdAt" }`
- **Client <-> Server: `charity:typing`**
  - Client emits: `{ "peerUserId": "<uuid>", "isTyping": true }`
  - Server forwards to `peerUserId`: `{ "userId": "<senderId>", "isTyping": true }`

---

## 7. Organizations Directory

### 7.1 List Registered Charities
`GET /api/v1/communities?page=1&limit=20&search=&fieldOfWork=`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Organizations directory retrieved successfully",
  "data": {
    "organizations": [
      {
        "id": "org-uuid",
        "userId": "org-user-uuid",
        "organizationName": "جمعية الأمل الخيرية",
        "address": "القاهرة - مدينة نصر",
        "contactNumber": "01012345678",
        "email": "hope@charity.org",
        "city": "القاهرة",
        "fieldOfWork": "رعاية مرضى الأمراض المناعية",
        "websiteOrFacebookLink": "https://facebook.com/hope",
        "description": "جمعية خيرية لدعم مرضى الذئبة الحمراء",
        "availableServices": ["الدعم المادي", "أدوية", "دعم نفسي"],
        "financialCasesCount": 3,
        "medicalCasesCount": 2,
        "contributionsCount": 4,
        "createdAt": "2026-12-16T20:00:00.000Z",
        "updatedAt": "2026-12-16T20:00:00.000Z"
      }
    ],
    "pagination": { ... }
  }
}
```
> **Note for Flutter:** Use `organization.userId` as `peerUserId` when opening Charity Chat with that organization.

### 7.2 Get Organization Details
`GET /api/v1/communities/:organizationId`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Organization details retrieved successfully",
  "data": {
    "organization": { ... },
    "contact": {
      "websiteOrFacebookLink": "https://facebook.com/hope",
      "phone": "01012345678",
      "email": "hope@charity.org",
      "address": "القاهرة - مدينة نصر"
    },
    "financialCases": [ ... ],
    "medicalCases": [ ... ]
  }
}
```
**Errors:** `404` if organization not found or inactive.

---

## 8. Update: File Uploads (multipart/form-data) & Direct User-to-User Chat

### 8.1 Multipart support
These endpoints accept **either** `application/json` (unchanged) **or** `multipart/form-data`:

| Endpoint | File fields (all optional) |
|---|---|
| `POST /contributions` | `image`, `attachment` |
| `POST /medical-cases` | `image` |
| `POST /portal/medical-cases` | `image` |
| `POST /portal/financial-cases` | `image` |
| `POST /chats/:peerUserId/messages` | `image`, `attachment` |

- `image`: JPG / PNG / WEBP. `attachment`: PDF / JPG / PNG / WEBP. Max **5MB** per file, one file per field (MIME type must match extension).
- Text fields are sent as normal form fields (`targetAmount` as a numeric string is accepted). Empty strings / `"null"` are treated as "not provided".
- Files are stored via the same storage service as Medical Tests (Cloudinary, or local `/uploads/communities/...` in dev). Returned URLs may be relative (`/uploads/...`) in local dev: prefix with the server origin.
- Files are deleted from storage when their contribution / case is deleted.

**New response fields**

| Object | Fields |
|---|---|
| `contribution` | `imageUrl`, `attachmentUrl`, `attachmentName` |
| `medicalCase` | `imageUrl` |
| `financialCase` | `imageUrl` |
| chat `message` (REST, `lastMessage`, and Socket `charity:message:new`) | `imageUrl`, `attachmentUrl`, `attachmentName`, `contextType`, `contextId` (`lastMessage` has the first three) |

All are `null` when absent.

**Upload errors** (`400`, standard envelope):
```json
{
  "success": false,
  "message": "Invalid file type",
  "errors": [{ "path": "image", "message": "\"r.pdf\" is not allowed. image accepts: jpg, jpeg, png, webp (matching MIME type required)" }]
}
```
Other cases: `File too large` (`path: image|attachment`, 5MB) and `Unexpected file field`.

### 8.2 Chat message: `text` optional with files
`POST /chats/:peerUserId/messages` body (JSON or multipart):
```json
{ "text": "optional if image/attachment present", "contextType": "contribution", "contextId": "<uuid>" }
```
- `text` is optional (max 2000) **but** the request needs `text`, `image`, or `attachment`; otherwise `400` with `errors[0].path = "body.text"`. If no text is sent, `text` is returned as `""`.
- `contextType` (`contribution` | `medicalCase`) and `contextId` must be sent together. The referenced item must exist (`404`) and belong to either participant (as owner, or as the linked organization) otherwise `400`. It is stored on the message and echoed back.
- Files can only be sent via REST. The Socket event `charity:message:send` stays text-only (it also accepts `contextType`/`contextId`); the REST response/`charity:message:new` event carries the file fields.

### 8.3 Direct user ↔ user chat (new thread type `DONATION_DIRECT`)
Same endpoints (`/chats`, `/chats/:peerUserId/messages`) and socket events; the backend picks the thread type automatically:

| Pair | Thread type | Rule |
|---|---|---|
| one `ORGANIZATION` + one other user | `CHARITY_DONOR` | unchanged |
| any two non-organization users | `DONATION_DIRECT` (new `ChatThreadType` value) | allowed if at least one of them published a contribution (`donorUserId`) or a medical case (`createdByUserId`); an already-existing direct thread always stays accessible |

- Chatting with yourself → `400 Cannot chat with yourself` (unchanged).
- No relation → `400 Direct chat requires a published contribution or medical case between the two users`.
- `GET /chats` returns both types. In `isFromOrganization`: `false` for direct chats, and `peer.organizationName` is `null`.
- Recommended Flutter flow: open chat from a contribution/case card and send `contextType` + `contextId` with the first message.
