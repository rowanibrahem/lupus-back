# Lupus Care Backend — Family / Caregiver Portal API Contract (Flutter Integration Guide)

> **Source of Truth:** This document reflects the exact implemented Prisma model (`FamilyEncouragementMessage` + `FamilyProfile`), Zod validation schemas, reused medication/test/symptom calculation helpers, Socket.IO real-time event (`family:encouragement:new`), and all 7 REST endpoints under `/api/v1/family` matching Flutter's `FamilyDashboardView`, `FamilyTrackingView`, and `FamilyProfileSettingsView` screens.

---

## 1. Overview & Conventions

- **Base URL (Local):** `http://localhost:5000/api/v1/family` *(Android Emulator: `http://10.0.2.2:5000/api/v1/family`)*
- **Swagger UI:** `http://localhost:5000/api-docs` (Tag: `Family Portal`)
- **Authentication & Role Access:**
  - Every endpoint requires `Authorization: Bearer <accessToken>`.
  - **Caregiver endpoints** (`GET /dashboard`, `PATCH /alerts`, `POST /encouragements`, `GET /encouragements`, `GET /tests`) require `role === "FAMILY"`.
  - **Patient endpoints** (`GET /encouragements/received`, `PATCH /encouragements/:messageId/read`) require `role === "PATIENT"`.
- **Date & Time Formats:**
  - Dose `date`, Medical Test `date`: `"YYYY-MM-DD"`.
  - `sentAt`, `takenAt`, `createdAt`, `uploadedAt`: ISO-8601 UTC strings (e.g. `"2026-12-16T21:45:00.000Z"`).
- **Dose Status Values (`todayDoses[].status`):**
  - `"taken"` — Logged in `DoseLog` for today.
  - `"overdue"` — Today's scheduled dose whose time has already passed without a `DoseLog`.
  - `"missed"` — Past date dose without a `DoseLog`.
  - `"upcoming"` — Today's scheduled dose whose time has not yet arrived.
- **Today's Adherence Formula (`todaySummary.adherencePercent`):**
  - `totalTodayDoses > 0 ? Math.round((takenCount / totalTodayDoses) * 100) : 0`.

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
      "path": "body.text",
      "message": "Encouragement text is required"
    }
  ]
}
```

---

## 2. Caregiver Endpoints (`FAMILY` only)

### 2.1 Get Family Dashboard
`GET /api/v1/family/dashboard`

Fetches the caregiver's profile and, if linked to a patient, aggregates today's medication doses, adherence summary, upcoming scheduled medical tests (not completed & without uploaded results), last 30 days flare days (`severity >= 4`), unread encouragement count, and the 10 most recent sent encouragements.

#### Response `200 OK` (Not Linked)
```json
{
  "success": true,
  "message": "Family dashboard retrieved successfully",
  "data": {
    "isLinked": false,
    "caregiver": {
      "id": "b1f4a3c2-9d0e-4f1a-8b2c-1234567890ab",
      "name": "أحمد محمود",
      "kinship": "أخ",
      "notifyMissedDose": true,
      "notifyUpcomingTest": true
    },
    "linkedPatient": null,
    "todaySummary": null,
    "todayDoses": [],
    "upcomingTests": [],
    "recentEncouragements": []
  }
}
```

#### Response `200 OK` (Linked)
```json
{
  "success": true,
  "message": "Family dashboard retrieved successfully",
  "data": {
    "isLinked": true,
    "caregiver": {
      "id": "b1f4a3c2-9d0e-4f1a-8b2c-1234567890ab",
      "name": "أحمد محمود",
      "kinship": "أخ",
      "notifyMissedDose": true,
      "notifyUpcomingTest": true
    },
    "linkedPatient": {
      "id": "7a8b9c0d-1e2f-4a3b-9c4d-abcdef123456",
      "userId": "11223344-5566-4777-8888-999900001111",
      "name": "سارة محمود",
      "lupusType": "SLE",
      "linkingCode": "LUPUS-8492"
    },
    "todaySummary": {
      "takenCount": 1,
      "overdueCount": 1,
      "missedCount": 0,
      "totalTodayDoses": 3,
      "adherencePercent": 33,
      "upcomingTestsCount": 1,
      "last30DaysFlareDays": 2,
      "unreadMessagesByPatientCount": 1
    },
    "todayDoses": [
      {
        "medicationId": "44556677-8899-4000-a111-222233334444",
        "medicationName": "Plaquenil",
        "phaseId": "55667788-9900-4111-b222-333344445555",
        "dosage": "200 mg",
        "quantityCount": 1,
        "quantityUnit": "قرص",
        "mealTiming": "بعد الفطار",
        "frequency": "daily",
        "date": "2026-12-16",
        "time": { "hour": 9, "minute": 0 },
        "timeIndex": 0,
        "status": "taken",
        "takenAt": "2026-12-16T07:05:12.000Z"
      },
      {
        "medicationId": "44556677-8899-4000-a111-222233334444",
        "medicationName": "Plaquenil",
        "phaseId": "55667788-9900-4111-b222-333344445555",
        "dosage": "200 mg",
        "quantityCount": 1,
        "quantityUnit": "قرص",
        "mealTiming": "بعد العشاء",
        "frequency": "daily",
        "date": "2026-12-16",
        "time": { "hour": 21, "minute": 0 },
        "timeIndex": 1,
        "status": "overdue",
        "takenAt": null
      }
    ],
    "upcomingTests": [
      {
        "id": "99887766-5544-4333-a222-111100009999",
        "type": "scheduledTest",
        "testName": "تحليل ANA & Anti-dsDNA",
        "doctorName": null,
        "date": "2026-12-20",
        "time": { "hour": 10, "minute": 30 },
        "recurrence": null,
        "location": "معمل المختبر - فرع المهندسين",
        "reminderBefore": "قبل بيوم",
        "notes": "صيام 8 ساعات",
        "isCompleted": false,
        "createdAt": "2026-12-10T12:00:00.000Z",
        "files": [],
        "hasResults": false,
        "isDueOrPast": false,
        "isDueAndPending": false,
        "statusLabel": "قادم"
      }
    ],
    "recentEncouragements": [
      {
        "id": "33221100-aabb-4ccd-8eff-001122334455",
        "text": "ربنا يشفيكي ويعافيكي، ما تنسيش جرعة الصبح ❤️",
        "isRead": false,
        "sentAt": "2026-12-16T08:00:00.000Z"
      }
    ]
  }
}
```

#### Errors
- `401 Unauthorized`: Missing, expired, or invalid token.
- `403 Forbidden`: User role is not `FAMILY`.
- `404 Not Found`: `"Family profile not found"`.

---

### 2.2 Update Alert Settings
`PATCH /api/v1/family/alerts`

Updates `notifyMissedDose` and/or `notifyUpcomingTest` in `FamilyProfile`. Empty `PATCH {}` payloads are rejected.

#### Request Body
```json
{
  "notifyMissedDose": true,
  "notifyUpcomingTest": false
}
```
- `notifyMissedDose`: `boolean` *(optional)*
- `notifyUpcomingTest`: `boolean` *(optional)*
- **Rule:** At least one of `notifyMissedDose` or `notifyUpcomingTest` must be provided.

#### Response `200 OK`
```json
{
  "success": true,
  "message": "Family alert settings updated successfully",
  "data": {
    "notifyMissedDose": true,
    "notifyUpcomingTest": false
  }
}
```

#### Errors
- `400 Bad Request`: Empty body (`"At least one alert setting (notifyMissedDose or notifyUpcomingTest) must be provided"`) or non-boolean field.
- `401 Unauthorized` / `403 Forbidden` / `404 Not Found`.

---

### 2.3 Send Encouragement Message
`POST /api/v1/family/encouragements`

Saves a new encouragement message to `FamilyEncouragementMessage` and immediately emits the Socket.IO event `family:encouragement:new` to the linked patient's personal room (`user:<patient.userId>`).

#### Request Body
```json
{
  "text": "فخور بيكي جداً، كملي التزامك بالدواء النهاردة!"
}
```
- `text`: `string` *(required, trimmed, min 1, max 500)*

#### Response `201 Created`
```json
{
  "success": true,
  "message": "Encouragement message sent successfully",
  "data": {
    "message": {
      "id": "33221100-aabb-4ccd-8eff-001122334455",
      "text": "فخور بيكي جداً، كملي التزامك بالدواء النهاردة!",
      "isRead": false,
      "sentAt": "2026-12-16T19:30:00.000Z"
    }
  }
}
```

#### Errors
- `400 Bad Request`: `"Please link a patient first"` (when `linkedPatientId === null`), or validation failure (`text` missing/empty/>500 chars).
- `401 Unauthorized` / `403 Forbidden` / `404 Not Found`.

---

### 2.4 List Sent Encouragements (Caregiver History)
`GET /api/v1/family/encouragements?page=1&limit=20`

Returns paginated encouragement messages sent by the current caregiver to their currently linked patient, ordered newest first (`sentAt DESC`). If not linked, returns an empty array with zeroed pagination.

#### Query Parameters
- `page`: `integer >= 1` *(default `1`)*
- `limit`: `integer 1..100` *(default `20`)*

#### Response `200 OK`
```json
{
  "success": true,
  "message": "Sent encouragement messages retrieved successfully",
  "data": {
    "encouragements": [
      {
        "id": "33221100-aabb-4ccd-8eff-001122334455",
        "text": "فخور بيكي جداً، كملي التزامك بالدواء النهاردة!",
        "isRead": false,
        "sentAt": "2026-12-16T19:30:00.000Z"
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

#### Errors
- `400 Bad Request`: Invalid `page` or `limit`.
- `401 Unauthorized` / `403 Forbidden` / `404 Not Found`.

---

### 2.5 List Linked Patient Medical Tests (All: Upcoming & Completed)
`GET /api/v1/family/tests?page=1&limit=20`

Returns paginated medical tests (`oldTest` and `scheduledTest`, both upcoming and completed) for the currently linked patient, ordered newest first (`date DESC, createdAt DESC`), including `isCompleted`, `hasResults`, `isDueOrPast`, `isDueAndPending`, `statusLabel`, and `files`. If not linked, returns an empty `tests` array with zeroed pagination.

#### Query Parameters
- `page`: `integer >= 1` *(default `1`)*
- `limit`: `integer 1..100` *(default `20`)*

#### Response `200 OK`
```json
{
  "success": true,
  "message": "Patient medical tests retrieved successfully",
  "data": {
    "tests": [
      {
        "id": "99887766-5544-4333-a222-111100009999",
        "type": "scheduledTest",
        "testName": "تحليل ANA & Anti-dsDNA",
        "doctorName": null,
        "date": "2026-12-20",
        "time": { "hour": 10, "minute": 30 },
        "recurrence": null,
        "location": "معمل المختبر - فرع المهندسين",
        "reminderBefore": "قبل بيوم",
        "notes": "صيام 8 ساعات",
        "isCompleted": false,
        "createdAt": "2026-12-10T12:00:00.000Z",
        "files": [],
        "hasResults": false,
        "isDueOrPast": false,
        "isDueAndPending": false,
        "statusLabel": "قادم"
      },
      {
        "id": "11223344-5566-4777-8888-999900002222",
        "type": "scheduledTest",
        "testName": "صورة دم كاملة CBC",
        "doctorName": null,
        "date": "2026-12-01",
        "time": { "hour": 9, "minute": 0 },
        "recurrence": null,
        "location": "معمل البرج",
        "reminderBefore": "قبل بيوم",
        "notes": null,
        "isCompleted": true,
        "createdAt": "2026-11-28T10:00:00.000Z",
        "files": [],
        "hasResults": false,
        "isDueOrPast": true,
        "isDueAndPending": false,
        "statusLabel": "مكتمل"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 2,
      "totalPages": 1,
      "hasNextPage": false
    }
  }
}
```

#### Errors
- `400 Bad Request`: Invalid `page` or `limit`.
- `401 Unauthorized` / `403 Forbidden` / `404 Not Found`.

---

## 3. Patient Endpoints (`PATIENT` only)

### 3.1 List Received Encouragements
`GET /api/v1/family/encouragements/received?page=1&limit=20`

Returns paginated encouragement messages sent to the current patient by their linked family members, ordered newest first (`sentAt DESC`), along with `unreadCount`.

#### Query Parameters
- `page`: `integer >= 1` *(default `1`)*
- `limit`: `integer 1..100` *(default `20`)*

#### Response `200 OK`
```json
{
  "success": true,
  "message": "Received encouragement messages retrieved successfully",
  "data": {
    "encouragements": [
      {
        "id": "33221100-aabb-4ccd-8eff-001122334455",
        "text": "فخور بيكي جداً، كملي التزامك بالدواء النهاردة!",
        "isRead": false,
        "sentAt": "2026-12-16T19:30:00.000Z",
        "sender": {
          "name": "أحمد محمود",
          "kinship": "أخ"
        }
      }
    ],
    "unreadCount": 1,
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

#### Errors
- `400 Bad Request`: Invalid `page` or `limit`.
- `401 Unauthorized` / `403 Forbidden` / `404 Not Found`.

---

### 2.5 List Linked Patient Medical Tests (All: Upcoming & Completed)
`GET /api/v1/family/tests?page=1&limit=20`

Returns paginated medical tests (`oldTest` and `scheduledTest`, both upcoming and completed) for the currently linked patient, ordered newest first (`date DESC, createdAt DESC`), including `isCompleted`, `hasResults`, `isDueOrPast`, `isDueAndPending`, `statusLabel`, and `files`. If not linked, returns an empty `tests` array with zeroed pagination.

#### Query Parameters
- `page`: `integer >= 1` *(default `1`)*
- `limit`: `integer 1..100` *(default `20`)*

#### Response `200 OK`
```json
{
  "success": true,
  "message": "Patient medical tests retrieved successfully",
  "data": {
    "tests": [
      {
        "id": "99887766-5544-4333-a222-111100009999",
        "type": "scheduledTest",
        "testName": "تحليل ANA & Anti-dsDNA",
        "doctorName": null,
        "date": "2026-12-20",
        "time": { "hour": 10, "minute": 30 },
        "recurrence": null,
        "location": "معمل المختبر - فرع المهندسين",
        "reminderBefore": "قبل بيوم",
        "notes": "صيام 8 ساعات",
        "isCompleted": false,
        "createdAt": "2026-12-10T12:00:00.000Z",
        "files": [],
        "hasResults": false,
        "isDueOrPast": false,
        "isDueAndPending": false,
        "statusLabel": "قادم"
      },
      {
        "id": "11223344-5566-4777-8888-999900002222",
        "type": "scheduledTest",
        "testName": "صورة دم كاملة CBC",
        "doctorName": null,
        "date": "2026-12-01",
        "time": { "hour": 9, "minute": 0 },
        "recurrence": null,
        "location": "معمل البرج",
        "reminderBefore": "قبل بيوم",
        "notes": null,
        "isCompleted": true,
        "createdAt": "2026-11-28T10:00:00.000Z",
        "files": [],
        "hasResults": false,
        "isDueOrPast": true,
        "isDueAndPending": false,
        "statusLabel": "مكتمل"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 2,
      "totalPages": 1,
      "hasNextPage": false
    }
  }
}
```

#### Errors
- `400 Bad Request`: Invalid `page` or `limit`.
- `401 Unauthorized` / `403 Forbidden` / `404 Not Found`.

---

### 3.2 Mark Encouragement Message as Read
`PATCH /api/v1/family/encouragements/:messageId/read`

Marks a specific encouragement message as read (`isRead = true`) if it belongs to the current patient.

#### Path Parameters
- `messageId`: `UUID` *(required)*

#### Response `200 OK`
```json
{
  "success": true,
  "message": "Encouragement message marked as read",
  "data": {
    "encouragement": {
      "id": "33221100-aabb-4ccd-8eff-001122334455",
      "text": "فخور بيكي جداً، كملي التزامك بالدواء النهاردة!",
      "isRead": true,
      "sentAt": "2026-12-16T19:30:00.000Z",
      "sender": {
        "name": "أحمد محمود",
        "kinship": "أخ"
      }
    }
  }
}
```

#### Errors
- `400 Bad Request`: Invalid `messageId` UUID format.
- `401 Unauthorized` / `403 Forbidden`.
- `404 Not Found`: `"Encouragement message not found"` (if message does not exist or belongs to another patient).

---

## 4. Real-Time Socket.IO Event

### Connection
Connect to Socket.IO at `http://localhost:5000` (or `http://10.0.2.2:5000`) with JWT authentication:
```dart
IO.io(baseUrl, IO.OptionBuilder()
  .setTransports(['websocket'])
  .setAuth({'token': 'Bearer $accessToken'})
  .build());
```
Upon connection, the server automatically joins the socket to room `user:<userId>`.

### Server → Patient Event: `family:encouragement:new`
Emitted immediately when a linked caregiver calls `POST /api/v1/family/encouragements`.

**Event Name:** `family:encouragement:new`  
**Target Room:** `user:<patient.userId>`

**Payload:**
```json
{
  "id": "33221100-aabb-4ccd-8eff-001122334455",
  "text": "فخور بيكي جداً، كملي التزامك بالدواء النهاردة!",
  "isRead": false,
  "sentAt": "2026-12-16T19:30:00.000Z",
  "sender": {
    "name": "أحمد محمود",
    "kinship": "أخ"
  }
}
```
