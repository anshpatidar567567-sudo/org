# LG-Pay Gateway Integration Guide

This guide documents the LG-Pay integration currently present in this project and gives another backend agent enough information to implement the same flow. It is based on the code in `src/utils/lgpay.util.js`, `src/controller/paymentcontroller.js`, and the payment routes. Provider-specific details not established by this code are called out explicitly; confirm those against the merchant's LG-Pay account/configuration rather than guessing.

> **Credential safety:** Never copy real `.env` values into another codebase, prompt, source file, issue, or documentation. Configure fresh secrets in the destination environment's secret manager. A credential is present in this project's environment files; treat it as exposed and rotate it with LG-Pay before production use.

## Instructions for the receiving AI coding agent

Implement LG-Pay in the target repository by adapting this guide to that project's framework, authentication, payment/order model, wallet/ledger, configuration, and response conventions. This document describes the source integration; it is not a request to copy its insecure implementation details verbatim.

Before editing:

1. Inspect the target repository's payment flow, user/account balance logic, route mounting, environment loading, admin authorization, logging, and test conventions.
2. Reuse the target project's existing patterns and make the smallest complete change. Do not overwrite unrelated work.
3. Keep all LG-Pay requests and credentials on the server. Never ask the user to paste a secret into chat or put secrets in frontend code, source control, tests, logs, or this document.
4. Read `LGPAY_APP_ID`, `LGPAY_KEY`, and `LGPAY_TRADE_TYPE` from the target server's secret configuration. Use placeholders in code/examples. If a required provider behavior is not established below, call it out for confirmation rather than inventing it.

Implement and verify:

- Authenticated order creation with server-side amount validation, a unique merchant order number, and an initially pending local record.
- Form-urlencoded create/query requests and the signature algorithm described below.
- A publicly reachable HTTPS callback URL that exactly matches the mounted route and reverse-proxy prefix.
- Mandatory callback signature verification, order/amount/currency checks, and idempotent settlement so duplicate callbacks cannot credit twice.
- Authenticated status checks that verify order ownership and use server-to-server LG-Pay status, not client claims.
- Protected admin settings routes if any are added; never return the signing key.
- Focused tests for successful and failed orders, bad/missing signatures, amount mismatch, duplicate callbacks, unknown orders, unauthorized access, and provider/network errors.

After implementation, run the narrowest relevant tests, type checks, and lint/build commands available in the target project. In the handoff, summarize changed files, configuration variable names (not values), test results, and any provider-specific details that still require confirmation.

## 1. Integration overview

The backend acts as the trusted payment coordinator:

1. An authenticated user asks the backend to create a deposit order.
2. The backend validates the amount, creates a unique merchant order number, signs and sends a form-urlencoded request to LG-Pay.
3. If LG-Pay returns a payment URL, the backend stores a `pending` local payment and returns the URL to the client.
4. The client redirects the user to the returned payment URL.
5. LG-Pay sends a server-to-server notification to the configured callback URL.
6. The backend verifies the notification and marks the matching local payment paid/failed. A separate authenticated status-check route can query LG-Pay as a fallback.

Never let a browser/app call LG-Pay with the merchant secret, decide payment success, or credit a wallet based only on a redirect/result shown by the client.

## 2. LG-Pay API details found in this code

| Purpose | Method and URL | Content type |
|---|---|---|
| Create order | `POST https://www.lg-pay.com/api/order/create` | `application/x-www-form-urlencoded` |
| Query order | `POST https://www.lg-pay.com/api/order/query` | `application/x-www-form-urlencoded` |

The code uses `fetch` and parses a JSON response. It expects order creation to succeed when `response.status === 1` and `response.data.pay_url` is present. It expects query success to be represented by `response.status === 1`. Confirm the meaning of all status values and response fields with the merchant/provider before deploying.

## 3. Credentials and configuration

Configure these on the **server only**:

```dotenv
LGPAY_APP_ID=<merchant application id>
LGPAY_KEY=<merchant signing secret>
LGPAY_TRADE_TYPE=<trade type enabled for this merchant>
SERVER_URL=https://api.example.com
```

- `LGPAY_APP_ID`: merchant/application identifier sent as `app_id`.
- `LGPAY_KEY`: shared signing key; used to sign API requests and verify callback signatures.
- `LGPAY_TRADE_TYPE`: payment channel/type sent as `trade_type`. The current project has configured a value in its environment, but do not assume that value applies to another merchant/account. The code falls back to `"test"` if neither environment nor admin configuration supplies one.
- `SERVER_URL`: public HTTPS base URL for the backend. The current controller constructs `notify_url` as `${SERVER_URL}/payment/lgpay/notify`, but this application's router is mounted under `/api/payment`; its effective callback route is `${SERVER_URL}/api/payment/lgpay/notify`. Unless `SERVER_URL` already contains a path prefix that compensates for this, the generated callback URL does not match the mounted route. **In a new application, use the full externally reachable URL**, including any reverse-proxy/API prefix, and ensure it exactly matches the registered route.

The current application loads `.env.production` when `NODE_ENV=production` and `.env.development` otherwise. A new project should use its existing environment/secret-management convention. Prefer environment secrets over storing the signing key in a database or exposing it through an admin API. Never prefix these secrets with a frontend-exposed name such as `VITE_`, `NEXT_PUBLIC_`, or `REACT_APP_`.

The existing code prioritizes environment values over saved admin values for app ID, key, and trade type. It also has admin DB fields for those values and a separate `lgpay_is_enabled` switch. For a new implementation, storing only non-secret enablement/channel metadata in the DB is safer.

## 4. Signature algorithm used by the integration

`generateLgPaySign(params, secretKey)` implements the following:

1. Exclude the `sign` field and fields whose value is `undefined`, `null`, or the empty string.
2. Sort remaining parameter names in ascending lexicographic/ASCII order.
3. Convert each pair to `name=value` and join with `&`.
4. Append `&key=<secret>` (even when there are no other pairs, the string becomes `&key=<secret>`).
5. Calculate MD5 over the UTF-8 bytes and return uppercase hexadecimal.

Example format (illustrative only):

```text
app_id=YOUR_APP_ID&money=25000&order_sn=ORD_...&trade_type=YOUR_TYPE&key=YOUR_SECRET
```

The signature is calculated from the parameter values before URL encoding. Send the parameters as `application/x-www-form-urlencoded`; do not include `sign` in its own signature input. Implement the canonicalization exactly as the provider requires, especially for arrays, nested values, whitespace, Unicode, and numeric formatting. This project's parameters are flat strings/numbers.

**Important:** The current callback handler verifies a signature only if a `sign` field is present. A new integration must reject callbacks with a missing signature and compare signatures using a timing-safe comparison after validating the expected encoding/case. Never accept unsigned callbacks.

## 5. Create-order request

The current integration sends these fields:

| Field | Required in current code | Meaning in this code |
|---|---:|---|
| `app_id` | Yes | Merchant application ID |
| `trade_type` | Yes | Configured payment channel |
| `order_sn` | Yes | Unique merchant order number |
| `money` | Yes | Amount in minor units; this project converts INR rupees to paise using `Math.round(amount * 100)` |
| `notify_url` | Yes | Public callback URL |
| `ip` | Yes | User IP address, with a localhost fallback |
| `remark` | No | Optional informational string |
| `sign` | Yes | Signature over all preceding fields plus the shared key |

Example form fields (use placeholders and generate a fresh order number):

```text
app_id=YOUR_APP_ID
trade_type=YOUR_TRADE_TYPE
order_sn=ORD_<unique-value>
money=25000
notify_url=https://api.example.com/api/payment/lgpay/notify
ip=203.0.113.10
remark=Deposit
sign=<uppercase-signature>
```

The current app accepts a deposit amount of at least ₹200 and stores the local amount in rupees while sending `money` in paise. Use integer minor units to avoid floating-point rounding problems, validate the maximum permitted amount and currency, and ensure the callback/query amount matches the stored order amount before crediting.

### Expected create-order result

The current code checks for:

```json
{
  "status": 1,
  "data": {
    "pay_url": "https://..."
  }
}
```

It stores the returned URL and sends the client `order_sn`, `pay_url`, and amount. Do not mark the payment paid at order-creation time. Treat missing/malformed URLs and non-success responses as order-creation failures.

## 6. Query-order request

The query call sends:

| Field | Meaning |
|---|---|
| `app_id` | Merchant application ID |
| `order_sn` | Merchant order number to query |
| `sign` | Signature over `app_id` and `order_sn` plus the shared key |

The project expects this response shape at minimum:

```json
{
  "status": 1,
  "msg": "...",
  "data": {
    "money": 25000,
    "pay_time": "..."
  }
}
```

In the current code, query `data.money` is divided by 100 for display as rupees, and a successful query can mark a pending local payment verified. The exact response status meanings, timestamp format/timezone, and whether `data.money` is always minor units must be confirmed with LG-Pay.

## 7. Callback / webhook

Register a public HTTPS callback endpoint with LG-Pay. The current controller expects a `POST` with form-urlencoded fields:

| Field | Current use |
|---|---|
| `order_sn` | Finds the local payment |
| `money` | Included in signed payload if supplied; current handler does **not** compare it to the saved amount |
| `status` | String `"1"` is treated as paid; any other value is treated as failed |
| `pay_time` | Used as `verified_at` if present |
| `msg` | Saved as a verification/failure remark |
| `remark` | Accepted by the handler but not used for payment decisions |
| `sign` | Signature field; current handler checks only if supplied |

The current Express app enables `express.urlencoded({ extended: true })` globally. A different framework must parse the provider's form-urlencoded body before signature validation.

Expected callback response in this project:

- Invalid/missing order: non-2xx response.
- Successful processing or already-verified order: plain text `ok` (without JSON wrapping).

Implement callback processing idempotently: repeated success notifications must never credit a balance more than once. Atomically claim/transition a pending order before crediting, or use a transaction/ledger with a unique payment reference. Validate, at minimum:

- signature is present and valid;
- order exists, belongs to this merchant/application, and is for the expected gateway;
- callback indicates a paid/success state as defined by LG-Pay;
- callback amount and currency match the locally stored order;
- order has not already been credited or terminally rejected.

Do not trust `status` alone. Return the exact acknowledgement required by LG-Pay after durable processing; confirm retry/acknowledgement requirements with the provider.

## 8. Routes and route-prefix mapping in this project

The payment router is mounted at `/api/payment`. Therefore the effective routes are:

| Effective route | Auth | Function |
|---|---|---|
| `POST /api/payment/lgpay/create-order` | User bearer token | Creates a deposit order |
| `POST /api/payment/lgpay/notify` | Public provider callback | Handles LG-Pay notification |
| `GET /api/payment/lgpay/status/:order_sn` | User bearer token | Queries the gateway and may update local status |
| `GET /api/payment/active-mode` | Public | Returns enabled payment methods |

The current admin payment settings routes are mounted at `/api/admin/payment`:

| Route | Current behavior |
|---|---|
| `POST /api/admin/payment/create` | Creates a payment settings record |
| `GET /api/admin/payment/all` | Lists settings |
| `PUT /api/admin/payment/update/:id` | Updates settings |

**Security warning:** these admin routes are not protected by an admin-auth middleware in the current router. Do not reproduce this as-is. Require proper admin authorization, restrict responses so they never return the signing key, and ensure users can only query their own orders. The existing status endpoint looks up by `order_sn` without checking `req.user.id`; the replacement must enforce ownership.

## 9. Database model expected by this flow

The existing Mongoose payment document uses:

```text
user_id             required user reference
amount              required number, stored in rupees
order_sn            merchant order number
payment_method      "gateway" for this deposit
payment_gateway     "lgpay"
gateway_pay_url     returned payment URL
status              pending | verified | rejected
verification_remarks
verified_at
created_at / updated_at
```

Recommended additions for a new application:

- Unique index on `order_sn`.
- Store currency and amount in integer minor units (for INR, paise), or rigorously convert at boundaries.
- Store provider transaction ID and raw status/audit metadata as appropriate, while redacting sensitive data.
- Use a separate immutable ledger/transaction entry with a unique provider/order reference for wallet crediting.
- Persist a paid/credited timestamp and idempotency state.

## 10. Client flow

1. Client calls `POST /api/payment/lgpay/create-order` with its user bearer token and `{ "amount": 250 }`.
2. Backend validates user, amount, gateway enablement, and credentials; creates and saves a pending order.
3. Backend returns an `ApiResponse` JSON object with `success`, `statusCode`, `data` (containing `order_sn`, `pay_url`, and `amount`), and `message`.
4. Client opens/redirects to `pay_url`.
5. Client must not directly credit the account or treat return-to-site as final confirmation.
6. After returning, client can display a pending state and ask the backend to refresh status. The backend verifies with LG-Pay and returns its local order state.
7. Only the backend's verified state/ledger entry should be used to show funds as credited.

## 11. Implementation checklist for another codebase

- [ ] Get merchant credentials and enabled `trade_type` from the account owner; do not copy credentials from this repository.
- [ ] Store credentials as server-side environment secrets.
- [ ] Configure a stable public HTTPS callback URL, including application/proxy prefix.
- [ ] Implement and test signature generation against a provider-supplied known test vector.
- [ ] Implement the create-order request as form-urlencoded and parse JSON responses.
- [ ] Store a unique pending local order before exposing the payment URL; handle API/network failures explicitly.
- [ ] Implement callback parsing, mandatory signature verification, amount/currency checks, and idempotent wallet/ledger credit.
- [ ] Implement authenticated status lookup with order ownership checks and server-to-server query verification.
- [ ] Add gateway timeout/reconciliation behavior only after confirming provider settlement and retry rules. The current code rejects an unpaid order after 12 minutes; that is project-specific, not confirmed LG-Pay policy.
- [ ] Protect admin configuration endpoints and never return/log secrets.
- [ ] Avoid logging full signed payloads, callback signatures, tokens, or secrets. The existing utility logs request payloads and callback bodies; redact those logs in the new implementation.
- [ ] Verify success, failure, duplicate callback, invalid/missing signature, amount mismatch, unknown order, expired order, and provider timeout cases in tests.
- [ ] Test in the provider's sandbox/test environment before enabling live payments.

## 12. Differences and caveats in the existing implementation

These are source-code observations, not recommended behaviors to copy:

1. Callback signature validation is optional when `sign` is absent.
2. The callback does not validate the supplied amount against the local order amount.
3. The status route does not check that the authenticated user owns the requested order.
4. A callback with any status other than `"1"` marks the payment rejected; verify provider status semantics before adopting this mapping.
5. The code logs outgoing payloads and incoming callback bodies, which may expose signed/sensitive payment data.
6. Admin settings routes have no visible admin authorization middleware.
7. Wallet balance and coins are incremented separately from payment status save, without a transaction/ledger guard; concurrent duplicate callbacks can create race conditions.
8. The 12-minute timeout is application-specific.
9. The `notify_url` assembled by the current controller omits the `/api` router mount prefix by default; confirm/fix the public callback URL so it reaches the actual route.
10. The source establishes the field names, endpoint URLs, content type, signing algorithm and expected response fields above. It does **not** establish provider guarantees such as retry schedule, all status codes, supported currencies, amount limits, signing test vectors, or timestamp timezone. Obtain those details from the LG-Pay merchant portal/provider rather than inventing them.
