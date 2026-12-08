# Lupus Care Backend — Phase 2: Medications API Contract (Flutter Integration Guide)

> **Source of Truth:** This document reflects the exact implemented Prisma models, Zod validation schemas, scheduling/adherence algorithms, and REST endpoints for **Phase 2 — Medications** (`/api/v1/medications`), matching Flutter's `MedicationModel`, `MedicationDosePhase`, and `DoseLogEntry`.

---

## 1. Overview & Conventions

- **Base URL (Local):** `http://localhost:5000/api/v1/medications` *(Android Emulator: `http://10.0.2.2:5000/api/v1/medications`)*
- **Swagger UI:** `http://localhost:5000/api-docs` (Tag: `Medications`)
- **Authentication:** All endpoints require `Authorization: Bearer <accessToken>` and role-based authorization (`PATIENT`, `DOCTOR`, or `FAMILY`).
- **Date Formats:**
  - Calendar dates: `"YYYY-MM-DD"` (e.g., `"2026-12-08"`)
  - Month parameter: `"YYYY-MM"` (e.g., `"2026-12"`)
  - Timestamps (`takenAt`, `createdAt`, `updatedAt`): ISO 8601 UTC string (e.g., `"2026-12-08T07:05:12.345Z"`)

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
      "path": "body.phases.0.endDate",
      "message": "endDate must be greater than or equal to startDate"
    }
  ]
}
```

---

## 2. Enums, Allowed Values & Validation Rules

### `MedicationFrequency` (Prisma Enum)
| Value | Meaning | Scheduling Rule |
| --- | --- | --- |
| `daily` | يومياً | Every day between `startDate` and `endDate` (or ongoing if `endDate = null`) |
| `everyOtherDay` | يوم بعد يوم | Days where `(date - startDate) % 2 === 0` |
| `weekly` | أسبوعياً | Same day of week as `startDate` |
| `asNeeded` | عند اللزوم | Every day between `startDate` and `endDate` (or ongoing if `endDate = null`) |

### `quantityUnit` (Zod Enum, default `"قرص"`)
`["قرص", "كبسولة", "مل", "حقنة"]`

### `mealTiming` (Zod Enum, default `"قبل الفطار"`)
`["قبل الفطار", "بعد الفطار", "قبل الغداء", "بعد الغداء", "قبل العشاء", "بعد العشاء", "قبل النوم", "في أي وقت"]`

### Reminder Options (Zod Validation)
- `reminderBeforeMinutes`: `[10, 15, 30, 60]` (default `15`)
- `repeatReminderEveryMinutes`: `[15, 30, 60]` (default `15`)

### Phase Validation Rules
- `phases` must contain **at least 1 phase**.
- Each phase's `doseTimes` must contain **at least 1** `{ "hour": 0..23, "minute": 0..59 }` entry.
- If `endDate` is provided (not `null`), `endDate >= startDate`.
- Phases are automatically sorted by `startDate` ascending and persisted with `orderIndex = 0, 1, 2, ...`.

---

## 3. Shared Status & Adherence Calculation Rules

### Dose `status`
1. Present in `DoseLog` → `"taken"`
2. `date < today` → `"missed"`
3. `date === today` and scheduled `hour:minute` has passed → `"overdue"`
4. Otherwise → `"upcoming"`

### Calendar `daySummaryStatus`
1. No scheduled doses on that day → `"none"`
2. All scheduled doses are `"taken"` → `"allTaken"`
3. Some (but not all) doses are `"taken"` → `"partial"`
4. Any dose is `"overdue"` → `"overdue"`
5. Any dose is `"missed"` → `"missed"`
6. Otherwise → `"upcoming"`

### Adherence Calculation
- **Week Range (`range=week`):** Saturday (`from`) through Friday (`to`).
- **Month Range (`range=month`):** 1st day (`from`) through last day (`to`) of the month.
- `totalDueSoFar = takenCount + missedCount + overdueCount` *(future `upcoming` doses are excluded)*.
- `adherencePercentage = totalDueSoFar > 0 ? Math.round((takenCount / totalDueSoFar) * 100) : 0`.

### Computed Medication Fields
Every returned `medication` object includes:
- `isTapered` (`boolean`): `phases.length > 1`
- `startDate` (`"YYYY-MM-DD" | null`): earliest phase `startDate`
- `endDate` (`"YYYY-MM-DD" | null`): `null` if any phase is ongoing (`endDate === null`), otherwise latest phase `endDate`
- `isCompleted` (`boolean`): `endDate !== null && endDate < today`
- `currentOrLatestPhase` (`MedicationPhase | null`): active phase for today, or upcoming first phase, or latest started phase

---

## 4. Endpoints Reference

### 4.1 Add Medication (`POST /api/v1/medications`)
- **Roles:** `PATIENT`

**Request Body:**
```json
{
  "name": "كورتيزون (بريدنيزون)",
  "scientificName": "Prednisolone",
  "reminderBeforeMinutes": 15,
  "repeatReminderEveryMinutes": 15,
  "notes": "يؤخذ بعد الأكل لتجنب آلام المعدة",
  "phases": [
    {
      "startDate": "2026-12-01",
      "endDate": "2026-12-14",
      "dosage": "20 ملغ",
      "quantityCount": 2,
      "quantityUnit": "قرص",
      "frequency": "daily",
      "doseTimes": [{ "hour": 9, "minute": 0 }],
      "mealTiming": "بعد الفطار"
    },
    {
      "startDate": "2026-12-15",
      "endDate": "2026-12-28",
      "dosage": "10 ملغ",
      "quantityCount": 1,
      "quantityUnit": "قرص",
      "frequency": "daily",
      "doseTimes": [{ "hour": 9, "minute": 0 }],
      "mealTiming": "بعد الفطار"
    }
  ]
}
```

**Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Medication created successfully",
  "data": {
    "medication": {
      "id": "b7c2d6e4-3f18-4b78-9d21-6c8f3c12a001",
      "patientId": "a1b2c3d4-...",
      "prescribedByDoctorId": null,
      "name": "كورتيزون (بريدنيزون)",
      "scientificName": "Prednisolone",
      "reminderBeforeMinutes": 15,
      "repeatReminderEveryMinutes": 15,
      "notes": "يؤخذ بعد الأكل لتجنب آلام المعدة",
      "createdAt": "2026-12-08T12:00:00.000Z",
      "updatedAt": "2026-12-08T12:00:00.000Z",
      "phases": [
        {
          "id": "p1-uuid",
          "medicationId": "b7c2d6e4-3f18-4b78-9d21-6c8f3c12a001",
          "orderIndex": 0,
          "startDate": "2026-12-01",
          "endDate": "2026-12-14",
          "dosage": "20 ملغ",
          "quantityCount": 2,
          "quantityUnit": "قرص",
          "frequency": "daily",
          "doseTimes": [{ "hour": 9, "minute": 0 }],
          "mealTiming": "بعد الفطار"
        },
        {
          "id": "p2-uuid",
          "medicationId": "b7c2d6e4-3f18-4b78-9d21-6c8f3c12a001",
          "orderIndex": 1,
          "startDate": "2026-12-15",
          "endDate": "2026-12-28",
          "dosage": "10 ملغ",
          "quantityCount": 1,
          "quantityUnit": "قرص",
          "frequency": "daily",
          "doseTimes": [{ "hour": 9, "minute": 0 }],
          "mealTiming": "بعد الفطار"
        }
      ],
      "isTapered": true,
      "startDate": "2026-12-01",
      "endDate": "2026-12-28",
      "isCompleted": false,
      "currentOrLatestPhase": {
        "id": "p1-uuid",
        "medicationId": "b7c2d6e4-3f18-4b78-9d21-6c8f3c12a001",
        "orderIndex": 0,
        "startDate": "2026-12-01",
        "endDate": "2026-12-14",
        "dosage": "20 ملغ",
        "quantityCount": 2,
        "quantityUnit": "قرص",
        "frequency": "daily",
        "doseTimes": [{ "hour": 9, "minute": 0 }],
        "mealTiming": "بعد الفطار"
      }
    }
  }
}
```

---

### 4.2 List Medications & Doses for Date (`GET /api/v1/medications`)
- **Roles:** `PATIENT`
- **Query Params (all optional):**
  - `date=YYYY-MM-DD` (default: today) — determines `dosesForDate`
  - `from=YYYY-MM-DD` — optional lower bound for `doseLogs`
  - `to=YYYY-MM-DD` — optional upper bound for `doseLogs`

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Medications retrieved successfully",
  "data": {
    "medications": [ /* Medication[] with computed fields */ ],
    "doseLogs": [
      {
        "id": "log-uuid",
        "medicationId": "b7c2d6e4-3f18-4b78-9d21-6c8f3c12a001",
        "date": "2026-12-08",
        "timeIndex": 0,
        "takenAt": "2026-12-08T07:10:00.000Z"
      }
    ],
    "dosesForDate": [
      {
        "medicationId": "b7c2d6e4-3f18-4b78-9d21-6c8f3c12a001",
        "medicationName": "كورتيزون (بريدنيزون)",
        "phaseId": "p1-uuid",
        "dosage": "20 ملغ",
        "quantityCount": 2,
        "quantityUnit": "قرص",
        "mealTiming": "بعد الفطار",
        "frequency": "daily",
        "date": "2026-12-08",
        "time": { "hour": 9, "minute": 0 },
        "timeIndex": 0,
        "status": "taken",
        "takenAt": "2026-12-08T07:10:00.000Z"
      }
    ]
  }
}
```

---

### 4.3 Patient Adherence Statistics (`GET /api/v1/medications/adherence`)
- **Roles:** `PATIENT`
- **Query Params (optional):**
  - `range=week|month` (default: `week`; week runs Saturday → Friday)
  - `date=YYYY-MM-DD` (default: today)

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Medication adherence retrieved successfully",
  "data": {
    "range": "week",
    "from": "2026-12-05",
    "to": "2026-12-11",
    "takenCount": 5,
    "missedCount": 2,
    "overdueCount": 1,
    "totalDueSoFar": 8,
    "adherencePercentage": 63
  }
}
```

---

### 4.4 Medication Details Screen (`GET /api/v1/medications/:id`)
- **Roles:** `PATIENT` (owner only)
- **Query Params (optional):**
  - `month=YYYY-MM` (default: current month)
  - `date=YYYY-MM-DD` (default: today)

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Medication details retrieved successfully",
  "data": {
    "medication": {
      "id": "b7c2d6e4-3f18-4b78-9d21-6c8f3c12a001",
      "name": "كورتيزون (بريدنيزون)",
      "phases": [ /* sorted phases */ ],
      "isTapered": true,
      "startDate": "2026-12-01",
      "endDate": "2026-12-28",
      "isCompleted": false,
      "currentOrLatestPhase": { /* ... */ },
      "prescribedByDoctor": {
        "id": "doc-uuid",
        "name": "Dr. Tarek Hassan",
        "specialization": "Rheumatology & Immunology",
        "academicDegree": "MD, PhD Rheumatology"
      }
    },
    "treatmentProgress": {
      "elapsedDays": 8,
      "totalTreatmentDays": 28,
      "courseProgress": 0.29
    },
    "adherenceStats": {
      "takenCount": 6,
      "missedCount": 2,
      "overdueCount": 0,
      "totalDueSoFar": 8,
      "adherencePercentage": 75
    },
    "monthlyCalendar": [
      { "date": "2026-12-01", "status": "allTaken" },
      { "date": "2026-12-02", "status": "missed" }
    ],
    "selectedDayDoses": [
      {
        "medicationId": "b7c2d6e4-3f18-4b78-9d21-6c8f3c12a001",
        "medicationName": "كورتيزون (بريدنيزون)",
        "phaseId": "p1-uuid",
        "dosage": "20 ملغ",
        "quantityCount": 2,
        "quantityUnit": "قرص",
        "mealTiming": "بعد الفطار",
        "frequency": "daily",
        "date": "2026-12-08",
        "time": { "hour": 9, "minute": 0 },
        "timeIndex": 0,
        "status": "taken",
        "takenAt": "2026-12-08T07:10:00.000Z"
      }
    ],
    "doseLogs": [
      {
        "id": "log-uuid",
        "medicationId": "b7c2d6e4-3f18-4b78-9d21-6c8f3c12a001",
        "date": "2026-12-08",
        "timeIndex": 0,
        "takenAt": "2026-12-08T07:10:00.000Z"
      }
    ]
  }
}
```
*(Note: `prescribedByDoctor` is omitted when `prescribedByDoctorId` is `null`. For ongoing medications where `endDate === null`, `totalTreatmentDays` and `courseProgress` are `null`.)*

---

### 4.5 Update Medication (`PATCH /api/v1/medications/:id`)
- **Roles:** `PATIENT` (owner only)
- **Behavior:** Updates any provided scalar field. If `phases` is included, atomically replaces all previous phases inside a Prisma transaction.

**Request Body (partial):**
```json
{
  "reminderBeforeMinutes": 30,
  "notes": "تم تحديث الملاحظات",
  "phases": [
    {
      "startDate": "2026-12-01",
      "endDate": null,
      "dosage": "400 ملغ",
      "quantityCount": 1,
      "quantityUnit": "قرص",
      "frequency": "daily",
      "doseTimes": [{ "hour": 10, "minute": 0 }],
      "mealTiming": "بعد الفطار"
    }
  ]
}
```

**Response (`200 OK`):** `{ success: true, message: "Medication updated successfully", data: { medication: { ... } } }`

---

### 4.6 Delete Medication (`DELETE /api/v1/medications/:id`)
- **Roles:** `PATIENT` (owner only)
- **Behavior:** Deletes the medication and cascades deletion to all its `phases` and `doseLogs`.

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Medication deleted successfully",
  "data": {
    "id": "b7c2d6e4-3f18-4b78-9d21-6c8f3c12a001"
  }
}
```

---

### 4.7 Mark Dose as Taken (`POST /api/v1/medications/:id/doses/check`)
- **Roles:** `PATIENT` (owner only)
- **Behavior:** Idempotent upsert — sending the same `{ date, timeIndex }` twice succeeds without duplicate error.

**Request Body:**
```json
{
  "date": "2026-12-08",
  "timeIndex": 0
}
```

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Dose marked as taken",
  "data": {
    "doseLog": {
      "id": "log-uuid",
      "medicationId": "b7c2d6e4-3f18-4b78-9d21-6c8f3c12a001",
      "date": "2026-12-08",
      "timeIndex": 0,
      "takenAt": "2026-12-08T12:15:00.000Z"
    }
  }
}
```

---

### 4.8 Uncheck Taken Dose (`DELETE /api/v1/medications/:id/doses/check`)
- **Roles:** `PATIENT` (owner only)
- **Input:** Accepts `date` and `timeIndex` via **query parameters** (`?date=2026-12-08&timeIndex=0`) **or JSON body** (`{ "date": "2026-12-08", "timeIndex": 0 }`).

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Dose log removed successfully",
  "data": {
    "medicationId": "b7c2d6e4-3f18-4b78-9d21-6c8f3c12a001",
    "date": "2026-12-08",
    "timeIndex": 0,
    "deleted": true
  }
}
```

---

### 4.9 View Patient Medications — Family & Doctor (`GET /api/v1/medications/patient/:patientId`)
- **Roles:** `FAMILY` (must be linked to `patientId` via `familyProfile.linkedPatientId === patientId`, otherwise `403`), or `DOCTOR`.
- **Query Params (optional):** `date=YYYY-MM-DD` (default today), `range=week|month` (default `week`).

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Patient medications retrieved successfully",
  "data": {
    "patient": {
      "id": "patient-profile-uuid",
      "name": "Sara Ahmed",
      "lupusType": "SLE"
    },
    "adherence": {
      "range": "week",
      "from": "2026-12-05",
      "to": "2026-12-11",
      "takenCount": 5,
      "missedCount": 2,
      "overdueCount": 1,
      "totalDueSoFar": 8,
      "adherencePercentage": 63
    },
    "dosesForDate": [ /* DoseItem[] */ ],
    "medications": [ /* Medication[] */ ]
  }
}
```

---

### 4.10 Prescribe Medication to Patient (`POST /api/v1/medications/patient/:patientId`)
- **Roles:** `DOCTOR` only.
- **Request Body:** Identical to `POST /api/v1/medications`.
- **Behavior:** Creates the medication under `patientId` and sets `prescribedByDoctorId = doctorProfile.id`.

**Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Medication prescribed successfully",
  "data": {
    "medication": {
      "id": "med-uuid",
      "patientId": "patient-profile-uuid",
      "prescribedByDoctorId": "doctor-profile-uuid",
      "prescribedByDoctor": {
        "id": "doctor-profile-uuid",
        "name": "Dr. Tarek Hassan",
        "specialization": "Rheumatology & Immunology",
        "academicDegree": "MD, PhD Rheumatology"
      }
    }
  }
}
```

---

## 5. Error Cases

| Status | Scenario | Example `message` |
| --- | --- | --- |
| `400` | Invalid body/query/params (Zod validation) | `"Validation failed"` (includes `errors[]`) |
| `400` | Checking a dose on a non-scheduled date or invalid `timeIndex` | `"No dose is scheduled for this medication on the selected date"` / `"Invalid timeIndex ..."` |
| `401` | Missing, expired, or invalid JWT | `"Access token is missing or malformed"` / `"Access token has expired"` |
| `403` | Wrong user role | `"Access denied for role: PHARMACY"` |
| `403` | Patient accessing another patient's medication | `"You do not have permission to access this medication"` |
| `403` | Family member accessing an unlinked patient | `"You are only authorized to view medications for your linked patient"` |
| `404` | Medication, Patient, or Doctor profile not found | `"Medication not found"` / `"Patient not found"` |
