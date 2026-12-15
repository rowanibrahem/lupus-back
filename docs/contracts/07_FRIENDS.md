# Lupus Care Backend — Sohba (صحبة) Friends & Real-Time Chat API Contract (Flutter Integration Guide)

> **Source of Truth:** This document reflects the exact implemented Prisma models, Zod validation schemas, all 10 REST endpoints under `/api/v1/friends`, and the reusable Socket.IO real-time messaging & presence layer.

---

## 1. Overview & Conventions

- **REST Base URL (Local):** `http://localhost:5000/api/v1/friends` *(Android Emulator: `http://10.0.2.2:5000/api/v1/friends`)*
- **Socket.IO URL (Local):** `http://localhost:5000` *(Android Emulator: `http://10.0.2.2:5000`)*
- **Swagger UI:** `http://localhost:5000/api-docs` (Tag: `Friends`)
- **Authentication:** Every REST endpoint requires `Authorization: Bearer <accessToken>`. Socket.IO requires the same JWT Access Token during handshake.
- **Timestamps:** All timestamps (`createdAt`, `lastSeenAt`) are ISO-8601 UTC strings (e.g., `"2026-12-15T14:30:00.000Z"`).

---

## 2. Enums

### `FriendshipStatus` (Database Enum)
```json
["pending", "accepted", "declined"]
```

### `ChatThreadType` (Database Enum — Reusable across app chats)
```json
["FRIEND_DIRECT", "DOCTOR_PATIENT", "PHARMACY_PATIENT", "CHARITY_DONOR", "SUPPORT_GROUP"]
```

### Computed `friendshipStatus` (Returned in `/suggestions` and `/members/:userId`)
- `"self"` (only on `/members/:userId` when viewing own profile)
- `"none"`
- `"pending_sent"` (current user sent the request)
- `"pending_received"` (other user sent the request — accompanied by `pendingRequestId`)
- `"friends"`

---

## 3. REST Endpoints (All Authenticated)

### 3.1 List Accepted Friends
`GET /api/v1/friends?page=1&limit=20&search=نور`

Returns accepted friends sorted by most recent message (or friendship update), with online presence, `threadId`, `lastMessage`, and `unreadCount`.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Friends retrieved successfully",
  "data": {
    "friends": [
      {
        "userId": "u2a2c3d4-1111-4222-8333-444455556666",
        "name": "نور محمد",
        "role": "PATIENT",
        "city": "القاهرة",
        "bio": "محاربة للذئبة الحمراء منذ 3 سنوات",
        "isOnline": true,
        "lastSeenAt": "2026-12-15T14:20:00.000Z",
        "threadId": "t1a2c3d4-1111-4222-8333-444455556666",
        "lastMessage": {
          "id": "m1a2c3d4-1111-4222-8333-444455556666",
          "text": "الحمد لله النهاردة أحسن كتير",
          "senderId": "u2a2c3d4-1111-4222-8333-444455556666",
          "createdAt": "2026-12-15T14:25:00.000Z"
        },
        "unreadCount": 2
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

### 3.2 Discover Friend Suggestions
`GET /api/v1/friends/suggestions?page=1&limit=20&search=القاهرة`

Returns active `PATIENT` users excluding the authenticated user and already-accepted friends.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Friend suggestions retrieved successfully",
  "data": {
    "suggestions": [
      {
        "userId": "u3a2c3d4-1111-4222-8333-444455556666",
        "name": "سلمى علي",
        "role": "PATIENT",
        "city": "الإسكندرية",
        "bio": null,
        "isOnline": false,
        "lastSeenAt": "2026-12-15T11:00:00.000Z",
        "friendshipStatus": "none"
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

### 3.3 List Pending Friend Requests
`GET /api/v1/friends/requests`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Friend requests retrieved successfully",
  "data": {
    "incoming": [
      {
        "requestId": "f1a2c3d4-1111-4222-8333-444455556666",
        "status": "pending",
        "createdAt": "2026-12-15T12:00:00.000Z",
        "user": {
          "userId": "u4a2c3d4-1111-4222-8333-444455556666",
          "name": "هند إبراهيم",
          "role": "PATIENT",
          "city": "الجيزة",
          "bio": "أحب القراءة والمشي",
          "isOnline": true,
          "lastSeenAt": null
        }
      }
    ],
    "outgoing": []
  }
}
```

---

### 3.4 Get Member Profile
`GET /api/v1/friends/members/:userId`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Member profile retrieved successfully",
  "data": {
    "member": {
      "userId": "u4a2c3d4-1111-4222-8333-444455556666",
      "name": "هند إبراهيم",
      "role": "PATIENT",
      "city": "الجيزة",
      "bio": "أحب القراءة والمشي",
      "isOnline": true,
      "lastSeenAt": null,
      "friendsCount": 5,
      "friendshipStatus": "pending_received",
      "pendingRequestId": "f1a2c3d4-1111-4222-8333-444455556666"
    }
  }
}
```

---

### 3.5 Send Friend Request
`POST /api/v1/friends/requests/:userId`

- Returns `400` if `userId === me`.
- Returns `404` if target user does not exist or is inactive.
- Returns `409` if already friends or a pending request was already sent by you.
- **Auto-Accept:** If the target user already sent you a pending request, it automatically accepts it, creates a `FRIEND_DIRECT` `ChatThread`, emits `friend:request:accepted` to the other user, and returns `201 Created` with `"autoAccepted": true`.
- **Re-open Declined:** If a previously declined request exists, updates it back to `pending`.
- Emits `friend:request:new` via Socket.IO to the target user when online.

**Response `201 Created`:**
```json
{
  "success": true,
  "message": "Friend request sent successfully",
  "data": {
    "requestId": "f2a2c3d4-1111-4222-8333-444455556666",
    "status": "pending",
    "autoAccepted": false,
    "user": {
      "userId": "u3a2c3d4-1111-4222-8333-444455556666",
      "name": "سلمى علي",
      "role": "PATIENT",
      "city": "الإسكندرية",
      "bio": null,
      "isOnline": false,
      "lastSeenAt": "2026-12-15T11:00:00.000Z"
    }
  }
}
```

---

### 3.6 Accept Friend Request
`PATCH /api/v1/friends/requests/:requestId/accept`

- Only the addressee (`addresseeId === me`) can accept a `pending` request (`403` otherwise; `400` if not `pending`; `404` if not found).
- Creates `FRIEND_DIRECT` `ChatThread` if not existing and emits `friend:request:accepted` to the requester.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Friend request accepted successfully",
  "data": {
    "requestId": "f1a2c3d4-1111-4222-8333-444455556666",
    "status": "accepted",
    "threadId": "t1a2c3d4-1111-4222-8333-444455556666",
    "friend": {
      "userId": "u4a2c3d4-1111-4222-8333-444455556666",
      "name": "هند إبراهيم",
      "role": "PATIENT",
      "city": "الجيزة",
      "bio": "أحب القراءة والمشي",
      "isOnline": true,
      "lastSeenAt": null
    }
  }
}
```

---

### 3.7 Decline Friend Request
`PATCH /api/v1/friends/requests/:requestId/decline`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Friend request declined successfully",
  "data": {
    "requestId": "f1a2c3d4-1111-4222-8333-444455556666",
    "status": "declined"
  }
}
```

---

### 3.8 Remove Friend or Withdraw Pending Request
`DELETE /api/v1/friends/:userId`

Deletes the `Friendship` record between the authenticated user and `:userId` (whether `pending`, `accepted`, or `declined`).

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Friendship or request removed successfully",
  "data": {
    "removedUserId": "u4a2c3d4-1111-4222-8333-444455556666",
    "previousStatus": "accepted"
  }
}
```

---

### 3.9 Get Friend Chat Messages (Marks Thread Read)
`GET /api/v1/friends/:friendUserId/messages?page=1&limit=30`

- Requires accepted friendship (`403 Forbidden` otherwise).
- Automatically updates `lastReadAt = now` for the authenticated user.
- Messages are returned newest-first (`createdAt desc`) for infinite scroll pagination.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Friend messages retrieved successfully",
  "data": {
    "threadId": "t1a2c3d4-1111-4222-8333-444455556666",
    "peer": {
      "userId": "u2a2c3d4-1111-4222-8333-444455556666",
      "name": "نور محمد",
      "bio": "محاربة للذئبة الحمراء منذ 3 سنوات",
      "isOnline": true,
      "lastSeenAt": "2026-12-15T14:20:00.000Z"
    },
    "messages": [
      {
        "id": "m1a2c3d4-1111-4222-8333-444455556666",
        "threadId": "t1a2c3d4-1111-4222-8333-444455556666",
        "senderId": "u1a2c3d4-1111-4222-8333-444455556666",
        "text": "أهلاً بيكي، طمنيني عليكي!",
        "isMe": true,
        "createdAt": "2026-12-15T14:26:00.000Z"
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

### 3.10 Send Friend Chat Message (REST Fallback / Sync)
`POST /api/v1/friends/:friendUserId/messages`

**Request Body:**
```json
{
  "text": "أهلاً بيكي، طمنيني عليكي!"
}
```

- Requires accepted friendship (`403 Forbidden` otherwise).
- Saves to `ChatMessage`, updates `thread.updatedAt` & sender's `lastReadAt`, and emits `friend:message:new` to `:friendUserId` via Socket.IO.

**Response `201 Created`:**
```json
{
  "success": true,
  "message": "Message sent successfully",
  "data": {
    "message": {
      "id": "m2a2c3d4-1111-4222-8333-444455556666",
      "threadId": "t1a2c3d4-1111-4222-8333-444455556666",
      "senderId": "u1a2c3d4-1111-4222-8333-444455556666",
      "text": "أهلاً بيكي، طمنيني عليكي!",
      "isMe": true,
      "createdAt": "2026-12-15T14:27:00.000Z"
    }
  }
}
```

---

## 4. Socket.IO Real-Time Protocol (Flutter `socket_io_client`)

### 4.1 Connecting with JWT Access Token

Pass the JWT Access Token in `auth.token` (recommended) or in `extraHeaders['Authorization']`:

```dart
import 'package:socket_io_client/socket_io_client.dart' as IO;

final socket = IO.io(
  'http://10.0.2.2:5000',
  IO.OptionBuilder()
      .setTransports(['websocket'])
      .setAuth({'token': accessToken})
      .enableAutoConnect()
      .build(),
);
```

- If the token is missing, invalid, expired, or the user is inactive, Socket.IO rejects the handshake with `connect_error` (`Authentication error: ...`).
- Upon successful connection, the server joins the socket into personal room `user:<userId>`.

---

### 4.2 Client → Server Events

#### `friend:message:send`
Sends a direct message to an accepted friend, persists it via the same chat service, emits `friend:message:new` to both users, and returns an acknowledgement callback.

**Emit Payload:**
```json
{
  "friendUserId": "u2a2c3d4-1111-4222-8333-444455556666",
  "text": "عاملة إيه النهاردة؟"
}
```

**Ack Callback (Success):**
```json
{
  "success": true,
  "data": {
    "message": {
      "id": "m3a2c3d4-1111-4222-8333-444455556666",
      "threadId": "t1a2c3d4-1111-4222-8333-444455556666",
      "senderId": "u1a2c3d4-1111-4222-8333-444455556666",
      "text": "عاملة إيه النهاردة؟",
      "isMe": true,
      "createdAt": "2026-12-15T14:30:00.000Z"
    }
  }
}
```

**Ack Callback (Error):**
```json
{
  "success": false,
  "statusCode": 403,
  "message": "You must be friends with this user to send messages"
}
```

#### `friend:typing`
Notifies a friend whether the user is currently typing.

**Emit Payload:**
```json
{
  "friendUserId": "u2a2c3d4-1111-4222-8333-444455556666",
  "isTyping": true
}
```

---

### 4.3 Server → Client Events

| Event Name | Delivered To | Payload |
| --- | --- | --- |
| `user:status` | All connected clients | `{ "userId": "<uuid>", "isOnline": true }` or `{ "userId": "<uuid>", "isOnline": false, "lastSeenAt": "<iso>" }` |
| `friend:message:new` | Recipient (and Sender when sent via Socket.IO) | `{ "id", "threadId", "senderId", "text", "isMe", "createdAt" }` |
| `friend:typing` | Target friend | `{ "userId": "<senderUuid>", "isTyping": true }` |
| `friend:request:new` | Request recipient | `{ "requestId": "<uuid>", "from": { userId, name, role, city, bio, isOnline, lastSeenAt }, "createdAt": "<iso>" }` |
| `friend:request:accepted` | Original requester | `{ "requestId": "<uuid>", "threadId": "<uuid>", "friend": { userId, name, role, city, bio, isOnline, lastSeenAt } }` |

---

## 5. Common REST Error Codes

| Status | Meaning |
| --- | --- |
| `400` | Validation failed, invalid UUID, self-request, or request not in `pending` state |
| `401` | Missing, invalid, or expired JWT Access Token |
| `403` | Not friends (attempting to view/send messages), or non-recipient trying to accept/decline a request |
| `404` | User, friendship, or friend request not found |
| `409` | Already friends or friend request already sent |
