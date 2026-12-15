import express from "express";
import cors from "cors";
import "dotenv/config";
import connectDB from "./config/db.js";
import expenseRouter from "./routes/expenseRoute.js";
import userRouter from "./routes/userRoute.js";
import errorHandler from "./middleware/errorHandler.js";
import budgetRouter from "./routes/budgetRoute.js";
import dashboardRouter from "./routes/dashboardRoute.js";
import recurringRouter from "./routes/recurringExpenseRoute.js";
import { startRecurringJob } from "./services/recurringJob.js";
import scanRouter from "./routes/scanRoute.js";
import groupRouter from "./routes/groupRoute.js";

const app = express();
const PORT = process.env.PORT || 3000;
connectDB();

const isProd = process.env.NODE_ENV === "production";

if (isProd && !process.env.CLIENT_URL) {
  throw new Error("CLIENT_URL must be set in production");
}

const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((url) => url.trim());

app.use(express.json());

app.use(cors({ origin: allowedOrigins }));

app.get("/", (req, res) => {
  res.send("Server is running...");
});

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
  });
});

startRecurringJob();
app.use("/api/expenses/scan", scanRouter);
app.use("/api/expenses", expenseRouter);
app.use("/api/auth", userRouter);
app.use("/api/budgets", budgetRouter);
app.use("/api/dashboard", dashboardRouter);
app.use("/api/recurring", recurringRouter);
app.use("/api/groups", groupRouter);
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
