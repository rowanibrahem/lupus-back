# Lupus Care Backend — Psychological Support Community & Group Chat API Contract (Flutter Integration Guide)

> **Source of Truth:** This document reflects the exact implemented Prisma models, Zod validation schemas, all 12 REST endpoints under `/api/v1/support`, and the Socket.IO real-time events for `PostsView`, `CreateContentView`, `DiscussionsView`, `DiscussionChatView`, `Stories` tab, and `GroupChatView`.

---

## 1. Overview & Conventions

- **REST Base URL (Local):** `http://localhost:5000/api/v1/support` *(Android Emulator: `http://10.0.2.2:5000/api/v1/support`)*
- **Socket.IO URL (Local):** `http://localhost:5000` *(Android Emulator: `http://10.0.2.2:5000`)*
- **Swagger UI:** `http://localhost:5000/api-docs` (Tag: `Support Community`)
- **Authentication:** Every REST endpoint requires `Authorization: Bearer <accessToken>`. Socket.IO requires the same JWT Access Token during handshake.
- **Timestamps:** All timestamps (`createdAt`, `updatedAt`) are ISO-8601 UTC strings (e.g., `"2026-12-16T21:00:00.000Z"`).

---

## 2. Enums & Privacy Rules

### `SupportContentType`
```json
["post", "discussion", "story"]
```
- `"post"` → Regular community posts (`PostsView`)
- `"discussion"` → Open discussion topics (`DiscussionsView` & `DiscussionChatView`)
- `"story"` → Inspirational stories (`Stories` tab)

### `PostVisibility`
```json
["public", "friends"]
```
- **`public`**: Visible to every authenticated user.
- **`friends`**: Visible **only** to the post author (`authorId === me`) and users with an `accepted` friendship in `Friendship`.
- Privacy is enforced on listing posts, viewing a single post, liking a post, viewing/adding comments, and liking comments. Unauthorized access to a `friends`-only post returns `403 Forbidden`.

---

## 3. Shared Serializers

### `SupportAuthor`
```json
{
  "userId": "u1a2c3d4-1111-4222-8333-444455556666",
  "name": "نور محمد",
  "role": "PATIENT",
  "bio": "محاربة للذئبة الحمراء منذ 3 سنوات",
  "isOnline": true
}
```

### `SupportPost`
```json
{
  "id": "p1a2c3d4-1111-4222-8333-444455556666",
  "type": "post",
  "content": "النهاردة حسيت بتحسن كبير بعد ما التزمت بالراحة وشرب المية.",
  "visibility": "public",
  "isFeatured": false,
  "author": {
    "userId": "u1a2c3d4-1111-4222-8333-444455556666",
    "name": "نور محمد",
    "role": "PATIENT",
    "bio": "محاربة للذئبة الحمراء منذ 3 سنوات",
    "isOnline": true
  },
  "likesCount": 12,
  "commentsCount": 4,
  "isLikedByMe": true,
  "createdAt": "2026-12-16T20:15:00.000Z",
  "updatedAt": "2026-12-16T20:15:00.000Z"
}
```

### `SupportComment`
```json
{
  "id": "c1a2c3d4-1111-4222-8333-444455556666",
  "postId": "p1a2c3d4-1111-4222-8333-444455556666",
  "content": "ربنا يتمم شفاكي على خير يا حبيبتي!",
  "author": {
    "userId": "u2a2c3d4-1111-4222-8333-444455556666",
    "name": "سلمى علي",
    "role": "PATIENT",
    "bio": null,
    "isOnline": false
  },
  "likesCount": 3,
  "isLikedByMe": false,
  "isMe": false,
  "createdAt": "2026-12-16T20:20:00.000Z"
}
```

---

## 4. REST Endpoints (All Authenticated)

### 4.1 List Posts / Discussions / Stories
`GET /api/v1/support/posts`

**Query Parameters:**
| Param | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `page` | integer (≥ 1) | `1` | Page number |
| `limit` | integer (1–100) | `20` | Items per page |
| `type` | `"post" \| "discussion" \| "story"` | — | Filter by content type |
| `authorId` | UUID | — | Filter posts by specific author (Member Profile screen) |
| `search` | string (max 100) | — | Case-insensitive substring search in `content` |
| `featuredOnly` | `"true" \| "false"` | — | When `"true"`, returns only featured items (`isFeatured === true`) |
| `sort` | `"latest" \| "mostLiked"` | `"latest"` | Sort by newest (`latest`) or most liked then newest (`mostLiked`) |
| `friendsOnly` | `"true" \| "false"` | — | When `"true"`, returns only posts authored by accepted friends |

**Example:** `GET /api/v1/support/posts?type=story&featuredOnly=true&page=1&limit=20`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Support posts retrieved successfully",
  "data": {
    "posts": [
      {
        "id": "p1a2c3d4-1111-4222-8333-444455556666",
        "type": "story",
        "content": "بعد سنتين من التحديات، قدرت أرجع لشغلي وحياتي الطبيعية بفضل الالتزام والدعم النفسي.",
        "visibility": "public",
        "isFeatured": true,
        "author": {
          "userId": "u1a2c3d4-1111-4222-8333-444455556666",
          "name": "نور محمد",
          "role": "PATIENT",
          "bio": "محاربة للذئبة الحمراء منذ 3 سنوات",
          "isOnline": true
        },
        "likesCount": 25,
        "commentsCount": 8,
        "isLikedByMe": false,
        "createdAt": "2026-12-16T18:00:00.000Z",
        "updatedAt": "2026-12-16T18:00:00.000Z"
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

### 4.2 Get Single Post Details (with Latest Comments)
`GET /api/v1/support/posts/:postId`

Returns the post details along with up to 20 latest comments (newest first). Enforces `PostVisibility`.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Support post retrieved successfully",
  "data": {
    "post": {
      "id": "p1a2c3d4-1111-4222-8333-444455556666",
      "type": "post",
      "content": "النهاردة حسيت بتحسن كبير!",
      "visibility": "friends",
      "isFeatured": false,
      "author": {
        "userId": "u1a2c3d4-1111-4222-8333-444455556666",
        "name": "نور محمد",
        "role": "PATIENT",
        "bio": "محاربة للذئبة الحمراء منذ 3 سنوات",
        "isOnline": true
      },
      "likesCount": 4,
      "commentsCount": 1,
      "isLikedByMe": true,
      "createdAt": "2026-12-16T20:15:00.000Z",
      "updatedAt": "2026-12-16T20:15:00.000Z"
    },
    "comments": [
      {
        "id": "c1a2c3d4-1111-4222-8333-444455556666",
        "postId": "p1a2c3d4-1111-4222-8333-444455556666",
        "content": "دايماً بخير يا رب!",
        "author": {
          "userId": "u2a2c3d4-1111-4222-8333-444455556666",
          "name": "سلمى علي",
          "role": "PATIENT",
          "bio": null,
          "isOnline": false
        },
        "likesCount": 1,
        "isLikedByMe": false,
        "isMe": false,
        "createdAt": "2026-12-16T20:20:00.000Z"
      }
    ]
  }
}
```

---

### 4.3 Create Post / Discussion / Story (`CreateContentView`)
`POST /api/v1/support/posts`

**Request Body:**
```json
{
  "type": "discussion",
  "content": "إيه أفضل طريقة بتساعدكم تتعاملوا مع الإرهاق الصباحي؟",
  "visibility": "public"
}
```
- `type`: required (`"post" | "discussion" | "story"`)
- `content`: required, trimmed, 1–3000 chars
- `visibility`: optional (`"public" | "friends"`), defaults to `"public"`

**Response `201 Created`:**
```json
{
  "success": true,
  "message": "Support post created successfully",
  "data": {
    "post": {
      "id": "p2a2c3d4-1111-4222-8333-444455556666",
      "type": "discussion",
      "content": "إيه أفضل طريقة بتساعدكم تتعاملوا مع الإرهاق الصباحي؟",
      "visibility": "public",
      "isFeatured": false,
      "author": {
        "userId": "u1a2c3d4-1111-4222-8333-444455556666",
        "name": "نور محمد",
        "role": "PATIENT",
        "bio": "محاربة للذئبة الحمراء منذ 3 سنوات",
        "isOnline": true
      },
      "likesCount": 0,
      "commentsCount": 0,
      "isLikedByMe": false,
      "createdAt": "2026-12-16T21:00:00.000Z",
      "updatedAt": "2026-12-16T21:00:00.000Z"
    }
  }
}
```

---

### 4.4 Update Post (Author Only)
`PATCH /api/v1/support/posts/:postId`

**Request Body (at least one field required):**
```json
{
  "content": "تحديث: شكراً لكل اللي شاركوا تجاربهم الجميلة!",
  "visibility": "friends"
}
```

**Response `200 OK`:** Returns `{ "post": { ... } }`.
**Errors:** `400` (empty body/validation), `403` (not the author), `404` (post not found).

---

### 4.5 Delete Post (Author Only)
`DELETE /api/v1/support/posts/:postId`

Cascades deletion of all likes and comments on the post.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Support post deleted successfully",
  "data": {
    "deletedPostId": "p2a2c3d4-1111-4222-8333-444455556666"
  }
}
```

---

### 4.6 Toggle Like on Post
`POST /api/v1/support/posts/:postId/like`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Post liked successfully",
  "data": {
    "postId": "p1a2c3d4-1111-4222-8333-444455556666",
    "likesCount": 13,
    "isLikedByMe": true
  }
}
```

---

### 4.6b List Users Who Liked a Post (Reactions Sheet)
`GET /api/v1/support/posts/:postId/likes?page=1&limit=30`

Enforces `PostVisibility` (`403` for non-friends on `friends`-only posts).

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Post likes retrieved successfully",
  "data": {
    "likes": [
      {
        "userId": "u2a2c3d4-1111-4222-8333-444455556666",
        "name": "سلمى علي",
        "role": "PATIENT",
        "bio": null,
        "isOnline": true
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

### 4.7 List Comments / Discussion Replies
`GET /api/v1/support/posts/:postId/comments`

**Query Parameters:**
| Param | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `page` | integer (≥ 1) | `1` | Page number |
| `limit` | integer (1–100) | `30` | Items per page |
| `order` | `"asc" \| "desc"` | `"desc"` | Use `"desc"` for post comments, `"asc"` for `DiscussionChatView` chronological thread |

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Post comments retrieved successfully",
  "data": {
    "comments": [
      {
        "id": "c1a2c3d4-1111-4222-8333-444455556666",
        "postId": "p1a2c3d4-1111-4222-8333-444455556666",
        "content": "تنظيم مواعيد النوم فرق معايا جداً.",
        "author": {
          "userId": "u2a2c3d4-1111-4222-8333-444455556666",
          "name": "سلمى علي",
          "role": "PATIENT",
          "bio": null,
          "isOnline": true
        },
        "likesCount": 2,
        "isLikedByMe": true,
        "isMe": false,
        "createdAt": "2026-12-16T21:05:00.000Z"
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

### 4.8 Add Comment / Discussion Reply
`POST /api/v1/support/posts/:postId/comments`

**Request Body:**
```json
{
  "content": "شكراً على النصيحة، هجربها من النهاردة!"
}
```
- `content`: required, trimmed, 1–1500 chars.

**Response `201 Created`:**
```json
{
  "success": true,
  "message": "Comment added successfully",
  "data": {
    "comment": {
      "id": "c2a2c3d4-1111-4222-8333-444455556666",
      "postId": "p1a2c3d4-1111-4222-8333-444455556666",
      "content": "شكراً على النصيحة، هجربها من النهاردة!",
      "author": {
        "userId": "u1a2c3d4-1111-4222-8333-444455556666",
        "name": "نور محمد",
        "role": "PATIENT",
        "bio": "محاربة للذئبة الحمراء منذ 3 سنوات",
        "isOnline": true
      },
      "likesCount": 0,
      "isLikedByMe": false,
      "isMe": true,
      "createdAt": "2026-12-16T21:10:00.000Z"
    }
  }
}
```

---

### 4.9 Delete Comment (Comment Author or Post Author Only)
`DELETE /api/v1/support/posts/:postId/comments/:commentId`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Comment deleted successfully",
  "data": {
    "deletedCommentId": "c2a2c3d4-1111-4222-8333-444455556666",
    "postId": "p1a2c3d4-1111-4222-8333-444455556666"
  }
}
```
**Errors:** `403` (neither comment author nor post author), `404` (comment not found on this post).

---

### 4.10 Toggle Like on Comment
`POST /api/v1/support/comments/:commentId/like`

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Comment liked successfully",
  "data": {
    "commentId": "c1a2c3d4-1111-4222-8333-444455556666",
    "likesCount": 3,
    "isLikedByMe": true
  }
}
```

---

### 4.11 Get Public Support Group Chat Messages (`GroupChatView`)
`GET /api/v1/support/group-chat/messages?page=1&limit=30`

Fetches (or auto-creates on first call) the single shared `ChatThread` of type `SUPPORT_GROUP`. Messages are ordered newest-first (`createdAt DESC`).

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Support group chat messages retrieved successfully",
  "data": {
    "threadId": "t9a2c3d4-1111-4222-8333-444455556666",
    "onlineMembersCount": 14,
    "messages": [
      {
        "id": "m1a2c3d4-1111-4222-8333-444455556666",
        "threadId": "t9a2c3d4-1111-4222-8333-444455556666",
        "sender": {
          "userId": "u1a2c3d4-1111-4222-8333-444455556666",
          "name": "نور محمد",
          "role": "PATIENT",
          "bio": "محاربة للذئبة الحمراء منذ 3 سنوات",
          "isOnline": true
        },
        "text": "مساء الخير على كل أبطال الذئبة!",
        "isMe": true,
        "createdAt": "2026-12-16T21:15:00.000Z"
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

### 4.12 Send Support Group Chat Message (REST)
`POST /api/v1/support/group-chat/messages`

Persists the message in the `SUPPORT_GROUP` thread and broadcasts `support:group:message:new` to everyone in the Socket.IO room `support:group`.

**Request Body:**
```json
{
  "text": "أهلاً بالجميع، يومكم سعيد!"
}
```
- `text`: required, trimmed, 1–2000 chars.

**Response `201 Created`:**
```json
{
  "success": true,
  "message": "Group chat message sent successfully",
  "data": {
    "message": {
      "id": "m2a2c3d4-1111-4222-8333-444455556666",
      "threadId": "t9a2c3d4-1111-4222-8333-444455556666",
      "sender": {
        "userId": "u1a2c3d4-1111-4222-8333-444455556666",
        "name": "نور محمد",
        "role": "PATIENT",
        "bio": "محاربة للذئبة الحمراء منذ 3 سنوات",
        "isOnline": true
      },
      "text": "أهلاً بالجميع، يومكم سعيد!",
      "isMe": true,
      "createdAt": "2026-12-16T21:16:00.000Z"
    }
  }
}
```

---

### 4.13 List Support Group Chat Members (`GroupChatView` Members Sheet)
`GET /api/v1/support/group-chat/members?page=1&limit=30&search=نور`

Returns active members (online members sorted first) with `onlineMembersCount` and `pagination`.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Support group chat members retrieved successfully",
  "data": {
    "onlineMembersCount": 14,
    "members": [
      {
        "userId": "u1a2c3d4-1111-4222-8333-444455556666",
        "name": "نور محمد",
        "role": "PATIENT",
        "bio": "محاربة للذئبة الحمراء منذ 3 سنوات",
        "isOnline": true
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

## 5. Socket.IO Real-Time Group Chat Events

Connect with JWT in handshake:
```dart
IO.io('http://10.0.2.2:5000', IO.OptionBuilder()
  .setTransports(['websocket'])
  .setAuth({'token': accessToken})
  .build());
```

### Client → Server Events

#### 1) `support:group:join`
Call when entering `GroupChatView`. Adds the socket to room `support:group`.
- **Optional Ack Response:**
```json
{
  "success": true,
  "data": {
    "room": "support:group",
    "onlineMembersCount": 14
  }
}
```

#### 2) `support:group:leave`
Call when leaving/disposing `GroupChatView`. Removes the socket from room `support:group`.
- **Optional Ack Response:**
```json
{
  "success": true,
  "data": {
    "room": "support:group"
  }
}
```

#### 3) `support:group:message:send`
Send a message directly over Socket.IO (uses the exact same service as `POST /api/v1/support/group-chat/messages`).
- **Payload:**
```json
{
  "text": "ربنا يسعد أيامكم جميعاً"
}
```
- **Ack Response (Success):**
```json
{
  "success": true,
  "data": {
    "message": {
      "id": "m3a2c3d4-1111-4222-8333-444455556666",
      "threadId": "t9a2c3d4-1111-4222-8333-444455556666",
      "sender": {
        "userId": "u1a2c3d4-1111-4222-8333-444455556666",
        "name": "نور محمد",
        "role": "PATIENT",
        "bio": "محاربة للذئبة الحمراء منذ 3 سنوات",
        "isOnline": true
      },
      "text": "ربنا يسعد أيامكم جميعاً",
      "isMe": true,
      "createdAt": "2026-12-16T21:17:00.000Z"
    }
  }
}
```
- **Ack Response (Validation Error):**
```json
{
  "success": false,
  "statusCode": 400,
  "message": "Message text must be between 1 and 2000 characters"
}
```

### Server → Client Events

#### `support:group:message:new`
Broadcast to every socket in room `support:group` whenever any user sends a message (via REST or Socket.IO).
```json
{
  "id": "m3a2c3d4-1111-4222-8333-444455556666",
  "threadId": "t9a2c3d4-1111-4222-8333-444455556666",
  "sender": {
    "userId": "u1a2c3d4-1111-4222-8333-444455556666",
    "name": "نور محمد",
    "role": "PATIENT",
    "bio": "محاربة للذئبة الحمراء منذ 3 سنوات",
    "isOnline": true
  },
  "text": "ربنا يسعد أيامكم جميعاً",
  "isMe": false,
  "createdAt": "2026-12-16T21:17:00.000Z"
}
```
> **Flutter Note:** Because `support:group:message:new` is broadcast to the shared room, compute `final isMe = msg.sender.userId == currentUserId;` on the client and deduplicate by `msg.id` if you also update UI from the REST response or Socket ack.

---

## 6. Error Responses

All errors follow the unified API envelope:
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "path": "body.content",
      "message": "Post content cannot be empty"
    }
  ]
}
```

| HTTP Status | Typical Causes |
| :--- | :--- |
| `400 Bad Request` | Invalid UUID param, invalid `type`/`visibility`/`order` enum, empty or too-long `content`/`text`, empty `PATCH` body |
| `401 Unauthorized` | Missing, invalid, or expired JWT access token |
| `403 Forbidden` | Accessing/liking/commenting on a `friends`-only post when not an accepted friend; editing/deleting another user's post; deleting a comment when neither comment author nor post author |
| `404 Not Found` | `postId` or `commentId` does not exist |
| `500 Internal Server Error` | Unexpected server error |
