import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import app from "../app.js";

let mongoServer;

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

  const listExpenses = (token, query = "") =>
  request(app)
    .get(`/api/expenses${query}`)
    .set("Authorization", `Bearer ${token}`);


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

describe("No token", () => {
  it("creating an expense is rejected", async () => {
    const expense = { amount: 250, category: "Food", description: "Lunch" };
    const res = await request(app).post("/api/expenses").send(expense);
    expect(res.status).toBe(401);
  });
});

describe("With token", () => {
  it("creating an expense succeeds", async () => {
    const registered = await registerUser();
    const expense = { amount: 250, category: "Food", description: "Lunch" };
    const res = await request(app)
      .post("/api/expenses")
      .send(expense)
      .set("Authorization", `Bearer ${registered.body.token}`);
    expect(res.status).toBe(201);
    expect(res.body.expense).toMatchObject({
      amount:250,
      category:"Food",
      description:"Lunch",
    });
  });
});


describe("List expenses", () => {
  it("returns expenses with pagination fields", async () => {
    const { body } = await registerUser();
    await createExpense(body.token, { amount: 250, category: "Food", description: "Lunch" });

    const res = await listExpenses(body.token);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      expenses: expect.any(Array),
      total: 1,
      page: 1,
      totalPages: 1,
    });
  });

  it("sorts newest date first", async () => {
    const { body } = await registerUser();
    await createExpense(body.token, { amount: 10, category: "Food", description: "old", date: "2026-01-01" });
    await createExpense(body.token, { amount: 20, category: "Food", description: "new", date: "2026-03-01" });

    const res = await listExpenses(body.token);
    expect(res.body.expenses[0].description).toBe("new");
    expect(res.body.expenses[1].description).toBe("old");
  });

  it("paginates correctly", async () => {
    const { body } = await registerUser();
    for (let i = 1; i <= 3; i++) {
      await createExpense(body.token, { amount: i * 10, category: "Food", description: `e${i}` });
    }

    const res = await listExpenses(body.token, "?page=2&limit=2");
    expect(res.status).toBe(200);
    expect(res.body.expenses).toHaveLength(1);
    expect(res.body).toMatchObject({ total: 3, page: 2, limit: 2, totalPages: 2 });
  });
});

describe("User isolation", () => {
  it("user B cannot see user A's expenses", async () => {
    const a = await registerUser();
    const b = await registerUser({ name: "User B", email: "b@example.com" });
    await createExpense(a.body.token, { amount: 250, category: "Food", description: "Lunch" });

    const res = await listExpenses(b.body.token);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(0);
    expect(res.body.expenses).toHaveLength(0);
  });
});

describe("Validation", () => {
  it("rejects an invalid category", async () => {
    const { body } = await registerUser();
    const res = await createExpense(body.token, { amount: 250, category: "Nonsense", description: "x" });
    expect(res.status).toBe(400);
  });

  it("rejects a missing amount", async () => {
    const { body } = await registerUser();
    const res = await createExpense(body.token, { category: "Food", description: "x" });
    expect(res.status).toBe(400);
  });
});