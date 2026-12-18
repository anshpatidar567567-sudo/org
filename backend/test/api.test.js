import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import request from "supertest";
import Booking from "../src/models/booking.js";
import app from "../src/app.js";
import Event from "../src/models/event.js";
import { createEventSchema, updateEventSchema } from "../src/schemas/event.js";
import { isPaymentWindowExpired, PAYMENT_WINDOW_MS } from "../src/services/booking-expiry-utils.js";
import { getBookingClosesAt } from "../src/services/event-booking-window.js";
import { generateLgPaySign, verifyLgPaySignature } from "../src/services/lgpay.js";

let server;

before(() => {
  server = app.listen(0);
});

after((done) => {
  server.close(done);
});

test("health endpoint reports API availability without database access", async () => {
  const response = await request(server).get("/api/health");
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.data, { status: "ok" });
});

test("registration rejects missing adult confirmation and passwords shorter than 8 characters", async () => {
  const response = await request(server).post("/api/auth/register").send({
    name: "Test User",
    email: "test@example.com",
    password: "short",
  });
  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, "INVALID_INPUT");
});

test("unknown API route returns a structured not-found response", async () => {
  const response = await request(server).get("/api/not-a-route");
  assert.equal(response.status, 404);
  assert.equal(response.body.error.code, "NOT_FOUND");
});

test("malformed JSON is reported as a client error", async () => {
  const response = await request(server)
    .post("/api/auth/login")
    .set("Content-Type", "application/json")
    .send("{");
  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, "INVALID_JSON");
});

test("event schema accepts a valid event and rejects an invalid time range", () => {
  const validEvent = {
    title: "Test Gathering",
    category: "Couples",
    city: "Delhi",
    area: "South Delhi",
    venue: "Private venue",
    description: "A private gathering for verified members.",
    startsAt: "2027-01-01T10:00:00+05:30",
    endsAt: "2027-01-01T12:00:00+05:30",
    price: 4500,
    ticketUnit: "per_couple",
    maxPerBooking: 2,
    capacity: 20,
  };
  assert.equal(createEventSchema.safeParse(validEvent).success, true);
  const { area, ...eventWithoutArea } = validEvent;
  assert.equal(createEventSchema.safeParse(eventWithoutArea).success, false);
  assert.equal(createEventSchema.safeParse({ ...validEvent, price: 0 }).success, false);
  assert.equal(createEventSchema.safeParse({
    ...validEvent,
    endsAt: "2027-01-01T09:00:00+05:30",
  }).success, false);
  assert.equal(updateEventSchema.safeParse({ title: "Updated title" }).success, true);
  assert.equal(updateEventSchema.safeParse({}).success, false);
  assert.equal(createEventSchema.safeParse({ ...validEvent, images: ["https://images.example/event.jpg"] }).success, true);
  assert.equal(createEventSchema.safeParse({ ...validEvent, images: ["data:image/jpeg;base64,/9j/4AAQSkZJRg=="] }).success, true);
  assert.equal(createEventSchema.safeParse({ ...validEvent, images: ["http://images.example/event.jpg"] }).success, false);
  assert.equal(createEventSchema.safeParse({
    ...validEvent,
    images: ["https://a.example/1.jpg", "https://a.example/2.jpg", "https://a.example/3.jpg", "https://a.example/4.jpg"],
  }).success, false);
});

test("LGPay signatures are generated and verified using constant-time comparison", () => {
  const secret = "test-secret";
  const params = { order_sn: "SS-TEST", money: "10500", status: "1" };
  params.sign = generateLgPaySign(params, secret);
  assert.equal(verifyLgPaySignature(params, secret), true);
  const tampered = { ...params, sign: `${params.sign[0] === "0" ? "1" : "0"}${params.sign.slice(1)}` };
  assert.equal(verifyLgPaySignature(tampered, secret), false);
  assert.equal(verifyLgPaySignature({ ...params, sign: "invalid" }, secret), false);
});

test("event model enforces the event end time and reserved capacity", async () => {
  const event = new Event({
    title: "Test Gathering",
    category: "Couples",
    city: "Delhi",
    area: "South Delhi",
    venue: "Private venue",
    description: "A private gathering for verified members.",
    startsAt: "2027-01-01T10:00:00Z",
    endsAt: "2027-01-01T12:00:00Z",
    price: 4500,
    ticketUnit: "per_couple",
    maxPerBooking: 2,
    capacity: 2,
    reservedCount: 3,
  });
  await assert.rejects(event.validate(), /Capacity cannot be below/);
});

test("unpaid booking payment window expires after 30 seconds, including legacy bookings", () => {
  const createdAt = new Date("2026-12-10T10:00:00.000Z");
  const expiresAt = new Date(createdAt.getTime() + PAYMENT_WINDOW_MS);

  assert.equal(isPaymentWindowExpired({ paymentExpiresAt: expiresAt }, new Date(expiresAt.getTime() - 1)), false);
  assert.equal(isPaymentWindowExpired({ paymentExpiresAt: expiresAt }, expiresAt), true);
  assert.equal(isPaymentWindowExpired({ createdAt }, new Date(createdAt.getTime() + PAYMENT_WINDOW_MS - 1)), false);
  assert.equal(isPaymentWindowExpired({ createdAt }, new Date(createdAt.getTime() + PAYMENT_WINDOW_MS)), true);
});

test("event booking closes at midnight one local calendar day before the event", () => {
  const closesAt = getBookingClosesAt("2026-12-25T18:00:00+05:30", "Asia/Kolkata");
  assert.equal(closesAt.toISOString(), "2026-12-23T18:30:00.000Z");
  assert.equal(
    getBookingClosesAt("2026-12-25T18:00:00Z", "UTC").toISOString(),
    "2026-12-24T00:00:00.000Z",
  );
});

test("booking model accepts failed payment state", () => {
  const booking = new Booking({
    passId: "VLV-FAILED01",
    userId: "507f1f77bcf86cd799439011",
    eventId: "507f1f77bcf86cd799439012",
    quantity: 1,
    unitPrice: 100,
    subtotal: 100,
    platformFee: 5,
    totalAmount: 105,
    status: "failed",
    paymentStatus: "failed",
    paymentExpiresAt: new Date("2026-12-10T10:00:30.000Z"),
  });

  assert.equal(booking.validateSync(), undefined);
});
