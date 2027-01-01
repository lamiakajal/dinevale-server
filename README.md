<div align="center">

<img src="docs/banner.png" alt="DineVale" width="100%" />

# DineVale Server

**The REST API behind DineVale.** Orders, table bookings, moderation and payments.

![Node.js](https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)
![Stripe](https://img.shields.io/badge/Stripe-webhooks-635BFF?logo=stripe&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-C2262E)

[Live site](https://dinevale-lamiakajal.vercel.app) ·
[Server API](https://dinevale-server-lamiakajal.vercel.app/api/health) ·
[Client repository](https://github.com/lamiakajal/dinevale-client) ·
[Report a bug](https://github.com/lamiakajal/dinevale-server/issues/new)

</div>

## At a glance

| Item | Details |
| --- | --- |
| Project | **DineVale**, a multi-restaurant food platform |
| Purpose | Food delivery, pickup and table reservations from many restaurants |
| Roles | Customer, restaurant owner (vendor), admin |
| Live site | https://dinevale-lamiakajal.vercel.app |
| Server API | https://dinevale-server-lamiakajal.vercel.app |
| Client repository | https://github.com/lamiakajal/dinevale-client |
| Server repository | https://github.com/lamiakajal/dinevale-server |

## Demo data

The server has a seed script that adds six demo restaurants and 36 dishes. Demo owner accounts have no password, so sign up to try the customer and owner journeys. The admin account is created with `npm run seed:admin` in the client repository.

Stripe runs in test mode. Test card: `4242 4242 4242 4242`, any future date, any CVC.

## Highlights

| Area | Detail |
| --- | --- |
| Auth | JWT checked against the web app's public keys |
| Roles | Read from the database on every request |
| Safety | Zod validation, Helmet, rate limits, CORS allow list |
| Bookings | Time zone aware, no double booking |
| Tests | 44 unit tests, type check and CI |

## Overview

The API serves the public menu and restaurant data and the protected routes for customers, restaurant owners and admins. The web app is [dinevale-client](https://github.com/lamiakajal/dinevale-client).

## Key features

- Public search over approved dishes with filters (category, cuisine, dietary tag, location, price, rating), sorting and paging. Only approved, available dishes of active restaurants are ever public.
- JWT verification against the auth app's public keys, then role checks and ownership checks on every protected route.
- Orders with several dishes, sizes and add-ons. **Prices and totals are always worked out here from the database**, never taken from the request. A fixed status flow: pending, accepted, preparing, out for delivery, delivered, rejected, cancelled.
- Table bookings that follow the restaurant's own time zone, opening hours, closed days, table sizes, table time, gap between guests, booking window and cut-off. A unique index on table and time blocks makes double booking impossible, even when two guests press the button at the same moment.
- Dish moderation by admins, with an audit log of every admin action.
- Reviews that only the customer of a delivered order can write, with averages worked out from the reviews.
- Favourites, in-app notifications and optional emails.
- Vendor and admin analytics: sales and orders per day, best sellers, users, payments.
- Premium subscriptions through Stripe Checkout. The plan is switched on only by a verified webhook, each event is handled once, and a cancelled plan lowers the vendor to Free.
- Zod validation on every body and query, Helmet, rate limits (stricter on writes), a CORS allow list, and clear status codes (400, 401, 403, 404, 409).

## Chat assistant

`POST /api/ai/assistant` answers questions about dishes, restaurants, ordering and table bookings with Google Gemini. The key stays on the server. The model only returns ids: names, prices, photos and ratings on the cards are read from the database, and free table times come from the booking engine. It is rate limited and switched off when `GEMINI_API_KEY` is empty. Set `GEMINI_API_KEY` and `GEMINI_MODEL` in `.env`.

## API overview

| Area | Routes | Access |
| --- | --- | --- |
| Health | `GET /api/health` | Public |
| Catalog | `GET /api/categories`, `GET /api/cuisines` | Public |
| Menu | `GET /api/menu`, `/api/menu/:id`, `/api/menu/:id/reviews` | Public |
| Restaurants | `GET /api/restaurants`, `/:slug`, `/:slug/availability`, `/:slug/reviews` | Public |
| Profile | `GET`, `PATCH /api/me` | Signed in |
| Notifications | `/api/notifications` (list, unread count, read, read all, preferences) | Signed in |
| Orders | `POST /api/orders`, `GET /mine`, `GET /:id`, `PATCH /:id/cancel` | Customer |
| Bookings | `POST /api/reservations`, `GET /mine`, `GET /:id`, `PATCH /:id/cancel` | Customer |
| Reviews | `POST /api/reviews`, `GET /api/reviews/order/:orderId` | Customer |
| Favourites | `/api/favorites` (ids, items, restaurants, add, remove) | Customer |
| Restaurant owner | `/api/vendor/restaurant`, `/menu`, `/orders`, `/tables`, `/booking-settings`, `/reservations`, `/reviews`, `/analytics` | Owner |
| Payments | `/api/stripe/status`, `/checkout`, `/portal` | Owner |
| Stripe webhook | `POST /api/stripe/webhook` | Stripe only |
| Admin | `/api/admin/menu`, `/users`, `/stats`, `/analytics`, `/audit`, `/transactions`, `DELETE /reviews/:id`; `POST` and `PATCH` on `/api/categories` and `/api/cuisines` | Admin |

## Tech stack

Node.js 22, Express 5 and TypeScript, the `mongodb` driver, Node's `crypto` for JWT verification, `stripe`, `zod`, `helmet`, `cors`, `express-rate-limit`, `nodemailer`, Vitest and GitHub Actions.

## Architecture

```mermaid
flowchart LR
  B[Browser] --> W[Next.js web app]
  W --> A[Better Auth]
  A --> DB[(MongoDB Atlas)]
  B -- signed JWT --> API[Express API]
  API -- public keys --> A
  API --> DB
  API --> S[Stripe]
  S -- signed webhook --> API
  API --> M[SMTP email]
```

## How requests are checked

1. The client sends a short-lived JWT from the auth app in the `Authorization: Bearer` header.
2. `authenticate` verifies the signature and issuer against the key set at `BETTER_AUTH_URL/api/auth/jwks`. Keys are cached and refetched when an unknown key id appears.
3. The role and block status are read from the database, never from the token or the body.
4. `requireRole` guards each route group, and services check ownership before changing anything.
5. The Stripe webhook is verified with the signing secret on the raw body. Each event id is stored, so a repeated event does nothing.

## Order lifecycle

```mermaid
stateDiagram-v2
  [*] --> pending
  pending --> accepted
  pending --> rejected
  pending --> cancelled: by the customer
  accepted --> preparing
  preparing --> out_for_delivery: delivery
  preparing --> delivered: pickup
  out_for_delivery --> delivered
  delivered --> [*]
```

Table bookings move through `pending`, `confirmed`, `seated` and `completed`, and can end as `declined`, `cancelled` or `no_show`.

## Data model

```mermaid
erDiagram
  USER ||--o| RESTAURANT : owns
  RESTAURANT ||--o{ MENU_ITEM : serves
  RESTAURANT ||--o{ TABLE : has
  RESTAURANT ||--o| BOOKING_SETTINGS : uses
  USER ||--o{ ORDER : places
  RESTAURANT ||--o{ ORDER : receives
  USER ||--o{ RESERVATION : makes
  TABLE ||--o{ TABLE_LOCK : holds
  ORDER ||--o{ REVIEW : allows
  USER ||--o{ FAVORITE : saves
  USER ||--o{ NOTIFICATION : gets
  USER ||--o{ TRANSACTION : pays
```

## Local setup

Requirements: Node.js 22 and a MongoDB database.

```bash
git clone https://github.com/lamiakajal/dinevale-server.git
cd dinevale-server
npm install
cp .env.example .env
npm run db:indexes
npm run seed:catalog
npm run dev
```

The API runs on http://localhost:5000. To try payments locally, forward webhooks with the Stripe CLI and use the `whsec_` value it prints as `STRIPE_WEBHOOK_SECRET`:

```bash
stripe listen --forward-to localhost:5000/api/stripe/webhook
```

## Environment variables

Create `.env` from `.env.example`. Never commit the real file.

| Name | Purpose |
| --- | --- |
| `PORT` | Port for local development |
| `MONGODB_URI` | MongoDB connection string, with the database name at the end |
| `CLIENT_URL` | Allowed client origin or origins, comma separated, no trailing slash |
| `BETTER_AUTH_URL` | Address of the web app, the JWT issuer and key set host |
| `STRIPE_SECRET_KEY`, `STRIPE_PREMIUM_PRICE_ID` | Stripe key and the Premium price (optional, payments are off without them) |
| `STRIPE_WEBHOOK_SECRET` | Signing secret of the webhook endpoint |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Email (optional, notifications stay in the app without them) |

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start with hot reload |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm run start` | Run the compiled server |
| `npm run typecheck` | Type check without emitting files |
| `npm test` | Run the tests |
| `npm run db:indexes` | Create the database indexes (run once, and after updates) |
| `npm run seed:catalog` | Add the categories and cuisines |
| `npm run seed:demo` | Add six demo restaurants and 36 dishes |
| `npm run sync:premium` | Copy active Premium plans onto restaurants |

## Testing

`npm test` covers the parts where a mistake costs the most: the restaurant's clock and daylight saving time, which order and booking steps are allowed, how each line of an order is priced, the checks on what customers send (including that a price or total can never be sent), and the blocks that stop double bookings. GitHub Actions runs the type check and the tests on every pull request.

## Deployment

See the walkthrough in the [client repository](https://github.com/lamiakajal/dinevale-client/blob/main/docs/deployment.md). In short: deploy to Vercel with Node.js 22, add every variable above, run the seed scripts once against the production database, and register `https://<your-server>/api/stripe/webhook` in Stripe for `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed` and `customer.subscription.deleted`.

## Project structure

```
src/
  config/        environment settings
  constants/     roles, statuses, order and booking rules
  middleware/    authenticate, requireRole, rate limits, errors
  routes/        route definitions
  services/      business rules (orders, bookings, payments, reviews)
  validators/    Zod schemas
  db/            connection and indexes
  utils/         shared helpers
  tests/         unit tests
scripts/         seed and maintenance scripts
api/             Vercel entry point
```

## NPM packages

**Dependencies:** `cors`, `express`, `express-rate-limit`, `helmet`, `mongodb`, `nodemailer`, `stripe`, `zod`

**Development:** `@types/cors`, `@types/express`, `@types/node`, `@types/nodemailer`, `tsx`, `typescript`, `vitest`

## Contributing and license

Please read [CONTRIBUTING.md](CONTRIBUTING.md). To report a vulnerability, see [SECURITY.md](SECURITY.md). Released under the [MIT License](LICENSE).

## Author

**Lamia Kajal** · [GitHub](https://github.com/lamiakajal) · [LinkedIn](https://www.linkedin.com/in/lamiakajal)
