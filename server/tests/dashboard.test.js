import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import app from "../app.js";

const user = {
  name: "Test User",
  email: "test@example.com",
  password: "password123",
};

const registerUser = (overrides = {}) =>
  request(app)
    .post("/api/auth/register")
    .send({ ...user, ...overrides });

const createExpense = (token, data) =>
  request(app)
    .post("/api/expenses")
    .send(data)
    .set("Authorization", `Bearer ${token}`);

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create({
    binary: { version: "7.0.14" },
  });
  await mongoose.connect(mongoServer.getUri());
}, 300000);

afterEach(async () => {
  const collections = Object.values(mongoose.connection.collections);
  await Promise.all(collections.map((c) => c.deleteMany({})));
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer?.stop();
});

let token;

describe("GET /api/dashboard/monthly", () => {
  beforeEach(async () => {
    const { body } = await registerUser();
    token = body.token;
    await createExpense(body.token, {
      amount: 100,
      category: "Food",
      date: "2026-11-05",
    });
    await createExpense(body.token, {
      amount: 200,
      category: "Food",
      date: "2026-11-05",
    });
    await createExpense(body.token, {
      amount: 50,
      category: "Food",
      date: "2026-11-30",
    });
    await createExpense(body.token, {
      amount: 400,
      category: "Food",
      date: "2026-11-30T20:00:00Z",
    });
  });

  it("returns total, count and one entry per day", async () => {
    const res = await request(app)
      .get("/api/dashboard/monthly?month=11&year=2026")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.responses).toMatchObject({
      total: 350,
      count: 3,
    });
    expect(res.body.responses.daily).toHaveLength(30);
  });

  it("adds up expenses on the same day and fills empty days with 0", async () => {
    const res = await request(app)
      .get("/api/dashboard/monthly?month=11&year=2026")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.responses).toMatchObject({
      total: 350,
      count: 3,
    });
    expect(res.body.responses.daily).toContainEqual({
      date: "2026-11-05",
      total: 300,
    });
    expect(res.body.responses.daily).toContainEqual({
      date: "2026-11-06",
      total: 0,
    });
  });

  it("counts a late-night UTC expense on the next IST day", async () => {
    const res = await request(app)
      .get("/api/dashboard/monthly?month=12&year=2026")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.responses).toMatchObject({
      total: 400,
      count: 1,
    });
    expect(res.body.responses.daily).toHaveLength(31);
  });

  it("returns zeros for a month with no expenses", async () => {
    const res = await request(app)
      .get("/api/dashboard/monthly?month=2&year=2028")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.responses).toMatchObject({
      total: 0,
      count: 0,
    });
    expect(res.body.responses.daily).toHaveLength(29);
  });

  it("returns 400 for out of range month and year", async () => {
    const res = await request(app)
      .get("/api/dashboard/monthly?month=13&year=2026")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid month and year", async () => {
    const res = await request(app)
      .get("/api/dashboard/monthly?month=abc&year=2026")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it("returns 400 for missing month and year", async () => {
    const res = await request(app)
      .get("/api/dashboard/monthly?month=11")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it("returns 401 without a token", async () => {
    const res = await request(app).get(
      "/api/dashboard/monthly?month=11&year=2026",
    );
    expect(res.status).toBe(401);
  });

  it("does not include another user's expenses", async () => {
    const b = await registerUser({ name: "User B", email: "b@example.com" });
    const res = await request(app)
      .get("/api/dashboard/monthly?month=11&year=2026")
      .set("Authorization", `Bearer ${b.body.token}`);
    expect(res.status).toBe(200);
    expect(res.body.responses).toMatchObject({ total: 0, count: 0 });
  });
});
