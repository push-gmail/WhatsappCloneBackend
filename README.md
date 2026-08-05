# WhatsApp Clone Backend

Email OTP based WhatsApp clone backend using Node.js, Express, MongoDB, Mongoose and Socket.IO.

## Route organization

- `/api/auth/*` contains only signup/login/OTP/two-step login verification.
- `/api/user/profile/*` contains profile routes.
- `/api/user/account/*` contains account routes.
- `/api/user/chat/*` contains user search, conversations and messages.

## 1. Install

```bash
npm install
```

## 2. Environment

Copy `.env.example` to `.env` and enter MongoDB and Gmail App Password values.

```env
PORT=5000
MONGO_URL=mongodb://127.0.0.1:27017/whatsapp_clone
FRONTEND_URL=http://localhost:5173
OTP_EXPIRES_MINUTES=10
BCRYPT_ROUNDS=10
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-google-app-password
EMAIL_FROM_NAME=WhatsApp Clone
EMAIL_FROM_ADDRESS=your-email@gmail.com
```

## 3. Run

```bash
npm run dev
```

## Authentication routes

### Request signup/login OTP

`POST /api/auth/request-otp`

```json
{ "email": "user@example.com" }
```

### Verify OTP

`POST /api/auth/verify-otp`

```json
{ "email": "user@example.com", "otp": "123456" }
```

For a new email, User, Profile and Account documents are created. For an existing email, the response tells the frontend whether a two-step PIN is required.

### Verify existing user's two-step PIN

`POST /api/auth/verify-two-step-pin`

```json
{ "email": "user@example.com", "pin": "123456" }
```

## User route identification

No JWT/session was requested in the current flow. Send the verified user ID in this header for `/api/user/*` routes:

```http
x-user-id: USER_MONGODB_ID
```

## Profile routes

- `GET /api/user/profile`
- `PATCH /api/user/profile`
- `POST /api/user/profile/photo` (`multipart/form-data`, key `profilePhoto`)
- `DELETE /api/user/profile/photo`

Profile update example:

```json
{
  "name": "Surbhi Agarwal",
  "about": "Busy",
  "aboutDuration": "until_changed",
  "aboutVisibility": "everyone"
}
```

## Account routes

- `GET /api/user/account`
- `POST /api/user/account/added-accounts/request-otp`
- `POST /api/user/account/added-accounts/verify-otp`
- `PATCH /api/user/account/added-accounts/:addedAccountId`
- `DELETE /api/user/account/added-accounts/:addedAccountId`
- `PATCH /api/user/account/two-step-verification`
- `PATCH /api/user/account/change-phone-number`
- `PATCH /api/user/account/security-notifications`
- `POST /api/user/account/request-info`
- `DELETE /api/user/account/delete-account`

Enable two-step verification:

```json
{ "enabled": true, "pin": "123456" }
```

Change phone number:

```json
{ "phoneNumber": "+919876543210" }
```

Delete account:

```json
{ "reason": "I no longer need the account" }
```

## Chat routes

- `GET /api/user/chat/search?email=friend@example.com`
- `POST /api/user/chat/conversations/with/:otherUserId`
- `GET /api/user/chat/conversations`
- `GET /api/user/chat/conversations/:conversationId/messages?page=1&limit=30`
- `PATCH /api/user/chat/conversations/:conversationId/read`

## Socket.IO

Connect with:

```js
const socket = io("https://server.aggr.co.in", {
  auth: { userId: "USER_MONGODB_ID" }
});
```

Client events:

- `join_conversation`
- `send_message`
- `mark_messages_read`

Server events:

- `receive_message`
- `conversation_updated`
- `messages_read`
- `presence_changed`
