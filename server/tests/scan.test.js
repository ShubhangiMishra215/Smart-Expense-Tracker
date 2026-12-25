import { describe, it, jest, beforeEach } from "@jest/globals";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import AppError from "../utils/AppError.js";
import Expense from "../models/Expense.js";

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

beforeEach(() => {
  jest.clearAllMocks();
});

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

jest.unstable_mockModule("../services/aiParserService.js", () => ({
  parseExpenseText: jest.fn(),
  generateSummaryData: jest.fn(),
  parseReceipt: jest.fn(),
}));

jest.unstable_mockModule("../config/cloudinary.js", () => ({
  uploadReceipt: jest.fn(),
}));

const { parseReceipt } = await import("../services/aiParserService.js");
const { uploadReceipt } = await import("../config/cloudinary.js");
const { default: app } = await import("../app.js");

describe("POST /api/expenses/scan", () => {
  const parsed = {
    amount: 500,
    category: "Food",
    description: "Pizza",
    date: "2026-10-12",
  };

  let token;

  beforeEach(async () => {
    const registered = await registerUser();
    token = registered.body.token;
    parseReceipt.mockResolvedValue(parsed);
    uploadReceipt.mockResolvedValue("https://example.com/receipt.jpg");
  });

  const scan = () =>
    request(app)
      .post("/api/expenses/scan")
      .set("Authorization", `Bearer ${token}`);

  const attachImage = (req) =>
    req.attach("receipt", Buffer.from("fake image"), {
      filename: "receipt.jpg",
      contentType: "image/jpeg",
    });

  it("saves the parsed expense with the receipt URL", async () => {
    const res = await attachImage(scan());

    expect(res.status).toBe(201);
    const expenses = await Expense.find();
    expect(expenses).toHaveLength(1);
    expect(expenses[0].amount).toBe(500);
    expect(expenses[0].receiptUrl).toBe("https://example.com/receipt.jpg");
  });

  it("returns 400 when no file is sent", async () => {
    const res = await scan();

    expect(res.status).toBe(400);
    expect(parseReceipt).not.toHaveBeenCalled();
    expect(await Expense.find()).toHaveLength(0);
  });

  it("returns 400 for a non-image file", async () => {
    const res = await scan().attach("receipt", Buffer.from("hello"), {
      filename: "notes.txt",
      contentType: "text/plain",
    });

    expect(res.status).toBe(400);
    expect(parseReceipt).not.toHaveBeenCalled();
  });

  it("returns 400 for a file over 5 MB", async () => {
    const res = await scan().attach("receipt", Buffer.alloc(5 * 1024 * 1024 + 1), {
      filename: "big.jpg",
      contentType: "image/jpeg",
    });

    expect(res.status).toBe(400);
    expect(parseReceipt).not.toHaveBeenCalled();
  });

  it("returns 422 and skips the upload when the receipt is unreadable", async () => {
    parseReceipt.mockRejectedValue(new AppError("Could not read receipt", 422));

    const res = await attachImage(scan());

    expect(res.status).toBe(422);
    expect(uploadReceipt).not.toHaveBeenCalled();
    expect(await Expense.find()).toHaveLength(0);
  });

  it("returns 502 and saves nothing when the upload fails", async () => {
    uploadReceipt.mockRejectedValue(new AppError("Upload failed", 502));

    const res = await attachImage(scan());

    expect(res.status).toBe(502);
    expect(await Expense.find()).toHaveLength(0);
  });

  it("returns 401 without a token", async () => {
    const res = await request(app).post("/api/expenses/scan");

    expect(res.status).toBe(401);
    expect(parseReceipt).not.toHaveBeenCalled();
  });

    it("saves and returns the dateAssumed flag", async () => {
    parseReceipt.mockResolvedValue({ ...parsed, dateAssumed: true });

    const res = await attachImage(scan());

    expect(res.status).toBe(201);
    expect(res.body.expense.dateAssumed).toBe(true);
  });
});