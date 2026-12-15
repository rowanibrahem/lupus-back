# Lupus Care Backend — Doctors Directory & Doctor Portal API Contract (Flutter Integration Guide)

> **Source of Truth:** This document reflects the exact implemented Prisma models, Zod validation schemas, business logic rules, dynamic weekly free quota calculations, rating aggregations, and all 18 REST endpoints under `/api/v1/doctors` matching Flutter's `lib/features/doctors` and `lib/features/doctor_portal` screens.

---

## 1. Overview & Conventions

- **Base URL (Local):** `http://localhost:5000/api/v1/doctors` *(Android Emulator: `http://10.0.2.2:5000/api/v1/doctors`)*
- **Swagger UI:** `http://localhost:5000/api-docs` (Tag: `Doctors`)
- **Authentication & Role Access:**
  - Every endpoint requires `Authorization: Bearer <accessToken>`.
  - **Doctor Portal endpoints** (`/portal/*`) require `role === "DOCTOR"`.
  - **Patient booking/inquiry/review creation & self-list endpoints** (`/bookings/me`, `/bookings/:bookingId/cancel`, `/inquiries/me`, `POST /:doctorId/bookings`, `POST /:doctorId/reviews`, `POST /:doctorId/inquiries`) require `role === "PATIENT"`.
  - **Directory, Details & Review Helpful Toggle** (`GET /`, `GET /:doctorId`, `POST /:doctorId/reviews/:reviewId/helpful`) allow any authenticated user.
- **Date & Time Formats:**
  - `appointmentDate`, `diagnosisDate`: `"YYYY-MM-DD"` (stored as PostgreSQL `DATE`).
  - `createdAt`, `updatedAt`, `repliedAt`: ISO-8601 UTC strings (e.g., `"2026-12-15T14:30:00.000Z"`).
- **Doctor–Patient Chat:** Implemented under `/api/v1/doctors/chats` (REST) + `doctor:message:send` / `doctor:message:new` / `doctor:typing` (Socket.IO) reusing `ChatThread` (`type = "DOCTOR_PATIENT"`), `ChatParticipant`, and `ChatMessage`.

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
      "path": "body.appointmentDate",
      "message": "Date must be a valid calendar date in YYYY-MM-DD format"
    }
  ]
}
```

---

## 2. Enums

### `ConsultationMode`
```json
["clinic", "onlineVideo", "onlineChat", "freeConsultation"]
```

### `BookingStatus`
```json
["pending", "confirmed", "completed", "rejected", "cancelled"]
```
- **Doctor Portal updatable statuses:** `"confirmed" | "completed" | "rejected"` (cannot update a `"cancelled"` booking).
- **Patient cancellation:** Allowed only when current status is `"pending"` or `"confirmed"`.

### Directory `sort` Query Values
```json
["topRated", "lowestFee", "mostExperienced"]
```

---

## 3. Core Business Rules

1. **Dynamic Weekly Free Consultation Quota (Saturday → Friday):**
   - `weeklyFreeUsed` is computed dynamically (never relying on a static counter): count of `DoctorBooking` rows for the doctor in the current week (**Saturday to Friday**) where `mode = 'freeConsultation'` and `status NOT IN ['rejected', 'cancelled']`.
   - `remainingFreeThisWeek = Math.max(0, weeklyFreeLimit - weeklyFreeUsed)`.
2. **Booking Creation Validation (`POST /:doctorId/bookings`):**
   - Doctor must exist (`404`) and `isAvailable === true` (`400`).
   - `appointmentDate >= today` (`400` if in the past).
   - If `mode` is `"onlineVideo"` or `"onlineChat"`, doctor must have `supportsOnline === true` (`400`).
   - If `mode === "freeConsultation"`, doctor must have `offersFreeConsultation === true` and `remainingFreeThisWeek > 0` (`400`).
   - **Double-booking prevention:** No existing booking for the same `doctorId + appointmentDate + timeSlot` with `status IN ['pending', 'confirmed']` (otherwise `409 Conflict`).
   - **Server-side pricing (`priceEgp`):** Automatically calculated by the server (`0` for `freeConsultation`, otherwise `clinicPrice` / `onlineVideoPrice` / `onlineChatPrice`, falling back to `fees ?? 0`).
3. **Ratings:**
   - `averageRating`: rounded to 1 decimal place (`0` if no reviews).
   - `reviewsCount`: total review count.
   - `ratingBreakdown`: `{ "1": 0, "2": 0, "3": 1, "4": 3, "5": 10 }`.

---

## 4. Doctor Portal Endpoints (`DOCTOR` only)

### 4.1 Get Portal Dashboard
`GET /api/v1/doctors/portal/dashboard`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Doctor portal dashboard retrieved successfully",
  "data": {
    "isAvailable": true,
    "todayBookingsCount": 1,
    "pendingBookingsCount": 3,
    "pendingInquiriesCount": 2,
    "averageRating": 4.8,
    "reviewsCount": 14,
    "pricingSchedule": {
      "clinicPrice": 400,
      "onlineVideoPrice": 300,
      "onlineChatPrice": 200,
      "fees": 400,
      "offersFreeConsultation": true,
      "weeklyFreeLimit": 5,
      "weeklyFreeUsed": 2,
      "remainingFreeThisWeek": 3,
      "workDays": ["السبت", "الاثنين", "الأربعاء"],
      "workingHours": "4:00 م - 9:00 م",
      "availableSlots": ["4:30 م", "5:30 م", "6:30 م"],
      "supportsOnline": true,
      "waitingTime": "20 دقيقة"
    },
    "todayBookings": [
      {
        "id": "b1a2c3d4-1111-4222-8333-444455556666",
        "doctorId": "d1a2c3d4-1111-4222-8333-444455556666",
        "patientId": "p1a2c3d4-1111-4222-8333-444455556666",
        "mode": "clinic",
        "appointmentDate": "2026-12-15",
        "timeSlot": "6:30 م",
        "priceEgp": 400,
        "patientNote": "متابعة نتائج التحاليل",
        "status": "confirmed",
        "isToday": true,
        "createdAt": "2026-12-14T10:00:00.000Z",
        "updatedAt": "2026-12-14T12:00:00.000Z",
        "patient": {
          "id": "p1a2c3d4-1111-4222-8333-444455556666",
          "name": "مريم حسن",
          "lupusType": "SLE",
          "city": "القاهرة"
        }
      }
    ]
  }
}
```

---

### 4.2 Toggle Availability
`PATCH /api/v1/doctors/portal/availability`

**Request Body:**
```json
{
  "isAvailable": false
}
```

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Doctor availability updated successfully",
  "data": {
    "isAvailable": false
  }
}
```

---

### 4.3 Update Pricing & Schedule
`PATCH /api/v1/doctors/portal/pricing-schedule`

**Request Body** *(all fields optional; empty body returns `400`)*:
```json
{
  "clinicPrice": 450,
  "onlineVideoPrice": 350,
  "onlineChatPrice": 200,
  "offersFreeConsultation": true,
  "weeklyFreeLimit": 5,
  "workDays": ["السبت", "الاثنين", "الأربعاء"],
  "workingHours": "4:00 م - 9:00 م",
  "availableSlots": ["4:30 م", "5:30 م", "6:30 م"],
  "supportsOnline": true,
  "waitingTime": "15 دقيقة"
}
```
- `weeklyFreeLimit`: integer `1..20`.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Doctor pricing and schedule updated successfully",
  "data": {
    "pricingSchedule": {
      "clinicPrice": 450,
      "onlineVideoPrice": 350,
      "onlineChatPrice": 200,
      "fees": 400,
      "offersFreeConsultation": true,
      "weeklyFreeLimit": 5,
      "weeklyFreeUsed": 2,
      "remainingFreeThisWeek": 3,
      "workDays": ["السبت", "الاثنين", "الأربعاء"],
      "workingHours": "4:00 م - 9:00 م",
      "availableSlots": ["4:30 م", "5:30 م", "6:30 م"],
      "supportsOnline": true,
      "waitingTime": "15 دقيقة"
    }
  }
}
```

---

### 4.4 List Doctor Bookings
`GET /api/v1/doctors/portal/bookings?page=1&limit=20&status=pending&todayOnly=false&date=2026-12-20`

**Query Params:** `page`, `limit`, `status` (optional), `todayOnly` (`"true"|"false"`), `date` (`YYYY-MM-DD`).

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Doctor bookings retrieved successfully",
  "data": {
    "bookings": [
      {
        "id": "b1a2c3d4-1111-4222-8333-444455556666",
        "doctorId": "d1a2c3d4-1111-4222-8333-444455556666",
        "patientId": "p1a2c3d4-1111-4222-8333-444455556666",
        "mode": "onlineVideo",
        "appointmentDate": "2026-12-20",
        "timeSlot": "5:30 م",
        "priceEgp": 350,
        "patientNote": "ألم في المفاصل",
        "status": "pending",
        "isToday": false,
        "createdAt": "2026-12-15T10:00:00.000Z",
        "updatedAt": "2026-12-15T10:00:00.000Z",
        "patient": {
          "id": "p1a2c3d4-1111-4222-8333-444455556666",
          "name": "مريم حسن",
          "lupusType": "SLE",
          "city": "القاهرة"
        }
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

---

### 4.5 Update Booking Status
`PATCH /api/v1/doctors/portal/bookings/:bookingId/status`

**Request Body:**
```json
{
  "status": "confirmed"
}
```
- Allowed values: `"confirmed" | "completed" | "rejected"`.
- Errors: `404` if booking not found or belongs to another doctor; `400` if booking is already `"cancelled"`.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Booking status updated successfully",
  "data": {
    "booking": {
      "id": "b1a2c3d4-1111-4222-8333-444455556666",
      "status": "confirmed",
      "isToday": false
    }
  }
}
```

---

### 4.6 List Doctor Inquiries
`GET /api/v1/doctors/portal/inquiries?page=1&limit=20&answered=false`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Doctor inquiries retrieved successfully",
  "data": {
    "inquiries": [
      {
        "id": "i1a2c3d4-1111-4222-8333-444455556666",
        "doctorId": "d1a2c3d4-1111-4222-8333-444455556666",
        "patientId": "p1a2c3d4-1111-4222-8333-444455556666",
        "question": "هل يمكن تناول فيتامين د مع البلاكونيل؟",
        "doctorReply": null,
        "suggestedBooking": false,
        "isAnswered": false,
        "repliedAt": null,
        "createdAt": "2026-12-15T11:00:00.000Z",
        "patient": {
          "id": "p1a2c3d4-1111-4222-8333-444455556666",
          "name": "مريم حسن",
          "lupusType": "SLE"
        }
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

---

### 4.7 Reply to Patient Inquiry
`PATCH /api/v1/doctors/portal/inquiries/:inquiryId/reply`

**Request Body:**
```json
{
  "doctorReply": "نعم آمن تماماً، ويفضل مراجعة نسبة فيتامين د في الزيارة القادمة.",
  "suggestedBooking": true
}
```

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Inquiry reply sent successfully",
  "data": {
    "inquiry": {
      "id": "i1a2c3d4-1111-4222-8333-444455556666",
      "doctorReply": "نعم آمن تماماً، ويفضل مراجعة نسبة فيتامين د في الزيارة القادمة.",
      "suggestedBooking": true,
      "isAnswered": true,
      "repliedAt": "2026-12-15T12:15:00.000Z"
    }
  }
}
```

---

### 4.8 List Doctor Reviews
`GET /api/v1/doctors/portal/reviews?page=1&limit=20`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Doctor reviews retrieved successfully",
  "data": {
    "averageRating": 4.8,
    "reviewsCount": 14,
    "ratingBreakdown": { "1": 0, "2": 0, "3": 1, "4": 2, "5": 11 },
    "reviews": [
      {
        "id": "r1a2c3d4-1111-4222-8333-444455556666",
        "doctorId": "d1a2c3d4-1111-4222-8333-444455556666",
        "patientId": "p1a2c3d4-1111-4222-8333-444455556666",
        "rating": 5,
        "comment": "دكتورة ممتازة ومستمعة جيدة.",
        "tags": ["حسن الاستماع", "دقة التشخيص"],
        "helpfulCount": 3,
        "isMarkedHelpfulByMe": false,
        "createdAt": "2026-12-14T18:00:00.000Z",
        "patient": {
          "id": "p1a2c3d4-1111-4222-8333-444455556666",
          "name": "مريم حسن"
        }
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 14,
      "totalPages": 1,
      "hasNextPage": false
    }
  }
}
```

---

### 4.9 Get Comprehensive Patient Medical Profile
`GET /api/v1/doctors/portal/patients/:patientId/profile`

Aggregates live data from `PatientProfile`, `Medication` (+ `phases`), last 10 `MedicalTest` (+ `files` without `storageKey`), and last 10 `SymptomLog` + 30-day symptom summary.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Patient medical profile retrieved successfully",
  "data": {
    "patient": {
      "id": "p1a2c3d4-1111-4222-8333-444455556666",
      "name": "مريم حسن",
      "age": 28,
      "gender": "FEMALE",
      "city": "القاهرة",
      "lupusType": "SLE",
      "diagnosisDate": "2023-05-10",
      "drugAllergies": "السلفا",
      "otherDiseases": null,
      "specialNeeds": null
    },
    "medications": [],
    "medicalTests": [],
    "recentSymptoms": {
      "logs": [],
      "summary30Days": {
        "averageSeverity": 2.6,
        "flareDaysCount": 2,
        "totalLogs": 9
      }
    }
  }
}
```

---

## 5. Patient Bookings & Inquiries Endpoints (`PATIENT` only)

### 5.1 My Bookings
`GET /api/v1/doctors/bookings/me?page=1&limit=20&status=pending`

**Response `200 OK`:** Paginated `{ bookings, pagination }` with nested `doctor: { id, name, specialization, academicDegree, workPlace, city }`.

---

### 5.2 Cancel My Booking
`PATCH /api/v1/doctors/bookings/:bookingId/cancel`

- Allowed only if `status` is `"pending"` or `"confirmed"`. Otherwise returns `400 Bad Request`.
- Returns `404 Not Found` if booking doesn't exist or belongs to another patient.

**Response `200 OK`:** `{ "booking": { ... , "status": "cancelled" } }`

---

### 5.3 My Inquiries
`GET /api/v1/doctors/inquiries/me?page=1&limit=20`

**Response `200 OK`:** Paginated `{ inquiries, pagination }` with nested `doctor: { id, name, specialization, academicDegree }` and `isAnswered`.

---

## 6. Doctors Directory, Details & Interactions

### 6.1 List & Filter Doctors
`GET /api/v1/doctors?search=روماتيزم&city=القاهرة&specialization=روماتيزم&onlineOnly=true&availableOnly=true&offersFreeConsultation=true&sort=topRated&page=1&limit=20`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Doctors retrieved successfully",
  "data": {
    "doctors": [
      {
        "id": "d1a2c3d4-1111-4222-8333-444455556666",
        "userId": "u1a2c3d4-1111-4222-8333-444455556666",
        "name": "د. سارة أحمد",
        "city": "القاهرة",
        "specialization": "روماتيزم ومناعة",
        "academicDegree": "استشاري",
        "experienceYears": "12 سنة",
        "workPlace": "عيادة النيل التخصصية",
        "bio": "استشاري أمراض الروماتيزم والمناعة والذئبة الحمراء.",
        "isAvailable": true,
        "supportsOnline": true,
        "isVerifiedLupusSpecialist": true,
        "waitingTime": "20 دقيقة",
        "averageRating": 4.8,
        "reviewsCount": 14,
        "remainingFreeThisWeek": 3,
        "availableSlots": ["4:30 م", "5:30 م", "6:30 م"],
        "pricingSchedule": {
          "clinicPrice": 450,
          "onlineVideoPrice": 350,
          "onlineChatPrice": 200,
          "fees": 400,
          "offersFreeConsultation": true,
          "weeklyFreeLimit": 5,
          "weeklyFreeUsed": 2,
          "remainingFreeThisWeek": 3,
          "workDays": ["السبت", "الاثنين", "الأربعاء"],
          "workingHours": "4:00 م - 9:00 م",
          "availableSlots": ["4:30 م", "5:30 م", "6:30 م"],
          "supportsOnline": true,
          "waitingTime": "20 دقيقة"
        }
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

---

### 6.2 Doctor Full Details
`GET /api/v1/doctors/:doctorId`

**Response `200 OK`:** Returns `{ "doctor": { ...DoctorSummary, "ratingBreakdown": { "1": 0, "2": 0, "3": 1, "4": 2, "5": 11 }, "reviews": [ ... ] } }`.
Each review includes `helpfulCount` and `isMarkedHelpfulByMe` for the authenticated user.

---

### 6.3 Create Booking (`PATIENT` only)
`POST /api/v1/doctors/:doctorId/bookings`

**Request Body:**
```json
{
  "mode": "clinic",
  "appointmentDate": "2026-12-20",
  "timeSlot": "6:30 م",
  "patientNote": "متابعة نتائج التحاليل"
}
```

**Response `201 Created`:**
```json
{
  "success": true,
  "message": "Booking created successfully",
  "data": {
    "booking": {
      "id": "b1a2c3d4-1111-4222-8333-444455556666",
      "doctorId": "d1a2c3d4-1111-4222-8333-444455556666",
      "patientId": "p1a2c3d4-1111-4222-8333-444455556666",
      "mode": "clinic",
      "appointmentDate": "2026-12-20",
      "timeSlot": "6:30 م",
      "priceEgp": 450,
      "patientNote": "متابعة نتائج التحاليل",
      "status": "pending",
      "isToday": false
    }
  }
}
```

**Possible Errors:**
- `400 Bad Request`: Validation failed, doctor unavailable, past `appointmentDate`, doctor doesn't support online mode, or free consultation unavailable / weekly quota exhausted.
- `403 Forbidden`: Caller is not a `PATIENT`.
- `404 Not Found`: Doctor not found.
- `409 Conflict`: Same doctor + `appointmentDate` + `timeSlot` already has a `pending` or `confirmed` booking.

---

### 6.4 Submit Review (`PATIENT` only)
`POST /api/v1/doctors/:doctorId/reviews`

**Request Body:**
```json
{
  "rating": 5,
  "comment": "دكتورة ممتازة ومتعاونة جداً.",
  "tags": ["حسن الاستماع", "دقة التشخيص"]
}
```

**Response `201 Created`:** `{ "review": { ...DoctorReview } }`

---

### 6.5 Toggle Review Helpful Vote (Authenticated)
`POST /api/v1/doctors/:doctorId/reviews/:reviewId/helpful`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Review helpful vote updated successfully",
  "data": {
    "reviewId": "r1a2c3d4-1111-4222-8333-444455556666",
    "helpfulCount": 4,
    "isMarkedHelpfulByMe": true
  }
}
```

---

### 6.6 Send Inquiry (`PATIENT` only)
`POST /api/v1/doctors/:doctorId/inquiries`

**Request Body:**
```json
{
  "question": "هل يمكن ممارسة المشي الخفيف يومياً أثناء نشاط الذئبة؟"
}
```

**Response `201 Created`:** `{ "inquiry": { ...DoctorInquiry } }`

---

## 7. Doctor-Patient Chat (`DOCTOR` & `PATIENT` only)

All chat routes are protected by `authenticate` + `authorize('DOCTOR', 'PATIENT')` and require that one participant is a `DOCTOR` and the other is a `PATIENT` (otherwise `400 Bad Request`).

### 7.1 List Doctor-Patient Chat Threads
`GET /api/v1/doctors/chats`

Returns all `DOCTOR_PATIENT` threads for the authenticated user, ordered by `updatedAt DESC`.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Doctor chats retrieved successfully",
  "data": {
    "chats": [
      {
        "threadId": "uuid",
        "peer": {
          "userId": "uuid",
          "name": "د. طارق حسن",
          "role": "DOCTOR",
          "isOnline": true,
          "lastSeenAt": null
        },
        "lastMessage": {
          "id": "uuid",
          "text": "مرحباً دكتور، هل يمكنني تقليل جرعة الكورتيزون؟",
          "senderId": "uuid",
          "createdAt": "2026-12-15T18:30:00.000Z"
        },
        "unreadCount": 1
      }
    ]
  }
}
```

---

### 7.2 Get Chat Messages (Paginated + Marks Read)
`GET /api/v1/doctors/chats/:peerUserId/messages`

- **Path Param:** `peerUserId` (`uuid` of the other user — `User.id`)
- **Query Params:** `page` (default `1`), `limit` (default `30`, max `100`)
- Finds or creates the `DOCTOR_PATIENT` `ChatThread` between both users and updates `lastReadAt` for the current user.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Chat messages retrieved successfully",
  "data": {
    "threadId": "uuid",
    "peer": {
      "userId": "uuid",
      "name": "د. طارق حسن",
      "role": "DOCTOR",
      "isOnline": true,
      "lastSeenAt": null
    },
    "messages": [
      {
        "id": "uuid",
        "threadId": "uuid",
        "senderId": "uuid",
        "text": "مرحباً دكتور، هل يمكنني تقليل جرعة الكورتيزون؟",
        "isFromDoctor": false,
        "isMe": true,
        "createdAt": "2026-12-15T18:30:00.000Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 30,
      "total": 1,
      "totalPages": 1,
      "hasNextPage": false
    }
  }
}
```

---

### 7.3 Send Chat Message (REST)
`POST /api/v1/doctors/chats/:peerUserId/messages`

- **Path Param:** `peerUserId` (`uuid` of the other user — `User.id`)
- Saves the message, updates `thread.updatedAt` and sender's `lastReadAt`, and emits `doctor:message:new` to the recipient via Socket.IO.

**Request Body:**
```json
{
  "text": "مرحباً دكتور، هل يمكنني تقليل جرعة الكورتيزون؟"
}
```

**Response `201 Created`:**
```json
{
  "success": true,
  "message": "Message sent successfully",
  "data": {
    "message": {
      "id": "uuid",
      "threadId": "uuid",
      "senderId": "uuid",
      "text": "مرحباً دكتور، هل يمكنني تقليل جرعة الكورتيزون؟",
      "isFromDoctor": false,
      "isMe": true,
      "createdAt": "2026-12-15T18:30:00.000Z"
    }
  }
}
```

---

### 7.4 Socket.IO Real-Time Events (Doctor-Patient Chat)

Connect to `http://localhost:5000` with JWT in `handshake.auth.token` (same shared Socket.IO connection as Friends & presence).

| Direction | Event | Payload | Behavior |
| --- | --- | --- | --- |
| Client -> Server | `doctor:message:send` | `{ "peerUserId": "uuid", "text": "..." }` | Validates & saves message via `sendDoctorMessage`, emits `doctor:message:new` to both parties, and returns ack `{ success, data: { message } }` |
| Server -> Client | `doctor:message:new` | `{ id, threadId, senderId, text, isFromDoctor, isMe, createdAt }` | Emitted to recipient (`isMe: false`), and also to sender (`isMe: true`) when sent via Socket.IO |
| Client -> Server | `doctor:typing` | `{ "peerUserId": "uuid", "isTyping": true }` | Forwards typing state to `peerUserId` |
| Server -> Client | `doctor:typing` | `{ "userId": "uuid", "isTyping": true }` | Received by the peer user |

---

## 8. Common Error Status Codes

| Status | Meaning |
| --- | --- |
| `400` | Validation failed, empty PATCH body, past date, doctor unavailable, online unsupported, free quota exhausted, invalid status transition |
| `401` | Missing, invalid, or expired JWT Access Token |
| `403` | Role mismatch (e.g., `PATIENT` calling `/portal/*` or `DOCTOR` creating a booking) |
| `404` | Doctor, patient, booking, inquiry, or review not found |
| `409` | Double-booking conflict on the same `doctorId + appointmentDate + timeSlot` |
