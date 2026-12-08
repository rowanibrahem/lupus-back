# Lupus Care Backend — Symptom Tracker & Doctor Report API Contract (Flutter Integration Guide)

> **Source of Truth:** This document reflects the exact implemented Prisma models, Zod validation schemas, computed fields, calendar/chart aggregations, doctor report equations, and REST endpoints for **Symptom Tracker & Doctor Reports** (`/api/v1/symptoms`), matching Flutter's `SymptomLogModel`, `SymptomType`, `SymptomTrigger`, `MedicationAdherence`, and `SymptomPeriodSummary`.

---

## 1. Overview & Conventions

- **Base URL (Local):** `http://localhost:5000/api/v1/symptoms` *(Android Emulator: `http://10.0.2.2:5000/api/v1/symptoms`)*
- **Swagger UI:** `http://localhost:5000/api-docs` (Tag: `Symptoms`)
- **Authentication & Role Access:**
  - Every endpoint requires `Authorization: Bearer <accessToken>`.
  - Patient CRUD, Calendar, and Self-Report endpoints require `role === "PATIENT"`.
  - Accessing, updating, or deleting a symptom log belonging to another patient returns `404 Not Found`.
  - `GET /api/v1/symptoms/patient/:patientId/report` allows `DOCTOR` (any existing patient) or `FAMILY` (only when `familyProfile.linkedPatientId === patientId`, otherwise `403 Forbidden`).
- **Date & Time Formats:**
  - `dateTime`, `createdAt`, `updatedAt`: ISO-8601 UTC strings (e.g., `"2026-12-08T18:00:00.000Z"`).
  - Date query params (`date`, `from`, `to`) and calendar/report date fields: `"YYYY-MM-DD"`.
  - Calendar `month` query param: `"YYYY-MM"`.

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
      "path": "body.symptoms",
      "message": "At least one symptom or custom symptom is required when severity is greater than 1"
    }
  ]
}
```

---

## 2. Enums

### `SymptomType` (Prisma Enum — 14 values)
```json
[
  "skinRash",
  "fever",
  "headache",
  "shortnessOfBreath",
  "fatigue",
  "jointPain",
  "swelling",
  "raynauds",
  "generalMalaise",
  "moodAnxiety",
  "mouthUlcers",
  "hairLoss",
  "sunSensitivity",
  "chestPain"
]
```

### `SymptomTrigger` (Prisma Enum — 6 values)
```json
[
  "sunExposure",
  "stress",
  "poorSleep",
  "physicalExertion",
  "weatherChange",
  "missedMedication"
]
```

### `SymptomMedicationAdherence` (Prisma Enum — 3 values)
| Value | Report Weight | Description |
| --- | --- | --- |
| `yes` | `1.0` | Took all prescribed doses |
| `partial` | `0.5` | Took some doses |
| `no` | `0.0` | Missed prescribed doses |

### `trend` (Report Trend Values)
- `"improving"`
- `"stable"`
- `"worsening"`
- `"notEnoughData"`

---

## 3. Serialized `SymptomLog` Object

Every endpoint returning a symptom log uses this exact shape:

```json
{
  "id": "f1e2d3c4-1111-4222-8333-444455556666",
  "dateTime": "2026-12-08T18:00:00.000Z",
  "severity": 4,
  "isFlare": true,
  "symptoms": ["jointPain", "fatigue"],
  "customSymptoms": ["ألم أسفل الظهر"],
  "triggers": ["stress", "poorSleep"],
  "medicationAdherence": "yes",
  "notes": "الألم زاد بعد قلة النوم.",
  "createdAt": "2026-12-08T18:05:00.000Z",
  "updatedAt": "2026-12-08T18:05:00.000Z"
}
```

### Computed Field
- `isFlare` (`boolean`): Computed as `severity >= 4`.

### Deduplication & Validation Rules
- `severity`: Integer from `1` to `5`.
- `dateTime`: Optional ISO-8601 string (defaults to `now`). **Cannot be in the future.**
- **Severity > 1 Rule:** When `severity > 1`, at least one symptom must be present (`symptoms.length > 0 || customSymptoms.length > 0`). When `severity === 1`, both arrays may be empty.
  - This rule is enforced on `POST /api/v1/symptoms` **and** re-evaluated on the merged state during `PATCH /api/v1/symptoms/:id`.
- `symptoms`, `triggers`, `customSymptoms`: Automatically deduplicated. `customSymptoms` entries are trimmed and empty strings are removed.
- `notes`: Optional nullable string, trimmed, max 2,000 characters; empty string is normalized to `null`.

---

## 4. Endpoints Reference

### 4.1 List Symptom Logs
`GET /api/v1/symptoms` — **Role:** `PATIENT`

Returns the patient's symptom logs ordered newest first (`dateTime desc`, `createdAt desc`).

#### Optional Query Parameters
| Param | Type | Description |
| --- | --- | --- |
| `date` | `YYYY-MM-DD` | Filter logs for a single specific calendar day |
| `from` | `YYYY-MM-DD` | Start date (inclusive, `00:00:00.000Z`) |
| `to` | `YYYY-MM-DD` | End date (inclusive, `23:59:59.999Z`); must be `>= from` |
| `minSeverity` | `integer (1..5)` | Minimum severity filter |
| `flareOnly` | `"true" \| "false"` | When `"true"`, restricts results to `severity >= 4` |
| `symptom` | `SymptomType` | Filter logs whose `symptoms` array contains this value |
| `trigger` | `SymptomTrigger` | Filter logs whose `triggers` array contains this value |
| `page` | `integer` | 1-based page number (default `1`, min `1`) |
| `limit` | `integer` | Page size (default `20`, min `1`, max `100`) |

#### Example Request
```http
GET /api/v1/symptoms?from=2026-12-01&to=2026-12-08&flareOnly=true&symptom=jointPain&page=1&limit=20
Authorization: Bearer <accessToken>
```

#### Response (`200 OK`)
```json
{
  "success": true,
  "message": "Symptom logs retrieved successfully",
  "data": {
    "logs": [
      {
        "id": "f1e2d3c4-1111-4222-8333-444455556666",
        "dateTime": "2026-12-08T18:00:00.000Z",
        "severity": 4,
        "isFlare": true,
        "symptoms": ["jointPain", "fatigue"],
        "customSymptoms": ["ألم أسفل الظهر"],
        "triggers": ["stress", "poorSleep"],
        "medicationAdherence": "yes",
        "notes": "الألم زاد بعد قلة النوم.",
        "createdAt": "2026-12-08T18:05:00.000Z",
        "updatedAt": "2026-12-08T18:05:00.000Z"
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

### 4.2 Get Symptom Calendar & Charts
`GET /api/v1/symptoms/calendar` — **Role:** `PATIENT`

#### Optional Query Parameters
| Param | Type | Description |
| --- | --- | --- |
| `month` | `YYYY-MM` | Target calendar month (defaults to current month) |

#### Response Fields
- `month`: `"YYYY-MM"`
- `days`: One entry per day of the requested month (`1..daysInMonth`), each `{ date, logsCount, maxSeverity, avgSeverity, hasFlare }`. When `logsCount === 0`, `maxSeverity` and `avgSeverity` are `null` and `hasFlare` is `false`.
- `weeklyChart`: 7 days of the current week from **Saturday to Friday**, each `{ date, avgSeverity }` (`null` if no logs on that day).
- `monthlyChartBuckets`: Last 30 days (`today - 29` through `today`) split chronologically into 6 buckets of 5 days each, each `{ from, to, avgSeverity }` (`null` if no logs in that bucket).

#### Response (`200 OK`)
```json
{
  "success": true,
  "message": "Symptom calendar retrieved successfully",
  "data": {
    "month": "2026-12",
    "days": [
      { "date": "2026-12-01", "logsCount": 0, "maxSeverity": null, "avgSeverity": null, "hasFlare": false },
      { "date": "2026-12-02", "logsCount": 2, "maxSeverity": 4, "avgSeverity": 3.5, "hasFlare": true }
    ],
    "weeklyChart": [
      { "date": "2026-12-05", "avgSeverity": 2 },
      { "date": "2026-12-06", "avgSeverity": null },
      { "date": "2026-12-07", "avgSeverity": 3.5 },
      { "date": "2026-12-08", "avgSeverity": 4 },
      { "date": "2026-12-09", "avgSeverity": null },
      { "date": "2026-12-10", "avgSeverity": null },
      { "date": "2026-12-11", "avgSeverity": null }
    ],
    "monthlyChartBuckets": [
      { "from": "2026-11-09", "to": "2026-11-13", "avgSeverity": null },
      { "from": "2026-11-14", "to": "2026-11-18", "avgSeverity": 2.5 },
      { "from": "2026-11-19", "to": "2026-11-23", "avgSeverity": 3 },
      { "from": "2026-11-24", "to": "2026-11-28", "avgSeverity": 2.3 },
      { "from": "2026-11-29", "to": "2026-12-03", "avgSeverity": 3.5 },
      { "from": "2026-12-04", "to": "2026-12-08", "avgSeverity": 3.2 }
    ]
  }
}
```

---

### 4.3 Get Patient's Doctor Report
`GET /api/v1/symptoms/report` — **Role:** `PATIENT`

#### Optional Query Parameters
| Param | Type | Default | Allowed Values |
| --- | --- | --- | --- |
| `days` | `integer` | `30` | `7`, `30`, `90` |

#### Exact Report Formulas (Matches Flutter `SymptomPeriodSummary`)
- `from` / `to`: Inclusive window of `days` calendar days ending today (`from = today - (days - 1)`, `to = today`).
- `totalLogs`: Total number of logs in the period.
- `averageSeverity`: Mean severity rounded to 1 decimal place (`0` if `totalLogs === 0`).
- `flareDaysCount`: Count of unique calendar days (`YYYY-MM-DD`) in the period with at least one log where `severity >= 4`.
- `adherencePercentage`: Mean of adherence weights (`yes = 1.0`, `partial = 0.5`, `no = 0.0`) × 100, rounded to the nearest integer (`0` if `totalLogs === 0`).
- `trend`:
  1. If `totalLogs < 2` -> `"notEnoughData"`.
  2. Otherwise, if the immediately preceding period of equal length (`days`) has logs: `diff = currentAvg - previousAvg`.
  3. Otherwise (no logs in the preceding period): sort current period logs chronologically (oldest -> newest), split into `olderHalf = sorted.slice(0, floor(n / 2))` and `newerHalf = sorted.slice(floor(n / 2))`, and compute `diff = avg(newerHalf) - avg(olderHalf)`.
  4. Thresholds: `diff <= -0.35` -> `"improving"`, `diff >= 0.35` -> `"worsening"`, otherwise `"stable"`.
- `topSymptoms`: Combined counts of `symptoms` (`isCustom: false`) and `customSymptoms` (`isCustom: true`), sorted by `count` descending.
- `topTriggers`: Counts of `triggers`, sorted by `count` descending.
- `logs`: All logs in the period sorted newest first (`dateTime desc`, `createdAt desc`).

#### Response (`200 OK`)
```json
{
  "success": true,
  "message": "Symptom report retrieved successfully",
  "data": {
    "periodDays": 30,
    "from": "2026-11-09",
    "to": "2026-12-08",
    "totalLogs": 5,
    "averageSeverity": 2.8,
    "flareDaysCount": 2,
    "adherencePercentage": 80,
    "trend": "improving",
    "topSymptoms": [
      { "name": "jointPain", "isCustom": false, "count": 4 },
      { "name": "fatigue", "isCustom": false, "count": 3 },
      { "name": "ألم أسفل الظهر", "isCustom": true, "count": 2 }
    ],
    "topTriggers": [
      { "trigger": "stress", "count": 3 },
      { "trigger": "poorSleep", "count": 2 }
    ],
    "logs": []
  }
}
```

---

### 4.4 Get Single Symptom Log
`GET /api/v1/symptoms/:id` — **Role:** `PATIENT` (owner only)

Returns `{ log }` for the requested UUID, or `404 Not Found` if missing or owned by another patient.

#### Response (`200 OK`)
```json
{
  "success": true,
  "message": "Symptom log retrieved successfully",
  "data": {
    "log": {
      "id": "f1e2d3c4-1111-4222-8333-444455556666",
      "dateTime": "2026-12-08T18:00:00.000Z",
      "severity": 4,
      "isFlare": true,
      "symptoms": ["jointPain", "fatigue"],
      "customSymptoms": ["ألم أسفل الظهر"],
      "triggers": ["stress", "poorSleep"],
      "medicationAdherence": "yes",
      "notes": "الألم زاد بعد قلة النوم.",
      "createdAt": "2026-12-08T18:05:00.000Z",
      "updatedAt": "2026-12-08T18:05:00.000Z"
    }
  }
}
```

---

### 4.5 Create Symptom Log
`POST /api/v1/symptoms` — **Role:** `PATIENT`

#### Request Body
| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| `dateTime` | `string` (ISO-8601) | No | Defaults to `now`; cannot be in the future |
| `severity` | `integer` | Yes | `1..5`; if `> 1`, requires at least one symptom in `symptoms` or `customSymptoms` |
| `symptoms` | `SymptomType[]` | No | Defaults to `[]`; deduplicated |
| `customSymptoms` | `string[]` | No | Defaults to `[]`; trimmed, empties dropped, deduplicated (max 30 items, 100 chars each) |
| `triggers` | `SymptomTrigger[]` | No | Defaults to `[]`; deduplicated |
| `medicationAdherence` | `SymptomMedicationAdherence` | No | Defaults to `"yes"` |
| `notes` | `string \| null` | No | Trimmed, max 2,000 chars, empty -> `null` |

#### Example Request
```json
{
  "dateTime": "2026-12-08T18:00:00.000Z",
  "severity": 4,
  "symptoms": ["jointPain", "fatigue", "jointPain"],
  "customSymptoms": ["  ألم أسفل الظهر  ", "", "ألم أسفل الظهر"],
  "triggers": ["stress", "poorSleep"],
  "medicationAdherence": "partial",
  "notes": "الألم زاد بعد قلة النوم."
}
```

#### Response (`201 Created`)
```json
{
  "success": true,
  "message": "Symptom log created successfully",
  "data": {
    "log": {
      "id": "f1e2d3c4-1111-4222-8333-444455556666",
      "dateTime": "2026-12-08T18:00:00.000Z",
      "severity": 4,
      "isFlare": true,
      "symptoms": ["jointPain", "fatigue"],
      "customSymptoms": ["ألم أسفل الظهر"],
      "triggers": ["stress", "poorSleep"],
      "medicationAdherence": "partial",
      "notes": "الألم زاد بعد قلة النوم.",
      "createdAt": "2026-12-08T18:05:00.000Z",
      "updatedAt": "2026-12-08T18:05:00.000Z"
    }
  }
}
```

---

### 4.6 Update Symptom Log
`PATCH /api/v1/symptoms/:id` — **Role:** `PATIENT` (owner only)

Updates any subset of `dateTime`, `severity`, `symptoms`, `customSymptoms`, `triggers`, `medicationAdherence`, `notes`.
- Rejects empty body `{}` with `400 Bad Request`.
- Re-validates the `severity > 1` symptom requirement on the resulting merged state.

#### Example Request
```json
{
  "severity": 2,
  "medicationAdherence": "yes",
  "notes": "تحسن بسيط بعد الراحة"
}
```

#### Response (`200 OK`)
```json
{
  "success": true,
  "message": "Symptom log updated successfully",
  "data": {
    "log": {
      "id": "f1e2d3c4-1111-4222-8333-444455556666",
      "dateTime": "2026-12-08T18:00:00.000Z",
      "severity": 2,
      "isFlare": false,
      "symptoms": ["jointPain", "fatigue"],
      "customSymptoms": ["ألم أسفل الظهر"],
      "triggers": ["stress", "poorSleep"],
      "medicationAdherence": "yes",
      "notes": "تحسن بسيط بعد الراحة",
      "createdAt": "2026-12-08T18:05:00.000Z",
      "updatedAt": "2026-12-08T18:20:00.000Z"
    }
  }
}
```

---

### 4.7 Delete Symptom Log
`DELETE /api/v1/symptoms/:id` — **Role:** `PATIENT` (owner only)

#### Response (`200 OK`)
```json
{
  "success": true,
  "message": "Symptom log deleted successfully",
  "data": {
    "id": "f1e2d3c4-1111-4222-8333-444455556666"
  }
}
```

---

### 4.8 Get Patient's Doctor Report (Doctor / Linked Family)
`GET /api/v1/symptoms/patient/:patientId/report` — **Role:** `DOCTOR` or `FAMILY`

- `DOCTOR`: Can view any existing patient's report.
- `FAMILY`: Must have `familyProfile.linkedPatientId === patientId`, otherwise returns `403 Forbidden`.
- Query param: `?days=7|30|90` (default `30`).

#### Response (`200 OK`)
```json
{
  "success": true,
  "message": "Patient symptom report retrieved successfully",
  "data": {
    "patient": {
      "id": "88a1b2c3-1111-4222-8333-444455556666",
      "name": "سارة أحمد",
      "lupusType": "SLE"
    },
    "report": {
      "periodDays": 30,
      "from": "2026-11-09",
      "to": "2026-12-08",
      "totalLogs": 5,
      "averageSeverity": 2.8,
      "flareDaysCount": 2,
      "adherencePercentage": 80,
      "trend": "improving",
      "topSymptoms": [
        { "name": "jointPain", "isCustom": false, "count": 4 }
      ],
      "topTriggers": [
        { "trigger": "stress", "count": 3 }
      ],
      "logs": []
    }
  }
}
```

---

## 5. Error Cases & Status Codes

| Status Code | Cause | Example Response |
| --- | --- | --- |
| `400 Bad Request` | Zod validation error (`severity` out of `1..5`, `severity > 1` with empty symptoms on POST or merged PATCH, future `dateTime`, invalid enum, `to < from`, invalid `days`, invalid `month`, empty PATCH body, invalid UUID) | `{ "success": false, "message": "Validation failed", "errors": [{ "path": "body.symptoms", "message": "At least one symptom or custom symptom is required when severity is greater than 1" }] }` |
| `401 Unauthorized` | Missing, invalid, or expired JWT access token | `{ "success": false, "message": "Access token is missing or malformed" }` |
| `403 Forbidden` | Wrong role for endpoint, or `FAMILY` requesting an unlinked `patientId` | `{ "success": false, "message": "You are only authorized to view symptom reports for your linked patient" }` |
| `404 Not Found` | Symptom log does not exist or belongs to another patient, or target `patientId` does not exist | `{ "success": false, "message": "Symptom log not found" }` |
| `500 Internal Server Error` | Unexpected server or database error | `{ "success": false, "message": "Internal Server Error" }` |
