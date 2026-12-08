# Lupus Care Backend — Daily Diary API Contract (Flutter Integration Guide)

> **Source of Truth:** This document reflects the exact implemented Prisma models, Zod validation schemas, computed fields, statistics rules, and REST endpoints for **Phase 4 — Daily Diary** (`/api/v1/diary`), matching Flutter's `DiaryEntryModel`, `DiaryMood`, and `DiaryTag`.

---

## 1. Overview & Conventions

- **Base URL (Local):** `http://localhost:5000/api/v1/diary` *(Android Emulator: `http://10.0.2.2:5000/api/v1/diary`)*
- **Swagger UI:** `http://localhost:5000/api-docs` (Tag: `Diary`)
- **Privacy & Authentication:**
  - The Diary is a **private space exclusively for the patient**.
  - **Every endpoint** requires `Authorization: Bearer <accessToken>` and `role === "PATIENT"`.
  - Requests from `DOCTOR`, `FAMILY`, `PHARMACY`, or `ORGANIZATION` accounts are rejected with `403 Forbidden`.
  - Accessing, updating, toggling favorite, or deleting an entry belonging to another patient returns `404 Not Found` to avoid leaking entry existence.
- **Date & Time Formats:**
  - `dateTime`, `createdAt`, `updatedAt`: ISO-8601 UTC strings (e.g., `"2026-12-08T19:30:00.000Z"`).
  - Query date filters (`from`, `to`) and `lastSevenDays[].date`: `"YYYY-MM-DD"` (e.g., `"2026-12-08"`).

### Unified Response Envelope

**Success:**
```json
{
  "success": true,
  "message": "Human-readable status message",
  "data": { }
}
```

**Error:**
```json
{
  "success": false,
  "message": "Error summary message",
  "errors": [
    {
      "path": "body.dateTime",
      "message": "dateTime cannot be in the future"
    }
  ]
}
```

---

## 2. Enums

### `DiaryMood` (Prisma Enum)
| Value | Arabic Label (UI) | Score (for `weekAverageScore`) |
| --- | --- | --- |
| `great` | رائع | `5` |
| `good` | جيد | `4` |
| `okay` | عادي | `3` |
| `sad` | حزين | `2` |
| `bad` | سيء | `1` |

### `DiaryTag` (Prisma Enum)
```json
[
  "sleep",
  "medication",
  "pain",
  "fatigue",
  "family",
  "work",
  "exercise",
  "food",
  "gratitude"
]
```

---

## 3. Serialized `DiaryEntry` Object

Every endpoint returning a diary entry uses the exact same serialized shape:

```json
{
  "id": "a1b2c3d4-1111-4222-8333-444455556666",
  "dateTime": "2026-12-08T19:30:00.000Z",
  "mood": "good",
  "title": "يوم هادئ ومريح",
  "content": "التزمت بكل الجرعات النهاردة وحسيت بنشاط أفضل بعد المشي.",
  "tags": ["medication", "exercise", "gratitude"],
  "isFavorite": false,
  "wordCount": 10,
  "createdAt": "2026-12-08T19:35:00.000Z",
  "updatedAt": "2026-12-08T19:35:00.000Z"
}
```

### Computed Field
- `wordCount` (`integer`): Computed as `content.trim().split(/\s+/).filter(Boolean).length`.

---

## 4. Endpoints Reference

### 4.1 List Diary Entries
`GET /api/v1/diary`

Returns the patient's diary entries ordered by newest first (`dateTime desc`, `createdAt desc`).

#### Optional Query Parameters
| Param | Type | Description |
| --- | --- | --- |
| `mood` | `DiaryMood` | Filter by exact mood (`great`, `good`, `okay`, `sad`, `bad`) |
| `tag` | `DiaryTag` | Filter entries whose `tags` array contains this tag |
| `favoritesOnly` | `"true" \| "false"` | When `"true"`, returns only favorite entries (`isFavorite: true`) |
| `search` | `string` | Case-insensitive substring search across `title` and `content` |
| `from` | `YYYY-MM-DD` | Start date (inclusive, `00:00:00.000Z`) |
| `to` | `YYYY-MM-DD` | End date (inclusive, `23:59:59.999Z`); must be `>= from` if both provided |
| `page` | `integer` | Optional 1-based page number (default `1`, min `1`) |
| `limit` | `integer` | Optional page size (default `20`, min `1`, max `100`) |

#### Example Request
```http
GET /api/v1/diary?mood=good&tag=gratitude&favoritesOnly=true&search=جرعات&from=2026-12-01&to=2026-12-08&page=1&limit=20
Authorization: Bearer <accessToken>
```

#### Response (`200 OK`)
```json
{
  "success": true,
  "message": "Diary entries retrieved successfully",
  "data": {
    "entries": [
      {
        "id": "a1b2c3d4-1111-4222-8333-444455556666",
        "dateTime": "2026-12-08T19:30:00.000Z",
        "mood": "good",
        "title": "يوم هادئ ومريح",
        "content": "التزمت بكل الجرعات النهاردة وحسيت بنشاط أفضل بعد المشي.",
        "tags": ["medication", "exercise", "gratitude"],
        "isFavorite": true,
        "wordCount": 10,
        "createdAt": "2026-12-08T19:35:00.000Z",
        "updatedAt": "2026-12-08T19:40:00.000Z"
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

### 4.2 Get Diary Hero Card Statistics
`GET /api/v1/diary/stats`

Computes all summary statistics needed for the Diary Hero Card and weekly mood chart.

#### Computation Rules
- `totalCount`: Total number of diary entries for the patient.
- `favoritesCount`: Count of entries where `isFavorite === true`.
- `thisMonthCount`: Count of entries in the current calendar month.
- `totalWords`: Sum of `wordCount` across all entries.
- `hasEntryToday`: `true` if at least one entry has a `dateTime` falling on today's date.
- `streak`: Number of consecutive days with at least one entry, counting backward from **today** (if `hasEntryToday === true`) or from **yesterday** (if no entry has been written today yet). Returns `0` if neither today nor yesterday has an entry.
- `dominantMood`: Most frequently recorded `DiaryMood` across all entries (`null` if no entries). Ties favor the higher mood score.
- `weekAverageScore`: Average mood score (`great=5, good=4, okay=3, sad=2, bad=1`) across all entries in the last 7 days (`today - 6 days` through `today`), rounded to 2 decimal places (`null` if no entries in the last 7 days).
- `lastSevenDays`: Array of exactly 7 objects ordered from oldest (`today - 6 days`) to `today`, each `{ date: "YYYY-MM-DD", mood: DiaryMood | null }` where `mood` is the **latest** entry's mood on that day.
- `topTags`: Array of `{ tag: DiaryTag, count: number }` sorted by `count` descending (tie-breaker alphabetically).

#### Response (`200 OK`)
```json
{
  "success": true,
  "message": "Diary statistics retrieved successfully",
  "data": {
    "totalCount": 14,
    "favoritesCount": 3,
    "thisMonthCount": 6,
    "totalWords": 420,
    "hasEntryToday": true,
    "streak": 4,
    "dominantMood": "good",
    "weekAverageScore": 4.25,
    "lastSevenDays": [
      { "date": "2026-12-02", "mood": null },
      { "date": "2026-12-03", "mood": "okay" },
      { "date": "2026-12-04", "mood": null },
      { "date": "2026-12-05", "mood": "good" },
      { "date": "2026-12-06", "mood": "great" },
      { "date": "2026-12-07", "mood": "good" },
      { "date": "2026-12-08", "mood": "great" }
    ],
    "topTags": [
      { "tag": "medication", "count": 9 },
      { "tag": "gratitude", "count": 6 },
      { "tag": "sleep", "count": 4 }
    ]
  }
}
```

---

### 4.3 Get Single Diary Entry
`GET /api/v1/diary/:id`

Returns a single diary entry owned by the authenticated patient. Returns `404` if not found or owned by another patient.

#### Response (`200 OK`)
```json
{
  "success": true,
  "message": "Diary entry retrieved successfully",
  "data": {
    "entry": {
      "id": "a1b2c3d4-1111-4222-8333-444455556666",
      "dateTime": "2026-12-08T19:30:00.000Z",
      "mood": "good",
      "title": "يوم هادئ ومريح",
      "content": "التزمت بكل الجرعات النهاردة وحسيت بنشاط أفضل بعد المشي.",
      "tags": ["medication", "exercise", "gratitude"],
      "isFavorite": false,
      "wordCount": 10,
      "createdAt": "2026-12-08T19:35:00.000Z",
      "updatedAt": "2026-12-08T19:35:00.000Z"
    }
  }
}
```

---

### 4.4 Create Diary Entry
`POST /api/v1/diary`

#### Request Body
| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| `dateTime` | `string` (ISO-8601) | No | Defaults to current timestamp (`now`). **Cannot be in the future.** |
| `mood` | `DiaryMood` | Yes | Must be one of `great`, `good`, `okay`, `sad`, `bad` |
| `title` | `string \| null` | No | Trimmed; max 200 chars; empty string is normalized to `null` |
| `content` | `string` | Yes | Trimmed; minimum 1 character; max 10,000 characters |
| `tags` | `DiaryTag[]` | No | Defaults to `[]`; duplicate tags are automatically deduplicated |
| `isFavorite` | `boolean` | No | Defaults to `false` |

#### Example Request
```json
{
  "dateTime": "2026-12-08T19:30:00.000Z",
  "mood": "great",
  "title": "يوم جميل",
  "content": "النوم كان منتظم ومفيش ألم مفاصل النهاردة الحمد لله.",
  "tags": ["sleep", "gratitude", "sleep"],
  "isFavorite": true
}
```

#### Response (`201 Created`)
```json
{
  "success": true,
  "message": "Diary entry created successfully",
  "data": {
    "entry": {
      "id": "b2c3d4e5-1111-4222-8333-444455556666",
      "dateTime": "2026-12-08T19:30:00.000Z",
      "mood": "great",
      "title": "يوم جميل",
      "content": "النوم كان منتظم ومفيش ألم مفاصل النهاردة الحمد لله.",
      "tags": ["sleep", "gratitude"],
      "isFavorite": true,
      "wordCount": 9,
      "createdAt": "2026-12-08T19:35:10.000Z",
      "updatedAt": "2026-12-08T19:35:10.000Z"
    }
  }
}
```

---

### 4.5 Update Diary Entry
`PATCH /api/v1/diary/:id`

Updates any subset of `dateTime`, `mood`, `title`, `content`, `tags`, `isFavorite`. At least one field must be provided.

#### Example Request
```json
{
  "mood": "good",
  "title": "يوم جيد جداً",
  "tags": ["sleep", "exercise"]
}
```

#### Response (`200 OK`)
```json
{
  "success": true,
  "message": "Diary entry updated successfully",
  "data": {
    "entry": {
      "id": "b2c3d4e5-1111-4222-8333-444455556666",
      "dateTime": "2026-12-08T19:30:00.000Z",
      "mood": "good",
      "title": "يوم جيد جداً",
      "content": "النوم كان منتظم ومفيش ألم مفاصل النهاردة الحمد لله.",
      "tags": ["sleep", "exercise"],
      "isFavorite": true,
      "wordCount": 9,
      "createdAt": "2026-12-08T19:35:10.000Z",
      "updatedAt": "2026-12-08T20:00:00.000Z"
    }
  }
}
```

---

### 4.6 Toggle Favorite Status
`PATCH /api/v1/diary/:id/favorite`

Flips `isFavorite` (`!current`) with no request body required and returns the updated entry.

#### Response (`200 OK`)
```json
{
  "success": true,
  "message": "Diary entry favorite status updated successfully",
  "data": {
    "entry": {
      "id": "b2c3d4e5-1111-4222-8333-444455556666",
      "dateTime": "2026-12-08T19:30:00.000Z",
      "mood": "good",
      "title": "يوم جيد جداً",
      "content": "النوم كان منتظم ومفيش ألم مفاصل النهاردة الحمد لله.",
      "tags": ["sleep", "exercise"],
      "isFavorite": false,
      "wordCount": 9,
      "createdAt": "2026-12-08T19:35:10.000Z",
      "updatedAt": "2026-12-08T20:05:00.000Z"
    }
  }
}
```

---

### 4.7 Delete Diary Entry
`DELETE /api/v1/diary/:id`

Permanently deletes the diary entry after verifying ownership.

#### Response (`200 OK`)
```json
{
  "success": true,
  "message": "Diary entry deleted successfully",
  "data": {
    "id": "b2c3d4e5-1111-4222-8333-444455556666"
  }
}
```

---

## 5. Error Cases & Status Codes

| Status Code | Cause | Example Response |
| --- | --- | --- |
| `400 Bad Request` | Zod validation error (invalid enum, empty `content`, future `dateTime`, invalid UUID, `to < from`, invalid `page`/`limit`, empty PATCH body) | `{ "success": false, "message": "Validation failed", "errors": [{ "path": "body.dateTime", "message": "dateTime cannot be in the future" }] }` |
| `401 Unauthorized` | Missing, invalid, or expired JWT access token | `{ "success": false, "message": "Access token is missing or malformed" }` |
| `403 Forbidden` | Authenticated user is not a `PATIENT` (e.g., `DOCTOR` or `FAMILY`) | `{ "success": false, "message": "Access denied for role: DOCTOR" }` |
| `404 Not Found` | Diary entry does not exist or belongs to another patient | `{ "success": false, "message": "Diary entry not found" }` |
| `500 Internal Server Error` | Unexpected server or database error | `{ "success": false, "message": "Internal Server Error" }` |
