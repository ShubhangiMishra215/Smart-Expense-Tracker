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
const register = () => request(app).post("/api/auth/register").send(user);
const login = (password) =>
  request(app).post("/api/auth/login").send({ email: user.email, password });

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
    const registered = await register();
    const expense = { amount: 250, category: "Food", description: "Lunch" };
    const res = await request(app)
      .post("/api/expenses")
      .send(expense)
      .set("Authorization", `Bearer ${registered.body.token}`);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ success: true });
  });
});
