# Lupus Care Backend — Notifications & Firebase Cloud Messaging (FCM) API Contract (Phase 15)

> **Source of Truth:** This document reflects the exact implemented Prisma models (`Notification`, `DeviceToken`, `NotificationType`), Zod validation schemas, Socket.IO real-time event (`notification:new`), FCM multicast payload, and all 7 REST endpoints under `/api/v1/notifications` matching Flutter's `AppNotificationModel` and `AppNotificationType`.

---

## 1. Overview & Conventions

- **Base URL (Local):** `http://localhost:5000/api/v1/notifications` *(Android Emulator: `http://10.0.2.2:5000/api/v1/notifications`)*
- **Swagger UI:** `http://localhost:5000/api-docs` (Tag: `Notifications`)
- **Authentication:** All 7 endpoints require `Authorization: Bearer <accessToken>` (any authenticated user role).
- **Timestamps:** ISO-8601 UTC strings (e.g., `"2026-12-17T13:00:00.000Z"`).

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
      "path": "body.token",
      "message": "Device token must be at least 10 characters"
    }
  ]
}
```

---

## 2. Enums & Models

### `AppNotificationType` (`NotificationType`)
```json
[
  "chat",
  "friendRequest",
  "friendAccepted",
  "doctorBooking",
  "doctorInquiry",
  "pharmacyOrder",
  "labBooking",
  "careOrder",
  "familyEncouragement",
  "communityDonation",
  "supportSession",
  "supportInteraction",
  "general"
]
```

### `AppNotificationModel` JSON Shape
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "userId": "11111111-2222-3333-4444-555555555555",
  "title": "تحديث حالة الحجز الطبي",
  "body": "تم تحديث حالة موعدك الطبي إلى confirmed",
  "type": "doctorBooking",
  "data": {
    "bookingId": "99999999-8888-7777-6666-555555555555",
    "doctorId": "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
    "status": "confirmed"
  },
  "isRead": false,
  "createdAt": "2026-12-17T13:00:00.000Z"
}
```

### Device Platforms
```json
["android", "ios", "web"]
```

---

## 3. Real-Time Delivery (Socket.IO & FCM)

### A) Socket.IO Event: `notification:new`
Whenever `notifyUser(...)` is triggered on the backend, the server emits `notification:new` to the user's personal room (`user:<userId>`):

- **Event Name:** `notification:new`
- **Payload:** Exact `AppNotificationModel` JSON object (same shape as `GET /api/v1/notifications`).

```dart
socket.on('notification:new', (data) {
  final notification = AppNotificationModel.fromJson(Map<String, dynamic>.from(data));
  // Prepend to notifications list & increment unreadCount
});
```

### B) Firebase Cloud Messaging (FCM) Push Payload
When Firebase Admin is configured, the server sends a multicast push to all registered `DeviceToken`s of the target user:
- **`notification`**: `{ "title": "...", "body": "..." }`
- **`data`**: All values are stringified (required by FCM), and always include `type` and `notificationId`:
  ```json
  {
    "type": "doctorBooking",
    "notificationId": "550e8400-e29b-41d4-a716-446655440000",
    "bookingId": "99999999-8888-7777-6666-555555555555",
    "status": "confirmed"
  }
  ```
- **Android Config:** `channelId: "lupus_push_notifications"`, `priority: "high"`.
- **Automatic Token Cleanup:** Any token returning `messaging/registration-token-not-registered` or `messaging/invalid-registration-token` is automatically deleted from the database.

---

## 4. REST Endpoints

### 1) Register / Update Device Token
- **Method & Path:** `POST /api/v1/notifications/device-token`
- **Auth:** Bearer Token
- **Behavior:** Upserts by `token` and reassigns `userId` if the device switched accounts.

**Request Body:**
```json
{
  "token": "fcm_device_token_example_1234567890",
  "platform": "android"
}
```
- `token`: `string` (required, min length 10)
- `platform`: `"android" | "ios" | "web"` (optional, defaults to `"android"`)

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Device token registered successfully",
  "data": {
    "deviceToken": {
      "id": "d290f1ee-6c54-4b01-90e6-d701748f0851",
      "userId": "11111111-2222-3333-4444-555555555555",
      "token": "fcm_device_token_example_1234567890",
      "platform": "android",
      "updatedAt": "2026-12-17T13:00:00.000Z"
    }
  }
}
```

---

### 2) Unregister Device Token (Logout)
- **Method & Path:** `DELETE /api/v1/notifications/device-token`
- **Auth:** Bearer Token
- **Behavior:** Removes the token belonging to the authenticated user. Call this during logout.

**Request Body:**
```json
{
  "token": "fcm_device_token_example_1234567890"
}
```

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Device token unregistered successfully",
  "data": {
    "removed": true,
    "deletedCount": 1
  }
}
```

---

### 3) List Notifications
- **Method & Path:** `GET /api/v1/notifications`
- **Auth:** Bearer Token
- **Query Parameters:**
  - `page` (integer, default `1`, min `1`)
  - `limit` (integer, default `20`, min `1`, max `100`)
  - `unreadOnly` (`"true"` | `"false"`, optional)

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Notifications retrieved successfully",
  "data": {
    "notifications": [
      {
        "id": "550e8400-e29b-41d4-a716-446655440000",
        "userId": "11111111-2222-3333-4444-555555555555",
        "title": "طلب صداقة جديد",
        "body": "أرسل لك أحمد محمد طلب صداقة في صحبة",
        "type": "friendRequest",
        "data": {
          "requestId": "77777777-6666-5555-4444-333333333333",
          "requesterId": "22222222-3333-4444-5555-666666666666"
        },
        "isRead": false,
        "createdAt": "2026-12-17T13:00:00.000Z"
      }
    ],
    "unreadCount": 1,
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 1,
      "totalPages": 1,
      "hasNextPage": false,
      "hasPrevPage": false
    }
  }
}
```

---

### 4) Mark Single Notification as Read
- **Method & Path:** `PATCH /api/v1/notifications/:id/read`
- **Auth:** Bearer Token (must own the notification, otherwise `404`)

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Notification marked as read",
  "data": {
    "notification": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "userId": "11111111-2222-3333-4444-555555555555",
      "title": "طلب صداقة جديد",
      "body": "أرسل لك أحمد محمد طلب صداقة في صحبة",
      "type": "friendRequest",
      "data": {
        "requestId": "77777777-6666-5555-4444-333333333333",
        "requesterId": "22222222-3333-4444-5555-666666666666"
      },
      "isRead": true,
      "createdAt": "2026-12-17T13:00:00.000Z"
    }
  }
}
```

---

### 5) Mark All Notifications as Read
- **Method & Path:** `PATCH /api/v1/notifications/read-all`
- **Auth:** Bearer Token

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "All notifications marked as read",
  "data": {
    "updatedCount": 5
  }
}
```

---

### 6) Delete Single Notification
- **Method & Path:** `DELETE /api/v1/notifications/:id`
- **Auth:** Bearer Token (must own the notification, otherwise `404`)

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Notification deleted successfully",
  "data": {
    "deletedId": "550e8400-e29b-41d4-a716-446655440000"
  }
}
```

---

### 7) Clear All Notifications
- **Method & Path:** `DELETE /api/v1/notifications`
- **Auth:** Bearer Token

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "All notifications cleared successfully",
  "data": {
    "deletedCount": 12
  }
}
```

---

## 5. Error Cases

| Status | Condition | Example `message` |
| :--- | :--- | :--- |
| `400` | Invalid UUID in `:id`, invalid `platform`, `token` < 10 chars, or invalid query params | `"Validation failed"` |
| `401` | Missing, expired, or invalid `Authorization: Bearer` token | `"Access token is missing or malformed"` |
| `404` | Notification `:id` does not exist or belongs to another user | `"Notification not found"` |
