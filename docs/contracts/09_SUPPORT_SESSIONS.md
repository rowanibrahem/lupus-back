# Lupus Care Backend — Support Volunteers, Group Therapy & Audio Sessions API Contract (Flutter Integration Guide)

> **Source of Truth:** This document reflects the exact implemented Prisma models, Zod validation schemas, and all 12 REST endpoints under `/api/v1/support` for `VolunteerView`, `AddTherapySessionView`, `AddVoiceSessionView`, `TherapySessionsTypesSection`, `LiveSessionView`, and the Doctor Portal `create_therapy_session_sheet`.

---

## 1. Overview & Conventions

- **REST Base URL (Local):** `http://localhost:5000/api/v1/support` *(Android Emulator: `http://10.0.2.2:5000/api/v1/support`)*
- **Swagger UI:** `http://localhost:5000/api-docs` (Tag: `Support Sessions`)
- **Authentication:** Every endpoint requires `Authorization: Bearer <accessToken>`.
- **Timestamps:** All timestamps (`createdAt`, `updatedAt`, `scheduledAt`) are ISO-8601 UTC strings (e.g., `"2026-12-16T21:30:00.000Z"`).

---

## 2. Enums & Permissions

### `VolunteerRole`
```json
["therapist", "audioCreator"]
```
- `"therapist"` → Can create Group Therapy Sessions (`POST /sessions/group`).
- `"audioCreator"` → Can create Recorded Audio Sessions (`POST /sessions/audio`).
- Note: `GET /volunteers/me` returns `"none"` for `volunteerRole` when the user has not applied yet.

### Authorization Rules
- **Apply as Volunteer (`POST /volunteers/apply`):** Any authenticated user (uses `upsert` on `userId`, so re-applying updates `volunteerRole`, `bio`, `phone`, `email`).
- **Create Group Therapy Session (`POST /sessions/group`):** Allowed **only** if `user.role === "DOCTOR"` OR `VolunteerProfile.volunteerRole === "therapist"`. Otherwise returns `403 Forbidden`.
- **Create Recorded Audio Session (`POST /sessions/audio`):** Allowed **only** if `user.role === "DOCTOR"` OR `VolunteerProfile.volunteerRole === "audioCreator"`. Otherwise returns `403 Forbidden`.
- **Join Group Session (`POST /sessions/group/:sessionId/join`):** Checks `capacity` (if set). If the session is already at capacity and the user is not already a participant, returns `400 Bad Request` (`"Session is full"`).

---

## 3. REST Endpoints (All Authenticated)

### A. Volunteers (`VolunteerView`)

#### 3.1 Get My Volunteer Status
`GET /api/v1/support/volunteers/me`

**Response `200 OK` (Not a volunteer yet):**
```json
{
  "success": true,
  "message": "Volunteer status retrieved successfully",
  "data": {
    "isVolunteer": false,
    "volunteerRole": "none",
    "profile": null
  }
}
```

**Response `200 OK` (Active volunteer):**
```json
{
  "success": true,
  "message": "Volunteer status retrieved successfully",
  "data": {
    "isVolunteer": true,
    "volunteerRole": "therapist",
    "profile": {
      "id": "v1a2c3d4-1111-4222-8333-444455556666",
      "userId": "u1a2c3d4-1111-4222-8333-444455556666",
      "volunteerRole": "therapist",
      "bio": "أخصائي دعم نفسي بخبرة 5 سنوات في مساعدة مرضى الذئبة الحمراء",
      "phone": "01012345678",
      "email": "volunteer@lupuscare.com",
      "createdAt": "2026-12-16T21:20:00.000Z",
      "updatedAt": "2026-12-16T21:20:00.000Z"
    }
  }
}
```

---

#### 3.2 Apply / Update Volunteer Profile
`POST /api/v1/support/volunteers/apply`

**Request Body:**
```json
{
  "volunteerRole": "therapist",
  "bio": "أخصائي دعم نفسي بخبرة 5 سنوات في مساعدة مرضى الذئبة الحمراء",
  "phone": "01012345678",
  "email": "volunteer@lupuscare.com"
}
```
- `volunteerRole`: `"therapist" | "audioCreator"` (required)
- `bio`: string, min 5 chars, max 1500 (required)
- `phone`: string, min 6 chars, max 30 (required)
- `email`: valid email (required)

**Response `201 Created`:**
```json
{
  "success": true,
  "message": "Volunteer application submitted successfully",
  "data": {
    "profile": {
      "id": "v1a2c3d4-1111-4222-8333-444455556666",
      "userId": "u1a2c3d4-1111-4222-8333-444455556666",
      "volunteerRole": "therapist",
      "bio": "أخصائي دعم نفسي بخبرة 5 سنوات في مساعدة مرضى الذئبة الحمراء",
      "phone": "01012345678",
      "email": "volunteer@lupuscare.com",
      "createdAt": "2026-12-16T21:20:00.000Z",
      "updatedAt": "2026-12-16T21:20:00.000Z"
    }
  }
}
```

---

### B. Group Therapy Sessions (`TherapySessionsTypesSection`, `AddTherapySessionView`, `LiveSessionView`, `create_therapy_session_sheet`)

#### 3.3 List Group Therapy Sessions
`GET /api/v1/support/sessions/group`

**Query Parameters:**
| Param | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `page` | integer (≥ 1) | `1` | Page number |
| `limit` | integer (1–100) | `20` | Items per page |
| `liveOnly` | `"true" \| "false"` | — | Filter currently live sessions (`isLive === true`) |
| `isFree` | `"true" \| "false"` | — | Filter free vs paid sessions |
| `mine` | `"true" \| "false"` | — | Filter sessions created by the authenticated user |

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Group therapy sessions retrieved successfully",
  "data": {
    "sessions": [
      {
        "id": "s1a2c3d4-1111-4222-8333-444455556666",
        "title": "جلسة التعامل مع القلق والتوتر",
        "description": "جلسة دعم جماعي لمناقشة طرق الاسترخاء والتكيف النفسي.",
        "hostName": "د. سارة أحمد",
        "scheduledAt": "2026-12-18T18:00:00.000Z",
        "scheduleLabel": "الخميس • 8:00 م",
        "durationMinutes": 45,
        "capacity": 25,
        "isFree": true,
        "isVideo": true,
        "isLive": true,
        "participantsCount": 8,
        "isJoinedByMe": true,
        "isFull": false,
        "createdBy": {
          "userId": "d1a2c3d4-1111-4222-8333-444455556666",
          "name": "د. سارة أحمد",
          "role": "DOCTOR"
        },
        "createdAt": "2026-12-16T21:00:00.000Z",
        "updatedAt": "2026-12-16T21:05:00.000Z"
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

#### 3.4 Get Single Group Therapy Session
`GET /api/v1/support/sessions/group/:sessionId`

**Response `200 OK`:** Returns `{ "session": { ... } }` with `participantsCount`, `isJoinedByMe`, `isFull`, `createdBy`.

---

#### 3.5 Create Group Therapy Session
`POST /api/v1/support/sessions/group`

Requires `user.role === "DOCTOR"` or `VolunteerProfile.volunteerRole === "therapist"`.

**Request Body:**
```json
{
  "title": "جلسة التعامل مع القلق والتوتر",
  "description": "جلسة دعم جماعي لمناقشة طرق الاسترخاء والتكيف النفسي.",
  "hostName": "د. سارة أحمد",
  "scheduledAt": "2026-12-18T18:00:00.000Z",
  "scheduleLabel": "الخميس • 8:00 م",
  "durationMinutes": 45,
  "capacity": 25,
  "isFree": true,
  "isVideo": true,
  "isLive": false
}
```
- `title`: required (1–200 chars)
- `description`: required (1–2000 chars)
- `hostName`: optional (defaults to `user.name`)
- `scheduledAt`: optional ISO-8601 date-time
- `scheduleLabel`: optional string (e.g., `"الخميس • 8:00 م"`)
- `durationMinutes`: optional int `10..180` (default `45`)
- `capacity`: optional int `2..500` or `null` (default `25`)
- `isFree`: optional boolean (default `true`)
- `isVideo`: optional boolean (default `false`)
- `isLive`: optional boolean (default `false`)

**Response `201 Created`:** Returns `{ "session": { ... } }`.
**Errors:** `403 Forbidden` if user is neither `DOCTOR` nor `therapist` volunteer.

---

#### 3.6 Join Group Therapy Session
`POST /api/v1/support/sessions/group/:sessionId/join`

Idempotent (`upsert`): if already joined, returns `200 OK` without duplicating. Checks `capacity` for new participants.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Joined group therapy session successfully",
  "data": {
    "sessionId": "s1a2c3d4-1111-4222-8333-444455556666",
    "participantsCount": 9,
    "isJoinedByMe": true
  }
}
```
**Errors:** `400 Bad Request` (`"Session is full"`), `404 Not Found`.

---

#### 3.7 Leave Group Therapy Session
`DELETE /api/v1/support/sessions/group/:sessionId/join`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Left group therapy session successfully",
  "data": {
    "sessionId": "s1a2c3d4-1111-4222-8333-444455556666",
    "participantsCount": 8,
    "isJoinedByMe": false
  }
}
```

---

#### 3.8 Toggle Group Session Live Status (Creator Only)
`PATCH /api/v1/support/sessions/group/:sessionId/live`

**Request Body:**
```json
{
  "isLive": true
}
```

**Response `200 OK`:** Returns updated `{ "session": { ... } }`.
**Errors:** `403 Forbidden` (not creator), `404 Not Found`.

---

#### 3.9 Delete Group Therapy Session (Creator Only)
`DELETE /api/v1/support/sessions/group/:sessionId`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Group therapy session deleted successfully",
  "data": {
    "deletedSessionId": "s1a2c3d4-1111-4222-8333-444455556666"
  }
}
```

---

### C. Recorded Audio Sessions (`AddVoiceSessionView`, `TherapySessionsTypesSection`)

#### 3.10 List Recorded Audio Sessions
`GET /api/v1/support/sessions/audio`

**Query Parameters:**
| Param | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `page` | integer (≥ 1) | `1` | Page number |
| `limit` | integer (1–100) | `20` | Items per page |
| `category` | string | — | Exact case-insensitive category filter |
| `search` | string | — | Case-insensitive search in `title`, `description`, or `speakerName` |

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Recorded audio sessions retrieved successfully",
  "data": {
    "sessions": [
      {
        "id": "a1a2c3d4-1111-4222-8333-444455556666",
        "title": "تأمل مسائي للنوم الهادئ",
        "description": "تمرين تنفس واسترخاء تدريجي قبل النوم",
        "category": "استرخاء",
        "durationMinutes": 10,
        "speakerName": "نور محمد",
        "audioUrl": "https://cdn.example.com/audio/relax-10m.mp3",
        "createdBy": {
          "userId": "u1a2c3d4-1111-4222-8333-444455556666",
          "name": "نور محمد",
          "role": "PATIENT"
        },
        "createdAt": "2026-12-16T21:10:00.000Z"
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

#### 3.11 Create Recorded Audio Session
`POST /api/v1/support/sessions/audio`

Requires `user.role === "DOCTOR"` or `VolunteerProfile.volunteerRole === "audioCreator"`.

**Request Body:**
```json
{
  "title": "تأمل مسائي للنوم الهادئ",
  "description": "تمرين تنفس واسترخاء تدريجي قبل النوم",
  "category": "استرخاء",
  "durationMinutes": 10,
  "speakerName": "نور محمد",
  "audioUrl": "https://cdn.example.com/audio/relax-10m.mp3"
}
```
- `title`: required (1–200 chars)
- `description`: optional (max 2000 chars)
- `category`: optional (max 100 chars)
- `durationMinutes`: optional int `1..180` (default `10`)
- `speakerName`: optional (defaults to `user.name`)
- `audioUrl`: optional valid URL

**Response `201 Created`:** Returns `{ "session": { ... } }`.
**Errors:** `403 Forbidden` if user is neither `DOCTOR` nor `audioCreator` volunteer.

---

#### 3.12 Delete Recorded Audio Session (Creator Only)
`DELETE /api/v1/support/sessions/audio/:audioId`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Recorded audio session deleted successfully",
  "data": {
    "deletedAudioId": "a1a2c3d4-1111-4222-8333-444455556666"
  }
}
```

---

## 4. Error Responses

All errors follow the unified API envelope:
```json
{
  "success": false,
  "message": "Session is full"
}
```

| HTTP Status | Typical Causes |
| :--- | :--- |
| `400 Bad Request` | Invalid UUID param, Zod validation failure, `"Session is full"` on join |
| `401 Unauthorized` | Missing, invalid, or expired JWT access token |
| `403 Forbidden` | Non-doctor/non-therapist creating a group session; non-doctor/non-audioCreator creating an audio session; non-creator toggling live status or deleting a session |
| `404 Not Found` | `sessionId` or `audioId` does not exist |
| `500 Internal Server Error` | Unexpected server error |
