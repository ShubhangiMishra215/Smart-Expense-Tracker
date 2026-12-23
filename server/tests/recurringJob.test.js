import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import Expense from "../models/Expense.js";
import RecurringExpense from "../models/RecurringExpense.js";
import { runRecurringJob } from "../services/recurringJob.js";

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create({
    binary: { version: "7.0.14" },
  });
  await mongoose.connect(mongoServer.getUri());
}, 300000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer?.stop();
});

it("creates a missed expense only once", async () => {
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const rule = await RecurringExpense.create({
    user: new mongoose.Types.ObjectId(),
    category: "Others",
    amount: 100,
    description: "Catch-up test",
    frequency: "Monthly",
    nextDueDate: yesterday,
    dayOfMonth: yesterday.getDate(),
  });

  await runRecurringJob();
  await runRecurringJob();

  expect(await Expense.countDocuments()).toBe(1);
  const updated = await RecurringExpense.findById(rule._id);
  expect(updated.nextDueDate.getTime()).toBeGreaterThan(Date.now());
});