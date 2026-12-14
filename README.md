# WhatsDesk

WhatsDesk is a MERN shared inbox for WhatsApp Business. The client is a React/Vite app; the API is an Express/Mongoose service with JWT authentication and Socket.IO live updates.

## Project tree

```text
whatsdesk/
├── client/
│   ├── src/
│   │   ├── components/     # Inbox, chat, contact, login, admin, broadcasts
│   │   ├── context/        # JWT-backed auth state
│   │   ├── api.js
│   │   ├── App.jsx
│   │   └── index.css
│   ├── .env.example
│   └── package.json
└── server/
    ├── src/
    │   ├── config/         # MongoDB connection
    │   ├── middleware/     # JWT and role authorization
    │   ├── models/         # User, Contact, Conversation, Message, Tag,
    │   │                   # QuickReply, Broadcast, AssignmentRule
    │   ├── routes/         # REST API and Meta webhook
    │   ├── services/       # Routing and WhatsApp Cloud API
    │   ├── seedAdmin.js
    │   └── server.js       # Express and Socket.IO entry point
    └── .env.example
```

## Local setup

Requirements: Node.js 20+, npm, and MongoDB (local or hosted).

## Multi-tenant foundation (Phase 1)

The schemas now support an `Organization` and nullable `organizationId` references. Before using the foundation with existing data, run `npm run migrate:default-org` from `server/`. The command idempotently creates the `default` organization and assigns only documents whose `organizationId` is missing or null; it does not overwrite existing organization assignments. New seed-admin accounts are linked to that default organization. WhatsApp channel configuration stores phone-number/business IDs and secret references, not access-token values.

This phase is intentionally backwards-compatible and does **not** yet enforce tenant isolation. Authentication, API query scoping, global unique indexes, webhook organization resolution, and organization-specific Socket.IO rooms are scheduled for later phases; do not onboard multiple organizations until those phases are complete.

1. Copy `server/.env.example` to `server/.env` and set `MONGODB_URI`, a long random `JWT_SECRET`, and the seed admin credentials.
2. Copy `client/.env.example` to `client/.env` if the API is not at `http://localhost:5000`.
3. Install and start each app in its own terminal:

   ```powershell
   cd server
   npm install
   npm run seed:admin
   npm run dev
   ```

   ```powershell
   cd client
   npm install
   npm run dev
   ```

4. Open the Vite URL (normally `http://localhost:5173`) and sign in with the configured seed admin email and password.

The WhatsApp sender uses a local mock automatically unless both `WHATSAPP_ACCESS_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID` are configured. Configure the Meta webhook URL as `https://<public-api-host>/api/webhook`, and use the exact `WHATSAPP_VERIFY_TOKEN` in the Meta dashboard. The webhook accepts text, interactive/button, and common media messages (media is represented by its caption or a type placeholder); delivery/read status callbacks update stored outbound message status.

## API overview

- `/api/auth`: login, current user, admin agent management and authenticated team roster
- `/api/conversations`: inbox filters, thread history, assignment/status changes, contact tags and internal notes
- `/api/messages`: outbound WhatsApp replies
- `/api/tags`: tag listing; admin tag creation/removal
- `/api/quick-replies`: shared reply templates
- `/api/assignments`: admin keyword routing rules
- `/api/broadcasts`: audience-by-tag broadcasts and per-recipient results
- `/api/webhook`: Meta verification and inbound message/status callbacks

All API routes except webhook and health require a JWT unless noted. Admin-only operations are enforced on the server. Socket.IO authenticates the same JWT and emits inbox changes to the shared team room.

## Production notes

Use HTTPS, strong unique secrets, restricted `CLIENT_URL`, protected MongoDB credentials, and Meta's production access token. For a Vercel/Render deployment, set Vercel's `VITE_API_URL` to `https://<render-host>/api` and `VITE_SOCKET_URL` to `https://<render-host>` (without `/api`); set Render's `CLIENT_URL` to the exact Vercel origin. Set Meta's Webhook Callback URL to `https://<render-host>/api/webhook` and use the same `WHATSAPP_VERIFY_TOKEN` value in Render and Meta. Redeploy the Vercel frontend after changing either `VITE_` variable. If the Render API runs multiple instances, configure a shared Socket.IO adapter so webhook events can reach clients connected to another instance.

WhatsApp Cloud API policy and template requirements still apply to outbound messages and broadcasts. For large broadcast lists or high-volume webhooks, move delivery and webhook processing to a durable queue with retry/backoff and monitor failed recipients; this starter stores recipient status but processes sends synchronously.
