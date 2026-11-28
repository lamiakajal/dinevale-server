# DineVale Server

**The REST API behind DineVale, a multi-restaurant platform for food delivery, pickup and table reservations.**

![Node.js](https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs&logoColor=white) ![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white) ![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47a248?logo=mongodb&logoColor=white) ![JWT](https://img.shields.io/badge/JWT-JWKS-f97316?logo=jsonwebtokens&logoColor=white) ![Stripe](https://img.shields.io/badge/Stripe-Webhooks-635bff?logo=stripe&logoColor=white)

This API serves the public menu and restaurant data, role protected endpoints for customers, vendors and admins, the order and reservation flows, and the vendor Premium subscription. The web app lives in the [client repository](https://github.com/lamiakajal/dinevale-client).

| | |
| --- | --- |
| Live website | https://dinevale-lamiakajal.vercel.app |
| Live server (API) | https://dinevale-server-lamiakajal.vercel.app |
| Client repository | https://github.com/lamiakajal/dinevale-client |
| Server repository | https://github.com/lamiakajal/dinevale-server |

## Features

- Public menu search with filters (category, location, dietary tag, price range, rating), sorting and pagination.
- JWT verification against the auth app's public key set, then role checks (customer, vendor, admin) and ownership checks on every protected route.
- Orders with several items, size variants and add-ons, plus a fixed status flow: pending, accepted, preparing, out for delivery, delivered, rejected, cancelled.
- Table reservations with opening hours, table capacity, slot length, booking window and cut-off rules, and double booking protection.
- Menu moderation: new items stay pending until an admin approves them.
- Vendor subscriptions through Stripe Checkout. Premium is activated only after a verified, idempotent webhook event.
- Reviews and favourites, order and booking emails, and vendor and admin analytics endpoints.
- Request validation with Zod, Helmet, rate limiting and a strict CORS allow list.
- Errors return the right status code: 400 for invalid input, 401 for unauthenticated and 403 for forbidden requests.

## Tech stack

- Node.js 22, Express 5 and TypeScript
- `mongodb` driver with a cached connection for serverless hosts
- Node's built-in `node:crypto` for JWT verification (JWKS)
- `stripe` for Checkout sessions and webhooks
- `zod` for request validation
- `helmet`, `cors` and `express-rate-limit` for security
- `nodemailer` for transactional emails
- `tsx` for development and `tsc` for builds

## How it works

1. The client sends a JWT from the auth app in the `Authorization: Bearer` header.
2. `middleware/authenticate.ts` verifies the signature and issuer against the key set at `BETTER_AUTH_URL/api/auth/jwks`. Keys are cached and refetched when an unknown key id appears.
3. The user's role and block status are read from the database, never from the token or the request body.
4. Role middleware (`requireRole`) guards each route group, and services check ownership before updates and deletes.
5. Stripe webhooks are verified with the signing secret on the raw request body. Each event id is stored so a repeated event is ignored.

## API overview

| Method | Route | Access |
| --- | --- | --- |
| GET | `/api/menu`, `/api/menu/:id` | Public |
| GET | `/api/categories`, `/api/restaurants`, `/api/restaurants/:id` | Public |
| GET | `/api/restaurants/:id/availability` | Public |
| POST | `/api/orders` | Customer |
| GET | `/api/orders/mine` | Customer |
| PATCH | `/api/orders/:id/cancel` | Customer (owner, pending only) |
| POST | `/api/reservations` | Customer |
| GET | `/api/reservations/mine` | Customer |
| PATCH | `/api/reservations/:id/cancel` | Customer (owner, before cut-off) |
| GET, POST, PATCH, DELETE | `/api/vendor/menu` | Vendor (owner) |
| GET, PATCH | `/api/vendor/orders`, `/api/vendor/reservations` | Vendor (owner) |
| GET, POST, PATCH, DELETE | `/api/vendor/tables` | Vendor (owner) |
| POST | `/api/stripe/checkout` | Vendor |
| POST | `/api/stripe/webhook` | Stripe |
| GET, PATCH | `/api/admin/users`, `/api/admin/menu`, `/api/admin/categories` | Admin |
| GET | `/api/admin/transactions`, `/api/admin/reservations` | Admin (read only) |

## Environment variables

Create `.env` from `.env.example`. Never commit the real file.

| Name | Purpose |
| --- | --- |
| `PORT` | Port for local development |
| `MONGODB_URI` | MongoDB connection string |
| `CLIENT_URL` | Allowed client origin or origins, comma separated |
| `BETTER_AUTH_URL` | Auth app base URL, used as JWT issuer and JWKS host |
| `STRIPE_SECRET_KEY` | Stripe secret key |
| `STRIPE_WEBHOOK_SECRET` | Signing secret for the webhook endpoint |
| `STRIPE_PREMIUM_PRICE_ID` | Stripe price id of the Premium plan |
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | Email settings for notifications |

## Getting started

Requirements: Node.js 22 and a MongoDB database.

```bash
git clone https://github.com/lamiakajal/dinevale-server.git
cd dinevale-server
npm install
cp .env.example .env
npm run dev
```

The API runs on http://localhost:5000. To test payments locally, forward webhooks with the Stripe CLI:

```bash
stripe listen --forward-to localhost:5000/api/stripe/webhook
```

Use the `whsec_` value it prints as `STRIPE_WEBHOOK_SECRET`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start with hot reload |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm run start` | Run the compiled server |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Type check without emitting files |

## Deployment

Deploy to Vercel with Node.js 22.x and add every variable above. Register `https://dinevale-server-lamiakajal.vercel.app/api/stripe/webhook` as the webhook endpoint in Stripe and listen for checkout and subscription events.

## Project structure

```
src/
  config/        environment and constants
  middleware/    authenticate, requireRole, validation, errors
  routes/        route definitions per area
  services/      business rules (orders, reservations, payments)
  db/            connection and collection helpers
  utils/         shared helpers
api/             Vercel entry point
```
