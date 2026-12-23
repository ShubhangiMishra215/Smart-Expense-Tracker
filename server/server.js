import "dotenv/config";
import connectDB from './config/db.js'
import app from "./app.js";
import { runRecurringJob, startRecurringJob } from "./services/recurringJob.js";

await connectDB();

const PORT = process.env.PORT || 3000;
startRecurringJob();
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
  runRecurringJob();
});