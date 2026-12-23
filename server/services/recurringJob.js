import nodeCron from "node-cron";
import {
  getDueRecurringExpenses,
  processRule,
} from "./RecurringExpenseService.js";

export const runRecurringJob = async () => {
  try {
    const dueRules = await getDueRecurringExpenses();

    for (const rule of dueRules) {
      try {
        await processRule(rule);
      } catch (error) {
        console.error(`Failed for rule ${rule._id}:`, error);
      }
    }
  } catch (error) {
    console.error(error);
  }
};

export const startRecurringJob = () => {
  nodeCron.schedule("5 0 * * *", runRecurringJob, {
    timezone: "Asia/Kolkata",
  });
};