# Secret Service backend

Node.js + Express API backed by MongoDB Atlas. The sibling `../frontend` folder contains the user site and admin panel, which call this API.

## Requirements and local setup

- Node.js 20+
- MongoDB Atlas database/user and an Atlas network access rule for the machine running the API
- An Atlas deployment that supports MongoDB transactions (used to reserve event capacity safely)

From `backend/`:

1. Run `npm install`.
2. Copy `.env.example` to `.env`.
3. Set `MONGODB_URI` to your Atlas connection string. Keep the URI only in `.env`; do not commit or share it.
4. If Node.js reports `querySrv ECONNREFUSED`, set `MONGODB_DNS_SERVERS` to a working DNS resolver address (or comma-separated addresses) available on your network.
5. Replace `JWT_SECRET` with a random value of at least 32 characters.
6. Set `CLIENT_ORIGINS` to the exact origin(s) where the frontend will run.
7. Set `BOOTSTRAP_ADMIN_EMAIL` and a unique `BOOTSTRAP_ADMIN_PASSWORD` (at least 8 characters).
8. Configure LGPay server secrets with `LGPAY_APP_ID`, `LGPAY_KEY`, `LGPAY_TRADE_TYPE`, and `SERVER_URL`; keep all values private in `.env`.
9. Run `npm run admin:create` once to create the first administrator.
10. Run `npm run dev`. The API listens on `http://localhost:4000`.

The admin bootstrap command never promotes an existing account. Public registration always creates a regular user.

Run the frontend from `../frontend` with `npm install` (once) and `npm run dev`; Vite serves it at `http://localhost:3000`. Set `CLIENT_ORIGINS` to the exact frontend origin in `.env`, then restart the API. Do not open `index.html` as a `file://` URL. The frontend defaults to `http://localhost:4000`; for deployment, set `VITE_API_BASE_URL` in `../frontend/.env.local`. This value is public in the built frontend and must not contain secrets.

## API conventions

- JSON request/response bodies; errors use `{ "error": { "code": "...", "message": "..." } }`.
- Protected calls use `Authorization: Bearer <token>`.
- Listing endpoints accept `page` and `limit` (maximum 100).
- Prices are integer INR values (minimum ₹1). The 5% platform fee and total are calculated by the server.
- Dates must be ISO-8601 values with timezone information.
- Public events and member booking history include the event's city and area, never its private `venue`. The exact venue is shared through the Telegram contact link shown with a confirmed pass. The private venue is available only to administrators.
- Event deletion permanently removes the event only when it has no booking records. Events with booking history are retained and return a conflict response.
- Booking creation reserves capacity in a MongoDB transaction and creates an LGPay order for the server-calculated total. Bookings are confirmed only after a signed LGPay callback or authenticated server-to-server status check verifies the paid order; cash/offline payment and manual confirmation of unpaid orders are not available.
- Unpaid bookings have a 30-second payment window. The backend worker marks expired bookings as failed and releases reserved capacity after reconciling the LGPay order.
- LGPay callbacks are handled at `/api/payment/lgpay/notify` with mandatory MD5 signature verification, order lookup, amount validation, and transaction-safe idempotent booking confirmation.
- The frontend redirects to the LGPay `pay_url` returned by the backend. Configure live merchant credentials only on the server.
- Public events show remaining capacity and the booking deadline, which is midnight at the start of the local calendar day before the event. The API rejects booking attempts after that cutoff and no longer lists events after their start time.
- Remaining capacity is calculated from active booking quantities (passes), not booking documents or distinct users; failed, cancelled, and refunded bookings do not consume seats.

## Endpoints

### Public and user

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | API health check |
| POST | `/api/auth/register` | Register a regular account (`name`, `email`, `password`, `confirmAdult: true`; optional `phone`) |
| POST | `/api/auth/login` | Sign in; returns a bearer token |
| GET | `/api/auth/me` | Current signed-in user |
| GET | `/api/events` | Published future events with city and area; optional `city`, `category`, `page`, `limit` |
| GET | `/api/events/:id` | Public event details with city and area, without its private venue |
| POST | `/api/bookings` | Reserve capacity and create an LGPay order (`eventId`, `quantity`), requires login |
| POST | `/api/bookings/:id/checkout` | Resume or reconcile an unpaid LGPay order, requires login |
| POST | `/api/payment/lgpay/notify` | Public LGPay signed payment callback |
| GET | `/api/bookings/mine` | Current user's booking history |
| PATCH | `/api/bookings/:id/cancel` | Cancel a pending booking that has no active payment order |

### Admin (requires an administrator bearer token)

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/admin/summary` | Event, user, booking and paid-total counts |
| GET | `/api/admin/events` | List/manage all events, including private venue |
| POST | `/api/admin/events` | Create an event |
| GET | `/api/admin/events/:id` | Read an event |
| PATCH | `/api/admin/events/:id` | Edit an event |
| DELETE | `/api/admin/events/:id` | Permanently delete an event with no booking history |
| GET | `/api/admin/bookings` | Booking list with user and event details; optional `status`, `eventId` |
| PATCH | `/api/admin/bookings/:id` | Set booking status to `confirmed` or `cancelled` |
| GET | `/api/admin/users` | User directory with booking counts; optional `search`, `page`, `limit` |

### Event request fields

`title`, `category` (`Couples`, `Singles Meetup`, `Close Circle`), `city`, `area`, `venue`, `description`, `startsAt`, `endsAt`, `price`, `ticketUnit` (`per_person` or `per_couple`), `maxPerBooking`, and `capacity`. Optional fields: up to three HTTPS `images`, `timeZone`, `status` (`draft`, `published`, `cancelled`), `artColorA`, `artColorB`.

## Test

Run `npm test`. The API health and input/error handling tests do not require an Atlas connection.

## Not included yet

Refund automation, transactional email/SMS, and identity-document verification are not included. Paid bookings cannot be cancelled by the admin API until a refund flow is integrated.
