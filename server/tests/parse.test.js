import { describe, jest } from "@jest/globals";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import AppError from "../utils/AppError.js";
import Expense from "../models/Expense.js";

jest.unstable_mockModule("../services/aiParserService.js", () => ({
  parseExpenseText: jest.fn(),
  generateSummaryData: jest.fn(),
  parseReceipt: jest.fn(),
}));

const { parseExpenseText } = await import("../services/aiParserService.js");
const { default: app } = await import("../app.js");

const user = {
  name: "Test User",
  email: "test@example.com",
  password: "password123",
};

const registerUser = (overrides = {}) =>
  request(app)
    .post("/api/auth/register")
    .send({ ...user, ...overrides });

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

describe("POST /api/expenses/parse", () => {
  it("returns the parsed text", async () => {
    parseExpenseText.mockResolvedValue([
      {
        amount: 500,
        category: "Food",
        description: "Pizza",
        date: "2026-10-12",
      },
    ]);

    const registered = await registerUser();
    const res = await request(app)
      .post("/api/expenses/parse")
      .send({ text: "spent 500 on pizza" })
      .set("Authorization", `Bearer ${registered.body.token}`);
    expect(res.status).toBe(201);

    const expenses = await Expense.find();
    expect(expenses).toHaveLength(1);
    expect(expenses[0].amount).toBe(500);
  });

  it("returns 429 and saves nothing when the AI limit is reached", async () => {
    parseExpenseText.mockRejectedValue(
      new AppError("AI limit reached for today. Please try again later.", 429),
    );

    const registered = await registerUser();

    const res = await request(app)
      .post("/api/expenses/parse")
      .set("Authorization", `Bearer ${registered.body.token}`)
      .send({ text: "spent 500 on pizza" });

    expect(res.status).toBe(429);

    const expenses = await Expense.find();
    expect(expenses).toHaveLength(0);
  });
});
