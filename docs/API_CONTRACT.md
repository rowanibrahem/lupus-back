# Lupus Care Backend — API Contract (Flutter Integration Guide)

> **Source of Truth:** This document reflects the exact implemented endpoints, Prisma models, Zod validation schemas, error middleware, and constants in the repository (Phase 1: Auth & Profiles).

---

## 1. Overview & Conventions

### Base URL & Port
- **Default Port:** `5000` (configured via `PORT` in `.env`, fallback `5000`)
- **Base URL (Local):** `http://localhost:5000`
- **API v1 Auth Base:** `http://localhost:5000/api/v1/auth`
- **Swagger UI:** `http://localhost:5000/api-docs`
- **Content-Type:** `application/json`

> **Flutter Emulator Note:** On Android Emulator use `http://10.0.2.2:5000` instead of `localhost`.

---

### Authentication Header
Protected endpoints require a JWT Access Token in the `Authorization` header:

```http
Authorization: Bearer <accessToken>
```

If the header is missing or does not start with `Bearer `, the server returns `401 Unauthorized`:
```json
{
  "success": false,
  "message": "Access token is missing or malformed"
}
```

---

### JWT & Refresh Token Lifecycle
- **Access Token (`accessToken`):** Default lifetime `15m` (`JWT_ACCESS_EXPIRES_IN`). Sent in `Authorization: Bearer <accessToken>` on every protected request.
- **Refresh Token (`refreshToken`):** Default lifetime `7d` (`JWT_REFRESH_EXPIRES_IN`). Stored securely on the client (e.g., `flutter_secure_storage`).
- **When to call `/api/v1/auth/refresh`:**
  - Whenever any protected endpoint returns `401 Unauthorized` with `"message": "Access token has expired"` (or proactively before expiry).
- **Token Rotation:**
  - `POST /api/v1/auth/refresh` validates the `refreshToken`, **revokes the old refresh token** in the database, and issues a **brand-new pair** `{ accessToken, refreshToken }`.
  - **Important:** Always overwrite both stored tokens with the new pair returned by `/refresh`. Reusing an already-rotated or logged-out refresh token returns `401` (`"Refresh token has been revoked or expired"`), in which case the Flutter app should clear local tokens and redirect the user to the Login screen.
- **Token Invalidation Events:**
  - `POST /api/v1/auth/logout` revokes the submitted refresh token.
  - `PATCH /api/v1/auth/change-password` and `POST /api/v1/auth/reset-password` revoke **all** active refresh tokens for that user.

---

### Unified Response Formats

#### Success Response
```json
{
  "success": true,
  "message": "Human-readable status message",
  "data": { }
}
```
*(When an endpoint has no payload, such as `logout`, `change-password`, or `reset-password`, `data` is `null`.)*

#### Error Response
```json
{
  "success": false,
  "message": "Error summary message",
  "errors": [
    {
      "path": "fieldName",
      "message": "Field-specific validation error"
    }
  ]
}
```
- `errors` is included on `400` Zod validation errors (`"message": "Validation failed"`).
- `stack` is included **only** when `NODE_ENV=development` and omitted in `production`.

#### Common Global Error Cases
| Status | Cause | Example `message` |
| --- | --- | --- |
| `400` | Zod validation failed | `"Validation failed"` (with `errors[]`) |
| `401` | Missing/malformed/invalid/expired access token | `"Access token is missing or malformed"`, `"Access token has expired"`, `"Invalid access token"`, `"User account is inactive or no longer exists"` |
| `403` | Role not allowed on endpoint or account deactivated | `"Access denied for role: PATIENT"` |
| `404` | Unknown route or missing record | `"Route not found: GET /api/v1/..."` |
| `409` | Unique constraint violation (`email`, etc.) | `"An account with this email already exists"` |
| `500` | Unhandled server error | `"Internal Server Error"` |

---

## 2. Enums, Constants & Validation Rules

### Prisma Enums (Literal Values)

#### `UserRole`
- `PATIENT`
- `DOCTOR`
- `PHARMACY`
- `FAMILY`
- `ORGANIZATION`

#### `Gender`
- `MALE`
- `FEMALE`

#### `LupusType`
- `SLE` — الذئبة الحمامية المجموعية
- `CUTANEOUS` — الذئبة الحمامية الجلدية
- `DRUG_INDUCED` — الذئبة الناتجة عن الأدوية
- `NEONATAL` — الذئبة الوليدية

#### `CountryCode`
`EG`, `SA`, `AE`, `QA`, `KW`, `BH`, `OM`, `JO`, `PS`, `IQ`, `SY`, `LB`, `LY`, `TN`, `DZ`, `MA`, `SD`, `YE`

---

### Allowed Cities per `CountryCode` (`src/constants/locations.js`)

| `country` | Allowed `city` values |
| --- | --- |
| `EG` | `القاهرة`, `الإسكندرية`, `الجيزة`, `المنصورة`, `أسوان`, `الأقصر`, `طنطا`, `الزقازيق` |
| `SA` | `الرياض`, `جدة`, `مكة المكرمة`, `المدينة المنورة`, `الدمام`, `الخبر`, `تبوك`, `أبها` |
| `AE` | `أبوظبي`, `دبي`, `الشارقة`, `عجمان`, `رأس الخيمة`, `الفجيرة`, `أم القيوين` |
| `QA` | `الدوحة`, `الريان`, `الوكرة`, `الخور`, `الشمال`, `الشحانية` |
| `KW` | `مدينة الكويت`, `حولي`, `الفروانية`, `الأحمدي`, `الجهراء`, `مبارك الكبير` |
| `BH` | `المنامة`, `المحرق`, `الرفاع`, `مدينة عيسى`, `مدينة حمد`, `سترة` |
| `OM` | `مسقط`, `صلالة`, `نزوى`, `صحار`, `السيب`, `مطرح` |
| `JO` | `عمّان`, `الزرقاء`, `إربد`, `العقبة`, `السلط`, `المفرق` |
| `PS` | `القدس`, `غزة`, `رام الله`, `نابلس`, `الخليل`, `جنين`, `طولكرم` |
| `IQ` | `بغداد`, `البصرة`, `الموصل`, `أربيل`, `كركوك`, `النجف`, `كربلاء` |
| `SY` | `دمشق`, `حلب`, `حمص`, `حماة`, `اللاذقية`, `دير الزور`, `درعا` |
| `LB` | `بيروت`, `طرابلس`, `صيدا`, `صور`, `زحلة`, `جونية` |
| `LY` | `طرابلس`, `بنغازي`, `مصراتة`, `الزاوية`, `البيضاء`, `سبها` |
| `TN` | `تونس`, `صفاقس`, `سوسة`, `القيروان`, `بنزرت`, `قابس` |
| `DZ` | `الجزائر`, `وهران`, `قسنطينة`, `عنابة`, `بلعباس`, `تلمسان` |
| `MA` | `الرباط`, `الدار البيضاء`, `فاس`, `مراكش`, `طنجة`, `أكادير`, `مكناس` |
| `SD` | `الخرطوم`, `أم درمان`, `بورتسودان`, `كسلا`, `الفاشر`, `الأبيض` |
| `YE` | `صنعاء`, `عدن`, `تعز`, `الحديدة`, `إب`, `ذمار`, `المكلا` |

---

### Shared Validation Rules
- **`name`:** `string`, trimmed, `2..100` chars.
- **`email`:** `string`, trimmed, valid email format, automatically lowercased.
- **`phone` / `contactNumber`:** `string`, trimmed, `6..20` chars.
- **`password` / `newPassword`:** `string`, `8..100` chars.
- **Dates (`birthDate`, `diagnosisDate`):** Parsed with `z.coerce.date()`. Send ISO-8601 strings such as `"1996-05-14"` or `"1996-05-14T00:00:00.000Z"`. Returned in JSON as ISO-8601 UTC timestamps.
- **`country` & `city`:**
  - On **Register:** If `city` is provided, `country` is **required**, and `city` must exist in `CITIES_BY_COUNTRY[country]`.
  - On **`PATCH /api/v1/auth/me`:** If `city` is provided, it must belong to the provided `country` (or the user's existing `country` in DB; if the user has no `country` set yet, returns `400`). If `country` is changed without sending `city`, any previously saved `city` that does not belong to the new `country` is automatically cleared to `null`.
- **`linkingCode`:** Auto-generated for every `PATIENT` in format `LUP-XXXXXX` (6 uppercase alphanumeric characters). Input `linkingCode` is trimmed and uppercased automatically.
- **Password Reset OTP (`code`):** 6-digit numeric string (`/^\d{6}$/`), valid for **15 minutes**.

---

## 3. Endpoints

### 3.1 Health Check

#### `GET /health`
- **Description:** Checks if the API server is running.
- **Access:** Public
- **Path / Query Params:** None
- **Request Body:** None

**Success Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Lupus Care API is healthy",
  "data": {
    "uptime": 12.345,
    "environment": "development",
    "timestamp": "2026-12-07T12:00:00.000Z"
  }
}
```

---

### 3.2 Register Patient

#### `POST /api/v1/auth/register/patient`
- **Description:** Registers a new `PATIENT` user and creates their `PatientProfile` with an auto-generated unique `linkingCode`.
- **Access:** Public
- **Path / Query Params:** None

**Request Body:**
| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `name` | `string` | **Yes** | `2..100` chars |
| `email` | `string` | **Yes** | Valid email (unique) |
| `phone` | `string` | **Yes** | `6..20` chars |
| `password` | `string` | **Yes** | `8..100` chars |
| `country` | `CountryCode` | No | Required if `city` is sent |
| `city` | `string` | No | Must match `CITIES_BY_COUNTRY[country]` |
| `birthDate` | `string (ISO date)` | No | e.g. `"1996-05-14"` |
| `gender` | `Gender` | No | `"MALE"` or `"FEMALE"` |
| `diagnosisDate` | `string (ISO date)` | No | e.g. `"2022-03-10"` |
| `lupusType` | `LupusType` | No | `"SLE"`, `"CUTANEOUS"`, `"DRUG_INDUCED"`, `"NEONATAL"` |
| `symptoms` | `string` | No | Max `1000` chars |
| `otherDiseases` | `string` | No | Max `1000` chars |
| `drugAllergies` | `string` | No | Max `1000` chars |
| `specialNeeds` | `string` | No | Max `1000` chars |

```json
{
  "name": "Sara Ahmed",
  "email": "sara.patient@example.com",
  "phone": "+201001234567",
  "password": "StrongPass123!",
  "country": "EG",
  "city": "القاهرة",
  "birthDate": "1996-05-14",
  "gender": "FEMALE",
  "diagnosisDate": "2022-03-10",
  "lupusType": "SLE",
  "symptoms": "Joint pain and fatigue",
  "otherDiseases": "None",
  "drugAllergies": "Penicillin",
  "specialNeeds": "Avoid direct sun exposure"
}
```

**Success Response (`201 Created`):**
```json
{
  "success": true,
  "message": "PATIENT registered successfully",
  "data": {
    "user": {
      "id": "uuid",
      "name": "Sara Ahmed",
      "email": "sara.patient@example.com",
      "phone": "+201001234567",
      "role": "PATIENT",
      "country": "EG",
      "city": "القاهرة",
      "profile": {
        "id": "uuid",
        "userId": "uuid",
        "birthDate": "1996-05-14T00:00:00.000Z",
        "gender": "FEMALE",
        "diagnosisDate": "2022-03-10T00:00:00.000Z",
        "lupusType": "SLE",
        "symptoms": "Joint pain and fatigue",
        "otherDiseases": "None",
        "drugAllergies": "Penicillin",
        "specialNeeds": "Avoid direct sun exposure",
        "linkingCode": "LUP-9F4K2M",
        "familyMembers": [],
        "createdAt": "2026-12-07T12:00:00.000Z",
        "updatedAt": "2026-12-07T12:00:00.000Z"
      }
    },
    "tokens": {
      "accessToken": "jwt_access_token",
      "refreshToken": "jwt_refresh_token"
    }
  }
}
```

**Error Cases:**
- `400 Bad Request` — Zod validation error (invalid email, short password, invalid enum, `city` without `country`, or `city` not in `CITIES_BY_COUNTRY[country]`):
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "path": "city",
      "message": "City \"الرياض\" is not valid for country \"EG\". Allowed cities: القاهرة, الإسكندرية, الجيزة, المنصورة, أسوان, الأقصر, طنطا, الزقازيق"
    }
  ]
}
```
- `409 Conflict` — Duplicate email:
```json
{
  "success": false,
  "message": "An account with this email already exists"
}
```

---

### 3.3 Register Doctor

#### `POST /api/v1/auth/register/doctor`
- **Description:** Registers a new `DOCTOR` user and creates their `DoctorProfile`. If `clinicPrice` is omitted and `fees` is provided, `clinicPrice` defaults to `fees`.
- **Access:** Public
- **Path / Query Params:** None

**Request Body:**
| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `name` | `string` | **Yes** | `2..100` chars |
| `email` | `string` | **Yes** | Valid email (unique) |
| `phone` | `string` | **Yes** | `6..20` chars |
| `password` | `string` | **Yes** | `8..100` chars |
| `country` | `CountryCode` | No | Required if `city` is sent |
| `city` | `string` | No | Must match `CITIES_BY_COUNTRY[country]` |
| `birthDate` | `string (ISO date)` | No | |
| `specialization` | `string` | **Yes** | Min `2` chars |
| `academicDegree` | `string` | **Yes** | Min `2` chars |
| `experienceYears` | `string \| int` | No | Coerced to `string` (if `int`, `0..80`) |
| `availability` | `string` | No | Max `255` chars |
| `consultationType` | `string` | No | Max `100` chars |
| `workPlace` | `string` | No | Max `255` chars |
| `workingHours` | `string` | No | Max `255` chars |
| `fees` | `int` | No | `>= 0` |
| `bio` | `string` | No | Max `2000` chars |
| `clinicPrice` | `int` | No | `>= 0`, defaults to `fees` |
| `onlineVideoPrice` | `int` | No | `>= 0` |
| `onlineChatPrice` | `int` | No | `>= 0` |
| `offersFreeConsultation` | `boolean` | No | Default `false` |
| `weeklyFreeLimit` | `int` | No | `>= 0`, default `0` |

```json
{
  "name": "Dr. Tarek Hassan",
  "email": "dr.tarek@example.com",
  "phone": "+201009876543",
  "password": "StrongPass123!",
  "country": "EG",
  "city": "الجيزة",
  "birthDate": "1982-09-20",
  "specialization": "Rheumatology & Immunology",
  "academicDegree": "MD, PhD Rheumatology",
  "experienceYears": "12",
  "availability": "Saturday, Monday, Wednesday",
  "consultationType": "Clinic & Online",
  "workPlace": "Cairo University Hospital",
  "workingHours": "16:00 - 21:00",
  "fees": 450,
  "bio": "Specialized in Systemic Lupus Erythematosus (SLE)",
  "clinicPrice": 450,
  "onlineVideoPrice": 350,
  "onlineChatPrice": 200,
  "offersFreeConsultation": true,
  "weeklyFreeLimit": 3
}
```

**Success Response (`201 Created`):**
```json
{
  "success": true,
  "message": "DOCTOR registered successfully",
  "data": {
    "user": {
      "id": "uuid",
      "name": "Dr. Tarek Hassan",
      "email": "dr.tarek@example.com",
      "phone": "+201009876543",
      "role": "DOCTOR",
      "country": "EG",
      "city": "الجيزة",
      "profile": {
        "id": "uuid",
        "userId": "uuid",
        "birthDate": "1982-09-20T00:00:00.000Z",
        "specialization": "Rheumatology & Immunology",
        "academicDegree": "MD, PhD Rheumatology",
        "experienceYears": "12",
        "availability": "Saturday, Monday, Wednesday",
        "consultationType": "Clinic & Online",
        "workPlace": "Cairo University Hospital",
        "workingHours": "16:00 - 21:00",
        "fees": 450,
        "bio": "Specialized in Systemic Lupus Erythematosus (SLE)",
        "clinicPrice": 450,
        "onlineVideoPrice": 350,
        "onlineChatPrice": 200,
        "offersFreeConsultation": true,
        "weeklyFreeLimit": 3,
        "weeklyFreeUsed": 0,
        "createdAt": "2026-12-07T12:00:00.000Z",
        "updatedAt": "2026-12-07T12:00:00.000Z"
      }
    },
    "tokens": {
      "accessToken": "jwt_access_token",
      "refreshToken": "jwt_refresh_token"
    }
  }
}
```

**Error Cases:**
- `400 Bad Request` — `"Validation failed"` (missing required fields, negative prices, invalid `country`/`city`).
- `409 Conflict` — `"An account with this email already exists"`.

---

### 3.4 Register Pharmacy

#### `POST /api/v1/auth/register/pharmacy`
- **Description:** Registers a new `PHARMACY` user and creates their `PharmacyProfile`.
- **Access:** Public
- **Path / Query Params:** None

**Request Body:**
| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `name` | `string` | **Yes** | Account owner name (`2..100` chars) |
| `email` | `string` | **Yes** | Valid email (unique) |
| `phone` | `string` | **Yes** | Account phone (`6..20` chars) |
| `password` | `string` | **Yes** | `8..100` chars |
| `country` | `CountryCode` | No | Required if `city` is sent |
| `city` | `string` | No | Must match `CITIES_BY_COUNTRY[country]` |
| `pharmacyName` | `string` | **Yes** | Min `2` chars |
| `contactNumber` | `string` | **Yes** | Customer contact phone (`6..20` chars) |
| `address` | `string` | **Yes** | Min `3` chars |
| `workingHours` | `string` | No | Max `255` chars |
| `hasDelivery` | `boolean` | No | Default `true` |
| `deliveryFee` | `number (float)` | No | `>= 0`, default `0` |

```json
{
  "name": "Mohamed Ali",
  "email": "alshifa.pharmacy@example.com",
  "phone": "+201112223334",
  "password": "StrongPass123!",
  "country": "EG",
  "city": "الجيزة",
  "pharmacyName": "Al-Shifa Care Pharmacy",
  "contactNumber": "+20233344455",
  "address": "15 El-Tahrir St, Dokki, Giza",
  "workingHours": "09:00 - 23:00",
  "hasDelivery": true,
  "deliveryFee": 25
}
```

**Success Response (`201 Created`):**
```json
{
  "success": true,
  "message": "PHARMACY registered successfully",
  "data": {
    "user": {
      "id": "uuid",
      "name": "Mohamed Ali",
      "email": "alshifa.pharmacy@example.com",
      "phone": "+201112223334",
      "role": "PHARMACY",
      "country": "EG",
      "city": "الجيزة",
      "profile": {
        "id": "uuid",
        "userId": "uuid",
        "pharmacyName": "Al-Shifa Care Pharmacy",
        "contactNumber": "+20233344455",
        "address": "15 El-Tahrir St, Dokki, Giza",
        "workingHours": "09:00 - 23:00",
        "hasDelivery": true,
        "deliveryFee": 25,
        "createdAt": "2026-12-07T12:00:00.000Z",
        "updatedAt": "2026-12-07T12:00:00.000Z"
      }
    },
    "tokens": {
      "accessToken": "jwt_access_token",
      "refreshToken": "jwt_refresh_token"
    }
  }
}
```

**Error Cases:**
- `400 Bad Request` — `"Validation failed"`.
- `409 Conflict` — `"An account with this email already exists"`.

---

### 3.5 Register Family

#### `POST /api/v1/auth/register/family`
- **Description:** Registers a new `FAMILY` user and creates their `FamilyProfile`. Optionally links immediately to a patient if `linkingCode` is provided; otherwise linking can be done later via `POST /api/v1/auth/family/link`.
- **Access:** Public
- **Path / Query Params:** None

**Request Body:**
| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `name` | `string` | **Yes** | `2..100` chars |
| `email` | `string` | **Yes** | Valid email (unique) |
| `phone` | `string` | **Yes** | `6..20` chars |
| `password` | `string` | **Yes** | `8..100` chars |
| `country` | `CountryCode` | No | Required if `city` is sent |
| `city` | `string` | No | Must match `CITIES_BY_COUNTRY[country]` |
| `kinship` | `string` | **Yes** | Relationship to patient, min `2` chars |
| `age` | `int` | No | `1..130` |
| `linkingCode` | `string` | No | Min `4` chars, uppercased |
| `notifyMissedDose` | `boolean` | No | Default `true` |
| `notifyUpcomingTest` | `boolean` | No | Default `true` |

```json
{
  "name": "Mona Ahmed",
  "email": "mona.family@example.com",
  "phone": "+201223334445",
  "password": "StrongPass123!",
  "country": "EG",
  "city": "القاهرة",
  "kinship": "Sister",
  "age": 32,
  "linkingCode": "LUP-9F4K2M",
  "notifyMissedDose": true,
  "notifyUpcomingTest": true
}
```

**Success Response (`201 Created`):**
```json
{
  "success": true,
  "message": "FAMILY registered successfully",
  "data": {
    "user": {
      "id": "uuid",
      "name": "Mona Ahmed",
      "email": "mona.family@example.com",
      "phone": "+201223334445",
      "role": "FAMILY",
      "country": "EG",
      "city": "القاهرة",
      "profile": {
        "id": "uuid",
        "userId": "uuid",
        "kinship": "Sister",
        "age": 32,
        "linkedPatientId": "patient_profile_uuid",
        "linkedAt": "2026-12-07T12:00:00.000Z",
        "notifyMissedDose": true,
        "notifyUpcomingTest": true,
        "createdAt": "2026-12-07T12:00:00.000Z",
        "updatedAt": "2026-12-07T12:00:00.000Z",
        "linkedPatient": {
          "id": "patient_profile_uuid",
          "name": "Sara Ahmed",
          "lupusType": "SLE",
          "linkingCode": "LUP-9F4K2M"
        }
      }
    },
    "tokens": {
      "accessToken": "jwt_access_token",
      "refreshToken": "jwt_refresh_token"
    }
  }
}
```
*(If `linkingCode` was omitted, `linkedPatientId`, `linkedAt`, and `linkedPatient` are `null`.)*

**Error Cases:**
- `400 Bad Request` — `"Validation failed"`.
- `404 Not Found` — Invalid `linkingCode`:
```json
{
  "success": false,
  "message": "No patient found with the provided linking code"
}
```
- `409 Conflict` — `"An account with this email already exists"`.

---

### 3.6 Register Organization

#### `POST /api/v1/auth/register/organization`
- **Description:** Registers a new `ORGANIZATION` user and creates their `OrganizationProfile`.
- **Access:** Public
- **Path / Query Params:** None

**Request Body:**
| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `name` | `string` | **Yes** | Representative name (`2..100` chars) |
| `email` | `string` | **Yes** | Valid email (unique) |
| `phone` | `string` | **Yes** | Account phone (`6..20` chars) |
| `password` | `string` | **Yes** | `8..100` chars |
| `country` | `CountryCode` | No | Required if `city` is sent |
| `city` | `string` | No | Must match `CITIES_BY_COUNTRY[country]` |
| `organizationName` | `string` | **Yes** | Min `2` chars |
| `address` | `string` | **Yes** | Min `3` chars |
| `contactNumber` | `string` | **Yes** | `6..20` chars |
| `fieldOfWork` | `string` | **Yes** | Min `2` chars |
| `websiteOrFacebookLink` | `string` | No | Max `500` chars |
| `description` | `string` | No | Max `2000` chars |

```json
{
  "name": "Nadia Mahmoud",
  "email": "hope.lupus@example.org",
  "phone": "+201556667778",
  "password": "StrongPass123!",
  "country": "EG",
  "city": "القاهرة",
  "organizationName": "Lupus Hope Foundation Egypt",
  "address": "22 Street 9, Maadi, Cairo",
  "contactNumber": "+20227778889",
  "fieldOfWork": "Lupus Patient Support & Medication Aid",
  "websiteOrFacebookLink": "https://facebook.com/lupushopeegypt",
  "description": "Supporting lupus patients with awareness, medication assistance, and community care."
}
```

**Success Response (`201 Created`):**
```json
{
  "success": true,
  "message": "ORGANIZATION registered successfully",
  "data": {
    "user": {
      "id": "uuid",
      "name": "Nadia Mahmoud",
      "email": "hope.lupus@example.org",
      "phone": "+201556667778",
      "role": "ORGANIZATION",
      "country": "EG",
      "city": "القاهرة",
      "profile": {
        "id": "uuid",
        "userId": "uuid",
        "organizationName": "Lupus Hope Foundation Egypt",
        "address": "22 Street 9, Maadi, Cairo",
        "contactNumber": "+20227778889",
        "fieldOfWork": "Lupus Patient Support & Medication Aid",
        "websiteOrFacebookLink": "https://facebook.com/lupushopeegypt",
        "description": "Supporting lupus patients with awareness, medication assistance, and community care.",
        "createdAt": "2026-12-07T12:00:00.000Z",
        "updatedAt": "2026-12-07T12:00:00.000Z"
      }
    },
    "tokens": {
      "accessToken": "jwt_access_token",
      "refreshToken": "jwt_refresh_token"
    }
  }
}
```

**Error Cases:**
- `400 Bad Request` — `"Validation failed"`.
- `409 Conflict` — `"An account with this email already exists"`.

---

### 3.7 Login

#### `POST /api/v1/auth/login`
- **Description:** Authenticates any user by email and password and returns their `user` object (with role `profile`) and `{ accessToken, refreshToken }`.
- **Access:** Public
- **Path / Query Params:** None

**Request Body:**
| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `email` | `string` | **Yes** | Valid email |
| `password` | `string` | **Yes** | Non-empty string |

```json
{
  "email": "sara.patient@example.com",
  "password": "StrongPass123!"
}
```

**Success Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Logged in successfully",
  "data": {
    "user": {
      "id": "uuid",
      "name": "Sara Ahmed",
      "email": "sara.patient@example.com",
      "phone": "+201001234567",
      "role": "PATIENT",
      "country": "EG",
      "city": "القاهرة",
      "profile": { }
    },
    "tokens": {
      "accessToken": "jwt_access_token",
      "refreshToken": "jwt_refresh_token"
    }
  }
}
```

**Error Cases:**
- `400 Bad Request` — `"Validation failed"`.
- `401 Unauthorized` — Wrong email or password:
```json
{
  "success": false,
  "message": "Invalid email or password"
}
```
- `403 Forbidden` — Account deactivated (`isActive: false`):
```json
{
  "success": false,
  "message": "Your account has been deactivated. Please contact support."
}
```

---

### 3.8 Refresh Tokens

#### `POST /api/v1/auth/refresh`
- **Description:** Validates the refresh token, revokes it, and issues a new `{ accessToken, refreshToken }` pair.
- **Access:** Public
- **Path / Query Params:** None

**Request Body:**
| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `refreshToken` | `string` | **Yes** | Non-empty JWT refresh token |

```json
{
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Success Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Tokens refreshed successfully",
  "data": {
    "tokens": {
      "accessToken": "new_jwt_access_token",
      "refreshToken": "new_jwt_refresh_token"
    }
  }
}
```

**Error Cases:**
- `400 Bad Request` — `"Validation failed"`.
- `401 Unauthorized`:
  - `"Invalid or expired refresh token"`
  - `"Refresh token has been revoked or expired"`
  - `"User account is inactive or invalid"`

---

### 3.9 Logout

#### `POST /api/v1/auth/logout`
- **Description:** Revokes the given refresh token in the database.
- **Access:** Public
- **Path / Query Params:** None

**Request Body:**
| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `refreshToken` | `string` | **Yes** | Non-empty string |

```json
{
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Success Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Logged out successfully",
  "data": null
}
```

**Error Cases:**
- `400 Bad Request` — `"Validation failed"` (when `refreshToken` is missing/empty).

---

### 3.10 Forgot Password

#### `POST /api/v1/auth/forgot-password`
- **Description:** Generates a 6-digit OTP valid for 15 minutes and stores its SHA-256 hash in `PasswordResetToken` (invalidating any previous unused OTPs for that user). In `development` mode, `resetCode` is returned in `data` for testing until SMTP is connected; in `production`, `data` is `null`. Always returns `200` even if the email is not registered (prevents email enumeration).
- **Access:** Public
- **Path / Query Params:** None

**Request Body:**
| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `email` | `string` | **Yes** | Valid email |

```json
{
  "email": "sara.patient@example.com"
}
```

**Success Response (`200 OK` — Development Mode):**
```json
{
  "success": true,
  "message": "If an account with that email exists, a password reset code has been sent.",
  "data": {
    "resetCode": "482910",
    "expiresInMinutes": 15
  }
}
```
*(In `production` or when email does not exist/is inactive, `"data": null`.)*

**Error Cases:**
- `400 Bad Request` — `"Validation failed"` (invalid email format).

---

### 3.11 Reset Password

#### `POST /api/v1/auth/reset-password`
- **Description:** Verifies the 6-digit OTP for the email, updates the password, marks the reset token as `used`, and revokes all active refresh tokens for the user.
- **Access:** Public
- **Path / Query Params:** None

**Request Body:**
| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `email` | `string` | **Yes** | Valid email |
| `code` | `string` | **Yes** | Exactly 6 digits (`/^\d{6}$/`) |
| `newPassword` | `string` | **Yes** | `8..100` chars |

```json
{
  "email": "sara.patient@example.com",
  "code": "482910",
  "newPassword": "NewStrongPass123!"
}
```

**Success Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Password has been reset successfully. You can now sign in with your new password.",
  "data": null
}
```

**Error Cases:**
- `400 Bad Request` — `"Validation failed"` (invalid email, non-6-digit code, short password).
- `400 Bad Request` — Wrong, used, or expired code:
```json
{
  "success": false,
  "message": "Invalid or expired password reset code"
}
```

---

### 3.12 Get Current User Profile

#### `GET /api/v1/auth/me`
- **Description:** Returns the authenticated user's details and role-specific `profile`. When `role === "FAMILY"`, `profile.linkedPatient` contains `{ id, name, lupusType, linkingCode }` (or `null` if not linked yet).
- **Access:** Authenticated (All roles)
- **Path / Query Params:** None
- **Request Body:** None

**Success Response (`200 OK`):**
```json
{
  "success": true,
  "message": "User profile retrieved successfully",
  "data": {
    "user": {
      "id": "uuid",
      "name": "Mona Ahmed",
      "email": "mona.family@example.com",
      "phone": "+201223334445",
      "role": "FAMILY",
      "country": "EG",
      "city": "القاهرة",
      "profile": {
        "id": "uuid",
        "userId": "uuid",
        "kinship": "Sister",
        "age": 32,
        "linkedPatientId": "patient_profile_uuid",
        "linkedAt": "2026-12-07T12:00:00.000Z",
        "notifyMissedDose": true,
        "notifyUpcomingTest": true,
        "createdAt": "2026-12-07T12:00:00.000Z",
        "updatedAt": "2026-12-07T12:00:00.000Z",
        "linkedPatient": {
          "id": "patient_profile_uuid",
          "name": "Sara Ahmed",
          "lupusType": "SLE",
          "linkingCode": "LUP-9F4K2M"
        }
      }
    }
  }
}
```

**Error Cases:**
- `401 Unauthorized` — Missing, invalid, or expired access token.
- `404 Not Found` — `"User account not found"`.

---

### 3.13 Update Current User Profile

#### `PATCH /api/v1/auth/me`
- **Description:** Updates the authenticated user's basic fields (`name`, `phone`, `country`, `city`) and/or role-specific profile fields. Profile fields may be passed inside `profile: { ... }` or at the top level; only fields belonging to `req.user.role` are applied.
- **Access:** Authenticated (All roles)
- **Path / Query Params:** None

**Allowed `User` Fields (all optional):** `name`, `phone`, `country`, `city`

**Allowed `profile` Fields by Role (all optional):**
- **`PATIENT`:** `birthDate`, `gender`, `diagnosisDate`, `lupusType`, `symptoms`, `otherDiseases`, `drugAllergies`, `specialNeeds` *(note: `linkingCode` cannot be modified)*
- **`DOCTOR`:** `birthDate`, `specialization`, `academicDegree`, `experienceYears`, `availability`, `consultationType`, `workPlace`, `workingHours`, `fees`, `bio`, `clinicPrice`, `onlineVideoPrice`, `onlineChatPrice`, `offersFreeConsultation`, `weeklyFreeLimit` *(note: `weeklyFreeUsed` cannot be modified)*
- **`PHARMACY`:** `pharmacyName`, `contactNumber`, `address`, `workingHours`, `hasDelivery`, `deliveryFee`
- **`FAMILY`:** `kinship`, `age`, `notifyMissedDose`, `notifyUpcomingTest` *(note: `linkedPatientId` is updated via `/family/link`)*
- **`ORGANIZATION`:** `organizationName`, `address`, `contactNumber`, `fieldOfWork`, `websiteOrFacebookLink`, `description`

**Request Body Example:**
```json
{
  "name": "Sara Ahmed",
  "country": "EG",
  "city": "الإسكندرية",
  "profile": {
    "symptoms": "Mild fatigue only",
    "lupusType": "SLE"
  }
}
```

**Success Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Profile updated successfully",
  "data": {
    "user": {
      "id": "uuid",
      "name": "Sara Ahmed",
      "email": "sara.patient@example.com",
      "phone": "+201001234567",
      "role": "PATIENT",
      "country": "EG",
      "city": "الإسكندرية",
      "profile": { }
    }
  }
}
```

**Error Cases:**
- `400 Bad Request`:
  - `"Validation failed"` (invalid field type/enum, empty body, or `country` + `city` mismatch).
  - `"No valid fields provided for update"` (only fields from other roles were sent).
  - `"Country is required when setting a city"` (`city` sent when user has no `country`).
  - `"City \"...\" is not valid for country \"...\". Allowed cities: ..."`
- `401 Unauthorized` — Missing, invalid, or expired access token.

---

### 3.14 Change Password

#### `PATCH /api/v1/auth/change-password`
- **Description:** Verifies `currentPassword`, updates to `newPassword`, and revokes all active refresh tokens for the user.
- **Access:** Authenticated (All roles)
- **Path / Query Params:** None

**Request Body:**
| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `currentPassword` | `string` | **Yes** | Non-empty string |
| `newPassword` | `string` | **Yes** | `8..100` chars, must differ from `currentPassword` |

```json
{
  "currentPassword": "StrongPass123!",
  "newPassword": "UpdatedStrongPass456!"
}
```

**Success Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Password changed successfully. Please sign in again with your new password.",
  "data": null
}
```

**Error Cases:**
- `400 Bad Request`:
  - `"Validation failed"`
  - `"Current password is incorrect"`
  - `"New password must be different from your current password"`
- `401 Unauthorized` — Missing, invalid, or expired access token.
- `404 Not Found` — `"User account not found"`.

---

### 3.15 Link Family Member to Patient

#### `POST /api/v1/auth/family/link`
- **Description:** Links an authenticated `FAMILY` user to a `PATIENT` using the patient's unique `linkingCode` and returns the updated `user` object (including `profile.linkedPatient`).
- **Access:** Authenticated — **`FAMILY` role only**
- **Path / Query Params:** None

**Request Body:**
| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `linkingCode` | `string` | **Yes** | Min `4` chars, uppercased (e.g. `"LUP-9F4K2M"`) |

```json
{
  "linkingCode": "LUP-9F4K2M"
}
```

**Success Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Successfully linked to patient",
  "data": {
    "user": {
      "id": "uuid",
      "name": "Mona Ahmed",
      "email": "mona.family@example.com",
      "phone": "+201223334445",
      "role": "FAMILY",
      "country": "EG",
      "city": "القاهرة",
      "profile": {
        "id": "uuid",
        "userId": "uuid",
        "kinship": "Sister",
        "age": 32,
        "linkedPatientId": "patient_profile_uuid",
        "linkedAt": "2026-12-07T12:00:00.000Z",
        "notifyMissedDose": true,
        "notifyUpcomingTest": true,
        "createdAt": "2026-12-07T12:00:00.000Z",
        "updatedAt": "2026-12-07T12:00:00.000Z",
        "linkedPatient": {
          "id": "patient_profile_uuid",
          "name": "Sara Ahmed",
          "lupusType": "SLE",
          "linkingCode": "LUP-9F4K2M"
        }
      }
    }
  }
}
```

**Error Cases:**
- `400 Bad Request` — `"Validation failed"`.
- `401 Unauthorized` — Missing, invalid, or expired access token.
- `403 Forbidden` — Authenticated user is not `FAMILY` (e.g. `"Access denied for role: PATIENT"`).
- `404 Not Found` — `"No patient found with the provided linking code"`.
