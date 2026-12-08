# Lupus Care Backend — Medical Tests API Contract (Flutter Integration Guide)

> **Source of Truth:** This document reflects the exact implemented Prisma models, Zod validation schemas, file upload/storage rules, computed fields, and REST endpoints for **Medical Tests** (`/api/v1/medical-tests`), matching Flutter's `MedicalTestModel` and `MedicalTestFile`.

---

## 1. Overview & Conventions

- **Base URL (Local):** `http://localhost:5000/api/v1/medical-tests` *(Android Emulator: `http://10.0.2.2:5000/api/v1/medical-tests`)*
- **Swagger UI:** `http://localhost:5000/api-docs` (Tag: `Medical Tests`)
- **Authentication:** All endpoints require `Authorization: Bearer <accessToken>` and role-based authorization (`PATIENT`, `DOCTOR`, or `FAMILY`).
- **Date & Time Formats:**
  - Calendar date (`date`): `"YYYY-MM-DD"` (e.g., `"2026-12-08"`)
  - Scheduled time (`time`): `{ "hour": 0..23, "minute": 0..59 }` or `null` (for `oldTest`)
  - Timestamps (`createdAt`, `uploadedAt`): ISO 8601 UTC string (e.g., `"2026-12-08T14:20:00.000Z"`)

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
      "path": "body.date",
      "message": "Date for an old test cannot be in the future"
    }
  ]
}
```

---

## 2. Enums, Allowed Values & File Upload Rules

### `MedicalTestType` (Prisma Enum)
| Value | Meaning | Notes |
| --- | --- | --- |
| `oldTest` | تحليل سابق | Historical test (`date <= today`), created via `multipart/form-data` with optional files |
| `scheduledTest` | تحليل مجدول | Scheduled appointment with required `time: { hour, minute }`, optional `recurrence`, `location`, `reminderBefore` |

### `recurrence` (Zod Enum, nullable/optional)
```json
["مرة واحدة", "أسبوعياً", "شهرياً", "كل 3 شهور", "سنوياً"]
```

### `reminderBefore` (Zod Enum, nullable/optional)
```json
[
  "قبل الموعد بيوم",
  "قبل الموعد بساعة",
  "قبل الموعد بـ 30 دقيقة",
  "قبل الموعد بـ 15 دقيقة",
  "في نفس الموعد",
  "بدون تنبيه"
]
```

### File Upload Constraints (`multipart/form-data`)
- **Field Name:** `files`
- **Allowed Extensions & MIME Types (both validated together):**
  - `pdf` → `application/pdf`
  - `jpg`, `jpeg` → `image/jpeg`
  - `png` → `image/png`
  - `webp` → `image/webp`
- **Max File Size:** `5MB` (`5,242,880` bytes) per file
- **Max Files per Request:** `5` files
- **File `path` Format:**
  - Production (Cloudinary configured): Full HTTPS URL (e.g. `https://res.cloudinary.com/...`)
  - Local development fallback: Relative path `/uploads/medical-tests/<patientId>/<filename>` (prepend Base URL in Flutter when `path.startsWith('/')`)
- **Security Note:** Internal `storageKey` is stored in the database for permanent deletion cleanup and is **never** returned in API responses.

---

## 3. Data Models & Computed Fields

### `MedicalTestFile` Object
```json
{
  "id": "f1a2b3c4-1111-4222-8333-444455556666",
  "name": "cbc-result.pdf",
  "path": "/uploads/medical-tests/a1b2c3d4-.../1733660000-uuid.pdf",
  "extension": "pdf",
  "sizeBytes": 245120,
  "uploadedAt": "2026-12-08T14:25:10.000Z"
}
```

### `MedicalTest` Object (Computed Fields)
Every returned `MedicalTest` includes these computed fields matching Flutter's `MedicalTestModel`:
- `hasResults` (`boolean`): `files.length > 0`
- `isDueOrPast` (`boolean`): `type === "scheduledTest" && scheduledDateTime <= now`
- `isDueAndPending` (`boolean`): `isDueOrPast && !isCompleted && !hasResults`
- `statusLabel` (`string`):
  - If `type === "oldTest"`: `hasResults ? "تم إرفاق النتائج" : "تحليل سابق"`
  - If `type === "scheduledTest"`:
    1. `hasResults` → `"تم إرفاق النتائج"`
    2. `isCompleted` → `"مكتمل"`
    3. `isDueAndPending` → `"متأخر"`
    4. Otherwise → `"قادم"`

### `upcomingReminders` Rule
Included in `GET /api/v1/medical-tests` and `GET /api/v1/medical-tests/patient/:patientId`. Contains scheduled tests matching:
```text
type === "scheduledTest"
&& !isCompleted
&& !hasResults
&& reminderBefore != null
&& reminderBefore !== "بدون تنبيه"
```
Sorted chronologically (soonest `date` + `time` first).

---

## 4. Endpoints Reference

### 4.1 List Patient's Medical Tests (`GET /api/v1/medical-tests`)
- **Roles:** `PATIENT`
- **Query Params (optional):**
  - `type`: `oldTest` | `scheduledTest`

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Medical tests retrieved successfully",
  "data": {
    "tests": [
      {
        "id": "c9a8b7d6-1234-4567-89ab-cdef01234567",
        "type": "scheduledTest",
        "testName": "تحليل Anti-dsDNA",
        "doctorName": null,
        "date": "2026-12-20",
        "time": { "hour": 9, "minute": 30 },
        "recurrence": "كل 3 شهور",
        "location": "معمل المختبر - المعادي",
        "reminderBefore": "قبل الموعد بيوم",
        "notes": "صيام 8 ساعات",
        "isCompleted": false,
        "createdAt": "2026-12-08T14:20:00.000Z",
        "files": [],
        "hasResults": false,
        "isDueOrPast": false,
        "isDueAndPending": false,
        "statusLabel": "قادم"
      }
    ],
    "upcomingReminders": [
      {
        "id": "c9a8b7d6-1234-4567-89ab-cdef01234567",
        "type": "scheduledTest",
        "testName": "تحليل Anti-dsDNA",
        "doctorName": null,
        "date": "2026-12-20",
        "time": { "hour": 9, "minute": 30 },
        "recurrence": "كل 3 شهور",
        "location": "معمل المختبر - المعادي",
        "reminderBefore": "قبل الموعد بيوم",
        "notes": "صيام 8 ساعات",
        "isCompleted": false,
        "createdAt": "2026-12-08T14:20:00.000Z",
        "files": [],
        "hasResults": false,
        "isDueOrPast": false,
        "isDueAndPending": false,
        "statusLabel": "قادم"
      }
    ]
  }
}
```

---

### 4.2 Get Single Medical Test (`GET /api/v1/medical-tests/:id`)
- **Roles:** `PATIENT` (owner only)

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Medical test retrieved successfully",
  "data": {
    "test": {
      "id": "b1c2d3e4-1234-4567-89ab-cdef01234567",
      "type": "oldTest",
      "testName": "صورة دم كاملة (CBC)",
      "doctorName": "د. أحمد محمود",
      "date": "2026-11-25",
      "time": null,
      "recurrence": null,
      "location": null,
      "reminderBefore": null,
      "notes": "النتائج طبيعية",
      "isCompleted": false,
      "createdAt": "2026-12-08T14:22:00.000Z",
      "files": [
        {
          "id": "f1a2b3c4-1111-4222-8333-444455556666",
          "name": "cbc-result.pdf",
          "path": "/uploads/medical-tests/a1b2c3d4-.../1733660000-uuid.pdf",
          "extension": "pdf",
          "sizeBytes": 245120,
          "uploadedAt": "2026-12-08T14:22:00.000Z"
        }
      ],
      "hasResults": true,
      "isDueOrPast": false,
      "isDueAndPending": false,
      "statusLabel": "تم إرفاق النتائج"
    }
  }
}
```

---

### 4.3 Add Old Medical Test (`POST /api/v1/medical-tests/old`)
- **Roles:** `PATIENT`
- **Content-Type:** `multipart/form-data`
- **Form Fields:**
  - `testName` (`string`, required)
  - `date` (`YYYY-MM-DD`, required, must be `<= today`)
  - `doctorName` (`string`, optional)
  - `notes` (`string`, optional)
  - `files` (`File[]`, optional, up to 5 files: `pdf, jpg, jpeg, png, webp`, max `5MB` each)
- **Atomicity:** If saving to the database fails after files are uploaded, all uploaded files are automatically deleted from storage.

**Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Old medical test created successfully",
  "data": {
    "test": {
      "id": "b1c2d3e4-1234-4567-89ab-cdef01234567",
      "type": "oldTest",
      "testName": "صورة دم كاملة (CBC)",
      "doctorName": "د. أحمد محمود",
      "date": "2026-11-25",
      "time": null,
      "recurrence": null,
      "location": null,
      "reminderBefore": null,
      "notes": "النتائج طبيعية",
      "isCompleted": false,
      "createdAt": "2026-12-08T14:22:00.000Z",
      "files": [
        {
          "id": "f1a2b3c4-1111-4222-8333-444455556666",
          "name": "cbc-result.pdf",
          "path": "/uploads/medical-tests/a1b2c3d4-.../1733660000-uuid.pdf",
          "extension": "pdf",
          "sizeBytes": 245120,
          "uploadedAt": "2026-12-08T14:22:00.000Z"
        }
      ],
      "hasResults": true,
      "isDueOrPast": false,
      "isDueAndPending": false,
      "statusLabel": "تم إرفاق النتائج"
    }
  }
}
```

---

### 4.4 Schedule Medical Test (`POST /api/v1/medical-tests/scheduled`)
- **Roles:** `PATIENT`
- **Content-Type:** `application/json`

**Request Body:**
```json
{
  "testName": "تحليل Anti-dsDNA",
  "date": "2026-12-20",
  "time": { "hour": 9, "minute": 30 },
  "recurrence": "كل 3 شهور",
  "location": "معمل المختبر - المعادي",
  "reminderBefore": "قبل الموعد بيوم",
  "notes": "صيام 8 ساعات"
}
```

**Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Scheduled medical test created successfully",
  "data": {
    "test": {
      "id": "c9a8b7d6-1234-4567-89ab-cdef01234567",
      "type": "scheduledTest",
      "testName": "تحليل Anti-dsDNA",
      "doctorName": null,
      "date": "2026-12-20",
      "time": { "hour": 9, "minute": 30 },
      "recurrence": "كل 3 شهور",
      "location": "معمل المختبر - المعادي",
      "reminderBefore": "قبل الموعد بيوم",
      "notes": "صيام 8 ساعات",
      "isCompleted": false,
      "createdAt": "2026-12-08T14:20:00.000Z",
      "files": [],
      "hasResults": false,
      "isDueOrPast": false,
      "isDueAndPending": false,
      "statusLabel": "قادم"
    }
  }
}
```

---

### 4.5 Update Medical Test (`PATCH /api/v1/medical-tests/:id`)
- **Roles:** `PATIENT` (owner only)
- **Content-Type:** `application/json`
- **Updatable Fields (at least one required):** `testName`, `doctorName`, `location`, `recurrence`, `reminderBefore`, `notes`

**Request Body:**
```json
{
  "location": "معمل البرج - الدقي",
  "notes": "تم تأكيد الموعد مع المعمل"
}
```

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Medical test updated successfully",
  "data": {
    "test": { "...": "Updated MedicalTest object" }
  }
}
```

---

### 4.6 Reschedule Scheduled Test (`PATCH /api/v1/medical-tests/:id/reschedule`)
- **Roles:** `PATIENT` (owner only)
- **Allowed Type:** `scheduledTest` only (returns `400` for `oldTest`)
- **Behavior:** Updates `date`, `time`, optional `reminderBefore`, and resets `isCompleted = false`.

**Request Body:**
```json
{
  "date": "2026-12-28",
  "time": { "hour": 10, "minute": 0 },
  "reminderBefore": "قبل الموعد بساعة"
}
```

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Medical test rescheduled successfully",
  "data": {
    "test": { "...": "Rescheduled MedicalTest object with isCompleted: false" }
  }
}
```

---

### 4.7 Complete Scheduled Test (`PATCH /api/v1/medical-tests/:id/complete`)
- **Roles:** `PATIENT` (owner only)
- **Allowed Type:** `scheduledTest` only (returns `400` for `oldTest`)
- **Behavior:** Sets `isCompleted = true`.

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Medical test marked as completed",
  "data": {
    "test": { "...": "MedicalTest object with isCompleted: true" }
  }
}
```

---

### 4.8 Upload Result Files (`POST /api/v1/medical-tests/:id/files`)
- **Roles:** `PATIENT` (owner only)
- **Content-Type:** `multipart/form-data`
- **Form Field:** `files` (1 to 5 files required; `pdf, jpg, jpeg, png, webp`; max `5MB` each)
- **Behavior:** Appends uploaded files to the test. If the test is of type `scheduledTest`, automatically sets `isCompleted = true`.

**Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Files uploaded successfully",
  "data": {
    "test": { "...": "Updated MedicalTest object with new files and hasResults: true" }
  }
}
```

---

### 4.9 Delete Single File (`DELETE /api/v1/medical-tests/:id/files/:fileId`)
- **Roles:** `PATIENT` (owner only)
- **Behavior:** Permanently deletes the file record from PostgreSQL and removes the underlying file from Cloudinary or local disk.

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Medical test file deleted successfully",
  "data": {
    "id": "f1a2b3c4-1111-4222-8333-444455556666",
    "medicalTestId": "b1c2d3e4-1234-4567-89ab-cdef01234567"
  }
}
```

---

### 4.10 Delete Medical Test (`DELETE /api/v1/medical-tests/:id`)
- **Roles:** `PATIENT` (owner only)
- **Behavior:** Deletes the medical test, cascades deletion of its `MedicalTestFile` records, and deletes all attached files from Cloudinary or local disk.

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Medical test deleted successfully",
  "data": {
    "id": "b1c2d3e4-1234-4567-89ab-cdef01234567",
    "deletedFilesCount": 2
  }
}
```

---

### 4.11 Caregiver / Doctor View of Patient's Medical Tests (`GET /api/v1/medical-tests/patient/:patientId`)
- **Roles:** `FAMILY` (must have `familyProfile.linkedPatientId === patientId`, otherwise `403`) or `DOCTOR`
- **Query Params (optional):** `type=oldTest|scheduledTest`

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Patient medical tests retrieved successfully",
  "data": {
    "patient": {
      "id": "a1b2c3d4-0000-4111-8222-333344445555",
      "name": "مريم أحمد",
      "lupusType": "SLE"
    },
    "tests": [ ],
    "upcomingReminders": [ ]
  }
}
```

---

## 5. Error Cases Reference

| Status | Scenario | Example `message` |
| --- | --- | --- |
| `400` | Zod validation failure (missing fields, invalid enum, future date on `oldTest`, invalid UUID) | `"Validation failed"` (with `errors[]`) |
| `400` | Unsupported file extension or mismatched MIME type | `"Invalid file \"report.exe\". Allowed types are: pdf, jpg, jpeg, png, webp (matching MIME type required)"` |
| `400` | File larger than 5MB | `"File size exceeds the maximum allowed limit of 5MB per file"` |
| `400` | More than 5 files in one request | `"You can upload at most 5 files per request"` |
| `400` | Calling `POST /:id/files` with no files | `"At least one file is required in the \"files\" field"` |
| `400` | Calling `reschedule` or `complete` on an `oldTest` | `"Only scheduled tests can be rescheduled"` / `"Only scheduled tests can be marked as completed"` |
| `401` | Missing, expired, or invalid JWT | `"Access token is missing or malformed"` / `"Access token has expired"` |
| `403` | Wrong user role | `"Access denied for role: DOCTOR"` |
| `403` | Patient trying to access another patient's test | `"You do not have permission to access this medical test"` |
| `403` | `FAMILY` requesting a patient not linked to them | `"You are only authorized to view medical tests for your linked patient"` |
| `404` | Test, file, or patient not found | `"Medical test not found"` / `"Medical test file not found"` / `"Patient not found"` |
